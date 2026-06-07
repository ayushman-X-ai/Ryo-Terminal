/**
 * Pure-JS grep implementation.
 *
 * Replaces the system `grep` binary so RYO Terminal works on Windows
 * where grep isn't available. Also faster for small searches since
 * there's no process spawn overhead.
 *
 * Excludes node_modules, .git, and hidden files by default.
 */

import { readFile, readdir, stat } from "fs/promises";
import { join, relative } from "path";

export type GrepMatch = {
  file: string;
  line: number;
  content: string;
};

export type GrepResult = {
  matches: GrepMatch[];
  totalFiles: number;
  truncated?: boolean;
  totalMatches?: number;
};

const DEFAULT_EXCLUDE_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", ".cache", "target", "vendor"]);
const MAX_FILE_SIZE = 1024 * 1024; // 1 MB — skip binary files
const MAX_MATCHES = 50;

/**
 * Recursively search files under `rootDir` for lines matching `pattern`.
 *
 * @param pattern   Regex pattern string (passed to `new RegExp()`)
 * @param rootDir   Absolute path to the directory to search
 * @param includeGlob  Optional file extension filter (e.g. "*.ts" means only match .ts files)
 */
export async function jsGrep(
  pattern: string,
  rootDir: string,
  includeGlob?: string,
): Promise<GrepResult> {
  const regex = new RegExp(pattern);
  const matches: GrepMatch[] = [];
  let totalFiles = 0;
  let truncated = false;

  // Convert includeGlob to a simple extension check
  const allowedExt: string[] = [];
  if (includeGlob) {
    // "*.ts" => [".ts"]
    // "*.{ts,tsx}" => [".ts", ".tsx"]
    const extMatch = includeGlob.match(/\{([^}]+)\}/);
    if (extMatch) {
      allowedExt.push(...extMatch[1]!.split(",").map((e) => e.trim().replace(/^\*\.?/, ".")));
    } else {
      const ext = includeGlob.replace(/^\*\.?/, ".");
      allowedExt.push(ext);
    }
  }

  async function walk(dir: string): Promise<void> {
    if (matches.length >= MAX_MATCHES) {
      truncated = true;
      return;
    }

    let entries: string[];
    try {
      entries = await readdir(dir);
    } catch {
      return; // Permission denied, skip
    }

    for (const entry of entries) {
      if (matches.length >= MAX_MATCHES) break;

      // Skip hidden files/dirs (starting with .)
      if (entry.startsWith(".")) continue;

      const fullPath = join(dir, entry);

      let stats;
      try {
        stats = await stat(fullPath);
      } catch {
        continue;
      }

      if (stats.isDirectory()) {
        if (DEFAULT_EXCLUDE_DIRS.has(entry)) continue;
        await walk(fullPath);
      } else if (stats.isFile() && stats.size <= MAX_FILE_SIZE) {
        // Apply extension filter if specified
        if (allowedExt.length > 0) {
          const ext = "." + entry.split(".").pop();
          if (!allowedExt.includes(ext)) continue;
        }

        totalFiles++;
        await searchFile(fullPath, regex, matches, rootDir);
      }
    }
  }

  await walk(rootDir);

  return {
    matches,
    totalFiles,
    ...(truncated ? { truncated: true, totalMatches: MAX_MATCHES } : {}),
  };
}

/**
 * Search a single file for lines matching the regex.
 */
async function searchFile(
  filePath: string,
  regex: RegExp,
  matches: GrepMatch[],
  rootDir: string,
): Promise<void> {
  let content: string;
  try {
    content = await readFile(filePath, "utf-8");
  } catch {
    return; // Binary file or permission denied
  }

  // Quick check: does the file even contain the pattern?
  if (!regex.test(content)) return;
  // Reset lastIndex since we used test()
  regex.lastIndex = 0;

  const lines = content.split("\n");
  const relativePath = relative(rootDir, filePath).replace(/\\/g, "/");

  for (let i = 0; i < lines.length; i++) {
    if (matches.length >= MAX_MATCHES) break;

    const line = lines[i]!;
    if (regex.test(line)) {
      matches.push({
        file: relativePath,
        line: i + 1,
        content: line,
      });
    }
    regex.lastIndex = 0;
  }
}
