import { mkdir, readFile, readdir, stat, writeFile } from "fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "path";
import { toolInputSchemas, Mode, type ModeType } from "@ryo/shared";
import { searchMemory } from "@ryo/memory";
import { requiresApproval, requestApproval } from "./approval";
import { getShellCommand } from "./shell";
import { jsGrep } from "./js-grep";

const MAX_FILE_SIZE = 10_000;
const MAX_RESULTS = 200;
const MAX_MATCHES = 50;
const MAX_OUTPUT = 20_000;
const DEFAULT_TIMEOUT = 30_000;

function resolveInsideCwd(path: string) {
  const cwd = process.cwd();
  const resolved = resolve(cwd, path);
  const rel = relative(cwd, resolved);

  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("Path is outside the project directory");
  }

  return { cwd, resolved };
}

function truncate(value: string, limit: number) {
  return value.length > limit
    ? `${value.slice(0, limit)}\n... (truncated, ${value.length} total chars)`
    : value;
}

export async function executeLocalTool(toolName: string, input: unknown, mode: ModeType) {
  if (mode === Mode.PLAN && !["readFile", "listDirectory", "glob", "grep", "gitStatus", "gitDiff", "memorySearch"].includes(toolName)) {
    throw new Error(`Tool ${toolName} is not available in PLAN mode`);
  }

  // Check if this tool requires user approval
  if (requiresApproval(toolName)) {
    const approved = await requestApproval(toolName, input);
    if (!approved) {
      throw new Error(`Tool "${toolName}" was denied by the user.`);
    }
  }

  switch (toolName) {
    case "readFile": {
      const { path } = toolInputSchemas.readFile.parse(input);
      const { resolved } = resolveInsideCwd(path);
      const content = await readFile(resolved, "utf-8");
      return content.length > MAX_FILE_SIZE
        ? { content: content.slice(0, MAX_FILE_SIZE), truncated: true, totalLength: content.length }
        : { content };
    }
    case "listDirectory": {
      const { path } = toolInputSchemas.listDirectory.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const entries = await readdir(resolved);
      const results: { name: string; type: "file" | "directory" }[] = [];

      for (const entry of entries) {
        if (entry.startsWith(".") || entry === "node_modules") continue;
        const info = await stat(join(resolved, entry));
        results.push({ name: entry, type: info.isDirectory() ? "directory" : "file" });
      }

      results.sort((a, b) =>
        a.type !== b.type ? (a.type === "directory" ? -1 : 1) : a.name.localeCompare(b.name),
      );
      return { path: relative(cwd, resolved) || ".", entries: results };
    }
    case "glob": {
      const { pattern, path } = toolInputSchemas.glob.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const glob = new Bun.Glob(pattern);
      const files: string[] = [];
      let truncated = false;

      for await (const match of glob.scan({ cwd: resolved, dot: false, onlyFiles: true })) {
        if (match.includes("node_modules")) continue;
        if (files.length >= MAX_RESULTS) {
          truncated = true;
          break;
        }
        files.push(relative(cwd, resolve(resolved, match)));
      }

      files.sort();
      return { files, ...(truncated ? { truncated: true } : {}) };
    }
    case "grep": {
      const { pattern, path, include } = toolInputSchemas.grep.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);

      const result = await jsGrep(pattern, resolved, include);

      // Convert absolute paths to relative
      const matches = result.matches.map((m) => ({
        ...m,
        file: relative(cwd, join(resolved, m.file)).replace(/\\/g, "/") || m.file,
      }));

      return {
        matches,
        totalFiles: result.totalFiles,
        ...(result.truncated ? { truncated: true, totalMatches: matches.length } : {}),
      };
    }
    case "writeFile": {
      const { path, content } = toolInputSchemas.writeFile.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      await mkdir(dirname(resolved), { recursive: true });
      await writeFile(resolved, content, "utf-8");
      return {
        success: true as const,
        path: relative(cwd, resolved),
        bytesWritten: Buffer.byteLength(content, "utf-8"),
      };
    }
    case "editFile": {
      const { path, oldString, newString } = toolInputSchemas.editFile.parse(input);
      const { cwd, resolved } = resolveInsideCwd(path);
      const content = await readFile(resolved, "utf-8");
      const occurrences = content.split(oldString).length - 1;

      if (occurrences === 0) throw new Error("oldString not found in file");
      if (occurrences > 1) throw new Error(`oldString is ambiguous; found ${occurrences} matches`);

      await writeFile(resolved, content.replace(oldString, newString), "utf-8");
      return { success: true as const, path: relative(cwd, resolved) };
    }
    case "bash": {
      const { command, timeout = DEFAULT_TIMEOUT } = toolInputSchemas.bash.parse(input);

      // Use cross-platform shell (bash on Unix, cmd.exe on Windows)
      const [shell, baseArgs] = getShellCommand();
      const proc = Bun.spawn([shell, ...baseArgs, command], {
        cwd: resolveInsideCwd(".").resolved,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, TERM: "dumb" },
      });
      const timer = setTimeout(() => proc.kill(), timeout);
      const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]);
      const exitCode = await proc.exited;
      clearTimeout(timer);
      return {
        stdout: truncate(stdout, MAX_OUTPUT),
        stderr: truncate(stderr, MAX_OUTPUT),
        exitCode,
      };
    }
    case "gitStatus": {
      const { path } = toolInputSchemas.gitStatus.parse(input);
      const { resolved } = resolveInsideCwd(path);
      const proc = Bun.spawn(["git", "status", "--porcelain", "-b"], {
        cwd: resolved,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]);
      const exitCode = await proc.exited;
      if (exitCode !== 0) {
        return { error: stderr.trim() || "git status failed" };
      }
      return { output: stdout.trim() };
    }
    case "gitDiff": {
      const { path, staged } = toolInputSchemas.gitDiff.parse(input);
      const { resolved } = resolveInsideCwd(path);
      const args = ["diff"];
      if (staged) args.push("--staged");
      const proc = Bun.spawn(["git", ...args], {
        cwd: resolved,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]);
      const exitCode = await proc.exited;
      if (exitCode !== 0) {
        return { error: stderr.trim() || "git diff failed" };
      }
      return { output: stdout.trim() || "No changes." };
    }
    case "gitCommit": {
      const { message, path } = toolInputSchemas.gitCommit.parse(input);
      const { resolved } = resolveInsideCwd(path);
      const proc = Bun.spawn(["git", "commit", "-m", message], {
        cwd: resolved,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [stdout, stderr] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]);
      const exitCode = await proc.exited;
      if (exitCode !== 0) {
        return { error: stderr.trim() || "git commit failed" };
      }
      return { output: stdout.trim() };
    }
    case "memorySearch": {
      const { query, limit } = toolInputSchemas.memorySearch.parse(input);
      const results = await searchMemory(query, process.cwd(), { limit });
      return {
        query,
        results: results.map((r) => ({
          filePath: r.filePath,
          lineRange: r.lineRange,
          text: r.text,
          similarity: r._distance,
        })),
        totalResults: results.length,
      };
    }
    default:
      throw new Error(`Unknown tool: ${toolName}`);
  }
};
