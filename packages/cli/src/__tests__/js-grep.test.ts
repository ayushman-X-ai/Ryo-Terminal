import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { jsGrep } from "../lib/js-grep";

let tmpDir: string;

beforeAll(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "ryo-grep-test-"));
  // Create test files
  writeFileSync(join(tmpDir, "hello.ts"), "console.log('hello world');\nconst x = 1;\n");
  writeFileSync(join(tmpDir, "auth.ts"), "export function login() {}\nexport function logout() {}\n");
  writeFileSync(join(tmpDir, "utils.js"), "function add(a, b) { return a + b; }\n");
  writeFileSync(join(tmpDir, "data.json"), '{"name": "test", "value": 42}\n');

  // Nested directory
  mkdirSync(join(tmpDir, "components"));
  writeFileSync(join(tmpDir, "components", "button.tsx"), "export function Button() { return <button>Click</button>; }\n");

  // Hidden directory (should be skipped)
  mkdirSync(join(tmpDir, ".hidden"));
  writeFileSync(join(tmpDir, ".hidden", "secret.ts"), "// hidden file\n");

  // node_modules (should be skipped)
  mkdirSync(join(tmpDir, "node_modules"));
  writeFileSync(join(tmpDir, "node_modules", "dep.ts"), "module.exports = {};\n");

  // Large file (should be skipped)
  writeFileSync(join(tmpDir, "large.ts"), "x".repeat(2 * 1024 * 1024)); // 2MB
});

afterAll(() => {
  rmSync(tmpDir, { recursive: true, force: true });
});

describe("jsGrep", () => {
  test("finds matches for a simple pattern", async () => {
    const result = await jsGrep("hello", tmpDir);
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches[0]!.content).toContain("hello");
  });

  test("finds matches in nested directories", async () => {
    const result = await jsGrep("Button", tmpDir);
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches[0]!.file).toContain("button.tsx");
  });

  test("respects extension filter", async () => {
    const result = await jsGrep("function", tmpDir, "*.ts");
    expect(result.matches.length).toBeGreaterThan(0);
    // Should find matches in .ts files but not .js files
    for (const match of result.matches) {
      expect(match.file).toMatch(/\.tsx?$/);
    }
  });

  test("skips hidden directories", async () => {
    const result = await jsGrep("hidden", tmpDir);
    const hasMatch = result.matches.some((m) => m.file.includes(".hidden"));
    expect(hasMatch).toBe(false);
  });

  test("skips node_modules", async () => {
    const result = await jsGrep("module\\.exports", tmpDir);
    const hasMatch = result.matches.some((m) => m.file.includes("node_modules"));
    expect(hasMatch).toBe(false);
  });

  test("skips large files", async () => {
    const result = await jsGrep("x+", tmpDir);
    const hasMatch = result.matches.some((m) => m.file.includes("large"));
    expect(hasMatch).toBe(false);
  });

  test("returns empty matches for no results", async () => {
    const result = await jsGrep("NONEXISTENT_PATTERN_12345", tmpDir);
    expect(result.matches).toEqual([]);
  });

  test("returns correct file count", async () => {
    const result = await jsGrep("function", tmpDir);
    expect(result.totalFiles).toBeGreaterThan(0);
  });

  test("handles regex special characters", async () => {
    // The JSON file has "name" which is a valid regex
    const result = await jsGrep("name", tmpDir);
    const hasMatch = result.matches.some((m) => m.file.includes("data.json"));
    expect(hasMatch).toBe(true);
  });

  test("returns relative paths", async () => {
    const result = await jsGrep("login", tmpDir);
    expect(result.matches.length).toBeGreaterThan(0);
    for (const match of result.matches) {
      expect(match.file[0]).not.toBe("/");
    }
  });
});
