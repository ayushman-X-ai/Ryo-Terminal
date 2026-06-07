/**
 * LanceDB-powered vector store for local memory.
 *
 * Prerequisites:
 *   - Ollama must be running with the nomic-embed-text model pulled.
 *   - The @lancedb/lancedb package must be installed.
 */

import * as lancedb from "@lancedb/lancedb";
import { RYO_DIR } from "@ryo/config/store";
import { join } from "node:path";
import { existsSync, readFileSync, statSync } from "node:fs";
import { generateEmbedding } from "./embeddings";

// ── Types ──────────────────────────────────────────────────────────────────

export type MemoryEntry = {
  /** Unique identifier (filePath + line range) */
  id: string;
  /** Embedding vector (nomic-embed-text => 768 dims) */
  vector: number[];
  /** The chunk of text content */
  text: string;
  /** Absolute path to the file */
  filePath: string;
  /** Line range in the file (e.g. "1-50") */
  lineRange: string;
  /** Last modified timestamp (ms) */
  lastModified: number;
  /** Project root used to scope searches */
  projectRoot: string;
};

export type SearchResult = {
  id: string;
  text: string;
  filePath: string;
  lineRange: string;
  lastModified: number;
  projectRoot: string;
  /** LanceDB similarity score (lower = more similar) */
  _distance: number;
};

export type MemoryConfig = {
  /** Ollama embedding endpoint */
  endpoint?: string;
  /** Embedding model name */
  model?: string;
};

// ── Defaults ───────────────────────────────────────────────────────────────

const MEMORY_DIR = join(RYO_DIR, "memory.lance");
const CHUNK_LINES = 50;
const CHUNK_OVERLAP = 10;

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Produce a deterministic id from filePath + lineRange.
 * This guarantees no collisions across different files.
 */
function makeId(filePath: string, lineRange: string): string {
  return `${filePath}::${lineRange}`;
}

/**
 * Escape a string for use in a LanceDB SQL filter value.
 * LanceDB uses single-quote delimited strings; double up single quotes.
 */
function escapeSql(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * Split file content into overlapping line-based chunks.
 * Returns an array of { lineRange, text }.
 */
function chunkContent(
  content: string,
): Array<{ lineRange: string; text: string }> {
  const lines = content.split("\n");
  if (lines.length === 0) return [];

  const chunks: Array<{ lineRange: string; text: string }> = [];
  const step = CHUNK_LINES - CHUNK_OVERLAP;

  for (let start = 0; start < lines.length; start += step) {
    const end = Math.min(start + CHUNK_LINES, lines.length);
    const chunk = lines.slice(start, end);
    const text = chunk.join("\n").trim();
    if (text.length === 0) continue;

    chunks.push({
      lineRange: `${start + 1}-${end}`,
      text,
    });
  }

  return chunks;
}

/**
 * Validate that a file is indexable (exists, within size limits).
 */
function isIndexableFile(filePath: string): boolean {
  if (!existsSync(filePath)) return false;
  try {
    const stat = statSync(filePath);
    if (stat.size > 500 * 1024) return false;
    if (stat.size === 0) return false;
    return true;
  } catch {
    return false;
  }
}

// ── Store ──────────────────────────────────────────────────────────────────

let _db: lancedb.Connection | null = null;
let _table: lancedb.Table<Record<string, unknown>> | null = null;
let _initialized = false;

/**
 * Get (or initialise) the LanceDB database and the "files" table.
 */
export async function initMemoryStore(): Promise<void> {
  if (_initialized) return;

  _db = await lancedb.connect(MEMORY_DIR);

  const tableNames = await _db.tableNames();
  if (tableNames.includes("files")) {
    _table = await _db.openTable("files");
  } else {
    _table = await _db.createTable("files", [], { mode: "create" });
  }

  _initialized = true;
}

/**
 * Index a single file: chunk => embed => upsert into LanceDB.
 *
 * Old entries for the same file are removed before inserting fresh ones.
 */
export async function indexFile(
  filePath: string,
  projectRoot: string,
  config?: MemoryConfig,
): Promise<void> {
  await initMemoryStore();
  if (!isIndexableFile(filePath)) return;

  const content = readFileSync(filePath, "utf-8");
  const chunks = chunkContent(content);
  if (chunks.length === 0) return;

  const lastModified = statSync(filePath).mtimeMs;

  // Generate embeddings for all chunks in parallel
  const texts = chunks.map((c) => c.text);
  const embeddings = await Promise.all(
    texts.map((text) => generateEmbedding(text, config)),
  );

  const rows = chunks.map((chunk, i) => ({
    id: makeId(filePath, chunk.lineRange),
    vector: embeddings[i]!,
    text: chunk.text,
    filePath,
    lineRange: chunk.lineRange,
    lastModified,
    projectRoot,
  }));

  // Remove old entries for this file, then insert fresh ones
  await _table!
    .delete(`filePath = ${escapeSql(filePath)}`)
    .catch(() => {});
  await _table!.add(rows);
}

/**
 * Index all files under a project.
 *
 * @param projectRoot  Absolute path to the project root.
 * @param filePaths    List of file paths relative to projectRoot.
 */
export async function indexProject(
  projectRoot: string,
  filePaths: string[],
): Promise<void> {
  await initMemoryStore();

  for (const relativePath of filePaths) {
    const absolutePath = join(projectRoot, relativePath);
    if (isIndexableFile(absolutePath)) {
      try {
        await indexFile(absolutePath, projectRoot);
      } catch (err) {
        console.error(`[memory] Failed to index ${absolutePath}:`, err);
      }
    }
  }
}

/**
 * Search for entries semantically similar to `query`, scoped to a project.
 *
 * @returns A ranked list of matching entries with similarity scores.
 */
export async function searchMemory(
  query: string,
  projectRoot: string,
  options?: { limit?: number; config?: MemoryConfig },
): Promise<SearchResult[]> {
  await initMemoryStore();

  const vector = await generateEmbedding(query, options?.config);
  const limit = options?.limit ?? 10;

  const results = await _table!
    .search(vector)
    .metricType("cosine")
    .filter(`projectRoot = ${escapeSql(projectRoot)}`)
    .limit(limit)
    .execute();

  return (results as unknown as SearchResult[]).map((r) => ({
    id: r.id,
    text: r.text,
    filePath: r.filePath,
    lineRange: r.lineRange,
    lastModified: r.lastModified,
    projectRoot: r.projectRoot,
    _distance: r._distance ?? 0,
  }));
}

/**
 * Remove all indexed entries for a specific file.
 */
export async function deleteFileIndex(filePath: string): Promise<void> {
  await initMemoryStore();
  await _table!
    .delete(`filePath = ${escapeSql(filePath)}`)
    .catch(() => {});
}

/**
 * Clear all indexed data (drop and recreate the table).
 */
export async function clearMemory(): Promise<void> {
  _initialized = false;
  _table = null;
  if (_db) {
    await _db.dropTable("files").catch(() => {});
  }
  _table = await _db!.createTable("files", [], { mode: "create" });
  _initialized = true;
}

/**
 * Gracefully close the database connection.
 */
export async function closeMemoryStore(): Promise<void> {
  _table = null;
  _initialized = false;
  _db = null;
}
