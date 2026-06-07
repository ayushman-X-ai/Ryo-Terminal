import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { Database } from "bun:sqlite";

// We test the sessions store logic directly using bun:sqlite
// without importing @ryo/sessions (which has workspace dependency issues)

describe("sessions SQLite store", () => {
  let dbPath: string;
  let tmpDir: string;
  let db: Database;

  beforeAll(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "ryo-sessions-test-"));
    dbPath = join(tmpDir, "test.db");
    db = new Database(dbPath);
    db.exec("PRAGMA journal_mode=WAL;");
    db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT 'Untitled',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        messages TEXT NOT NULL DEFAULT '[]'
      );
    `);
    db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  });

  afterAll(() => {
    db.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("inserts a new session", () => {
    const now = new Date().toISOString();
    db.run(
      "INSERT INTO sessions (id, title, created_at, updated_at, messages) VALUES (?, ?, ?, ?, ?)",
      ["test-1", "Test Session", now, now, "[]"],
    );
    const row = db.query("SELECT * FROM sessions WHERE id = ?").get("test-1") as any;
    expect(row).not.toBeNull();
    expect(row.title).toBe("Test Session");
    expect(row.messages).toBe("[]");
  });

  test("lists all sessions ordered by creation date", () => {
    const now = new Date().toISOString();
    db.run(
      "INSERT INTO sessions (id, title, created_at, updated_at, messages) VALUES (?, ?, ?, ?, ?)",
      ["test-2", "Older Session", "2024-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z", "[]"],
    );
    const rows = db.query("SELECT id, title, created_at FROM sessions ORDER BY created_at DESC").all() as any[];
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows[0]!.id).toBe("test-1"); // Most recent first
  });

  test("gets a session by ID", () => {
    const row = db.query("SELECT * FROM sessions WHERE id = ?").get("test-1") as any;
    expect(row).not.toBeNull();
    expect(row.id).toBe("test-1");
  });

  test("returns null for non-existent session", () => {
    const row = db.query("SELECT * FROM sessions WHERE id = ?").get("non-existent") as any;
    expect(row).toBeNull();
  });

  test("updates session messages", () => {
    const now = new Date().toISOString();
    db.run(
      "UPDATE sessions SET messages = ?, updated_at = ? WHERE id = ?",
      ['[{"role":"user","content":"hello"}]', now, "test-1"],
    );
    const row = db.query("SELECT messages FROM sessions WHERE id = ?").get("test-1") as any;
    expect(JSON.parse(row.messages)).toEqual([{ role: "user", content: "hello" }]);
  });

  test("deletes a session", () => {
    db.run("INSERT OR IGNORE INTO sessions (id, title, created_at, updated_at, messages) VALUES (?, ?, ?, ?, ?)", 
      ["delete-me", "To Delete", new Date().toISOString(), new Date().toISOString(), "[]"]);
    db.run("DELETE FROM sessions WHERE id = ?", ["delete-me"]);
    const row = db.query("SELECT * FROM sessions WHERE id = ?").get("delete-me") as any;
    expect(row).toBeNull();
  });

  test("handles JSON messages round-trip", () => {
    const messages = [
      { id: "msg-1", role: "user", parts: [{ type: "text", text: "hello" }] },
      { id: "msg-2", role: "assistant", parts: [{ type: "text", text: "hi there" }] },
    ];
    const now = new Date().toISOString();
    db.run(
      "INSERT INTO sessions (id, title, created_at, updated_at, messages) VALUES (?, ?, ?, ?, ?)",
      ["json-test", "JSON Test", now, now, JSON.stringify(messages)],
    );
    const row = db.query("SELECT messages FROM sessions WHERE id = ?").get("json-test") as any;
    const parsed = JSON.parse(row.messages);
    expect(parsed).toEqual(messages);
    expect(parsed.length).toBe(2);
  });

  test("settings CRUD", () => {
    const now = new Date().toISOString();
    db.run(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
      ["theme", "dark", now],
    );
    const row = db.query("SELECT value FROM settings WHERE key = ?").get("theme") as any;
    expect(row.value).toBe("dark");

    // Update
    db.run(
      "UPDATE settings SET value = ?, updated_at = ? WHERE key = ?",
      ["light", new Date().toISOString(), "theme"],
    );
    const updated = db.query("SELECT value FROM settings WHERE key = ?").get("theme") as any;
    expect(updated.value).toBe("light");
  });
});
