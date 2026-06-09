/**
 * Autonomous Context Engine
 *
 * Before every AI response, this engine automatically gathers project context:
 * 1. Search the memory store for semantically relevant code (based on the user's message)
 * 2. Run git status / git diff to understand the current state of work
 * 3. Package everything into a structured context block injected into the system prompt
 *
 * This makes local models (Ollama) perform significantly better by giving them
 * the same rich context that cloud models would need to discover on their own.
 */

import { searchMemory } from "@ryo/memory";
import { providerRegistry } from "@ryo/providers";

// ── Types ──────────────────────────────────────────────────────────────────

export type ProjectContext = {
  /** Semantic search results from the memory store */
  memoryResults: MemoryResult[];
  /** Git working tree status (short format) */
  gitStatus: string | null;
  /** Git diff output (unstaged changes) */
  gitDiff: string | null;
  /** Any errors encountered during context gathering */
  errors: string[];
};

export type MemoryResult = {
  text: string;
  filePath: string;
  lineRange: string;
  similarity: number;
};

// ── Defaults ───────────────────────────────────────────────────────────────

const PROJECT_ROOT = process.cwd();

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Run a shell command and return its stdout (or null on failure).
 */
async function tryRunCommand(
  cmd: string[],
  timeoutMs = 5000,
): Promise<string | null> {
  try {
    const proc = Bun.spawn(cmd, {
      cwd: PROJECT_ROOT,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, TERM: "dumb" },
    });
    const timer = setTimeout(() => proc.kill(9), timeoutMs);
    const [stdout, _stderr] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    const exitCode = await proc.exited;
    clearTimeout(timer);
    if (exitCode !== 0) return null;
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Escape text for safe inclusion in a Markdown code block by ensuring
 * the closing fence ``` is not present.
 */
function safeCodeBlock(text: string): string {
  return text.replace(/```/g, "'''");
}

// ── Context Gathering ─────────────────────────────────────────────────────

/**
 * Check if Ollama is running and has an embedding model available.
 */
async function canSearchMemory(): Promise<boolean> {
  const ollama = providerRegistry.get("ollama");
  if (!ollama) return false;
  try {
    const status = await (ollama as any).getStatus();
    return status.running === true;
  } catch {
    return false;
  }
}

/**
 * Promise-based timeout helper.
 * If the given promise does not settle within `ms`, rejects with a TimeoutError.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms),
    ),
  ]);
}

/**
 * Search the memory store for code related to the user's message.
 * Returns an empty array if memory is unavailable, nothing is found,
 * or the operation times out (5s). This ensures memory search never
 * blocks the AI response.
 */
async function gatherMemoryResults(
  userMessage: string,
  maxResults = 5,
): Promise<MemoryResult[]> {
  try {
    if (!(await canSearchMemory())) return [];

    const results = await withTimeout(
      searchMemory(userMessage, PROJECT_ROOT, {
        limit: maxResults,
      }),
      5_000,
    );

    return results.map((r) => ({
      text: r.text,
      filePath: r.filePath,
      lineRange: r.lineRange,
      similarity: r._distance,
    }));
  } catch {
    return [];
  }
}

/**
 * Gather git state information (status + diff).
 */
async function gatherGitContext(): Promise<{
  gitStatus: string | null;
  gitDiff: string | null;
}> {
  const [gitStatus, gitDiff] = await Promise.all([
    tryRunCommand(["git", "status", "--porcelain", "-b"]),
    tryRunCommand(["git", "diff"]),
  ]);

  return { gitStatus, gitDiff };
}

// ── Main Entry Point ───────────────────────────────────────────────────────

/**
 * Gather full project context relevant to the user's message.
 *
 * This is called automatically before every AI response and injected into
 * the system prompt so the AI starts with rich contextual awareness.
 */
export async function gatherContext(
  userMessage: string,
): Promise<ProjectContext> {
  const errors: string[] = [];

  // Run memory search and git context in parallel
  const [memoryResults, gitContext] = await Promise.all([
    gatherMemoryResults(userMessage).catch((e) => {
      errors.push(`Memory search: ${e.message}`);
      return [] as MemoryResult[];
    }),
    gatherGitContext().catch((e) => {
      errors.push(`Git context: ${e.message}`);
      return { gitStatus: null, gitDiff: null };
    }),
  ]);

  return {
    memoryResults,
    gitStatus: gitContext.gitStatus,
    gitDiff: gitContext.gitDiff,
    errors,
  };
}

/**
 * Format the gathered context into a structured text block that gets
 * injected into the system prompt.
 */
export function formatContext(context: ProjectContext): string {
  const parts: string[] = [
    "## Project Context (automatically gathered)",
  ];

  // ── Git state ─────────────────────────────────────────────────────
  if (context.gitStatus) {
    parts.push(
      `\n### Git Status\n\`\`\`\n${safeCodeBlock(context.gitStatus)}\n\`\`\``,
    );
  }

  if (context.gitDiff) {
    // Truncate long diffs to avoid overflowing the prompt
    const truncatedDiff =
      context.gitDiff.length > 3000
        ? context.gitDiff.slice(0, 3000) + "\n... (diff truncated)"
        : context.gitDiff;
    parts.push(
      `\n### Unstaged Changes\n\`\`\`diff\n${safeCodeBlock(truncatedDiff)}\n\`\`\``,
    );
  }

  if (!context.gitStatus && !context.gitDiff) {
    parts.push("\n- No git repository detected or no changes.");
  }

  // ── Memory search results ─────────────────────────────────────────
  if (context.memoryResults.length > 0) {
    parts.push("\n### Relevant Code From Project Memory");

    for (const result of context.memoryResults) {
      const path = result.filePath.replace(PROJECT_ROOT, "").replace(/^[/\\]/, "");
      const relPath = path || result.filePath;
      parts.push(
        `\n**${relPath}** (lines ${result.lineRange}, similarity: ${(1 - result.similarity).toFixed(2)})\n\`\`\`\n${safeCodeBlock(result.text.slice(0, 500))}${result.text.length > 500 ? "\n... (truncated)" : ""}\n\`\`\``,
      );
    }
  } else {
    parts.push("\n- No relevant code found in project memory. Use your tools to explore the codebase.");
  }

  return parts.join("\n");
}
