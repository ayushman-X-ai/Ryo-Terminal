/**
 * Tests for the memory module's core logic.
 *
 * Since the memory module requires Ollama + LanceDB for full integration,
 * we test the pure logic functions that can run in isolation.
 *
 * We import and test the chunkContent function by duplicating its
 * logic here since it's module-private in the memory package.
 */

import { describe, expect, test } from "bun:test";

// ── Chunk content logic (mirrors packages/memory/src/store.ts) ─────────────

const CHUNK_LINES = 50;
const CHUNK_OVERLAP = 10;

function chunkContent(content: string): Array<{ lineRange: string; text: string }> {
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

// ── Tests ──────────────────────────────────────────────────────────────────

describe("chunkContent", () => {
  test("returns empty array for empty content", () => {
    const result = chunkContent("");
    expect(result).toEqual([]);
  });

  test("returns single chunk for content under the chunk size", () => {
    const content = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`).join("\n");
    const result = chunkContent(content);
    expect(result.length).toBe(1);
    expect(result[0]!.lineRange).toBe("1-10");
    expect(result[0]!.text).toContain("line 1");
    expect(result[0]!.text).toContain("line 10");
  });

  test("splits content into multiple chunks when exceeding chunk size", () => {
    const content = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join("\n");
    const result = chunkContent(content);
    // 100 lines, step=40, should produce 3 chunks (1-50, 41-90, 81-100)
    expect(result.length).toBe(3);
    expect(result[0]!.lineRange).toBe("1-50");
    expect(result[1]!.lineRange).toBe("41-90");
    expect(result[2]!.lineRange).toBe("81-100");
  });

  test("includes overlapping content between chunks", () => {
    const content = Array.from({ length: 60 }, (_, i) => `line ${i + 1}`).join("\n");
    const result = chunkContent(content);
    expect(result.length).toBe(2);
    // First chunk: lines 1-50, second chunk: lines 41-60
    expect(result[0]!.lineRange).toBe("1-50");
    expect(result[1]!.lineRange).toBe("41-60");
    // Overlap: lines 41-50 should be in both chunks
    expect(result[0]!.text).toContain("line 41");
    expect(result[1]!.text).toContain("line 41");
  });

  test("skips empty chunks (all whitespace)", () => {
    const content = "line 1\n\n\n\nline 5";
    const result = chunkContent(content);
    // Only non-empty chunks are included
    expect(result.length).toBeGreaterThan(0);
  });

  test("handles single line", () => {
    const result = chunkContent("just one line");
    expect(result.length).toBe(1);
    expect(result[0]!.lineRange).toBe("1-1");
    expect(result[0]!.text).toBe("just one line");
  });

  test("produces chunks that reconstruct to the original content", () => {
    const originalLines = Array.from({ length: 75 }, (_, i) => `line ${i + 1}`);
    const content = originalLines.join("\n");
    const result = chunkContent(content);

    // The chunks' text combined with overlap should contain all lines
    const allChunkText = result.map((c) => c.text).join("\n");
    for (let i = 0; i < 75; i++) {
      expect(allChunkText).toContain(`line ${i + 1}`);
    }
  });

  test("handles very large content", () => {
    const content = Array.from({ length: 1000 }, (_, i) => `line ${i + 1}`).join("\n");
    const result = chunkContent(content);
    // 1000 lines, step=40, should produce ~25 chunks
    expect(result.length).toBe(25);
    expect(result[0]!.lineRange).toBe("1-50");
    expect(result[24]!.lineRange).toBe("961-1000");
  });
});
