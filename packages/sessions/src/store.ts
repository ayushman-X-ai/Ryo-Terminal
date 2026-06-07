import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { eq, desc } from "drizzle-orm";
import { sessions, settings, type SessionRow, type NewSession } from "./schema";
import { RYO_DIR } from "@ryo/config/store";
import { join } from "node:path";
import { mkdirSync } from "node:fs";

const DB_PATH = join(RYO_DIR, "sessions.db");

let dbInstance: ReturnType<typeof drizzle> | null = null;

/** The underlying bun:sqlite Database handle, kept for raw queries. */
let sqliteDb: Database | null = null;

function getDb() {
  if (!dbInstance) {
    mkdirSync(RYO_DIR, { recursive: true });
    sqliteDb = new Database(DB_PATH);
    sqliteDb.exec("PRAGMA journal_mode=WAL;");

    // Run schema migrations using raw SQL on the underlying database.
    // This avoids depending on drizzle internal structure.
    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT 'Untitled',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        messages TEXT NOT NULL DEFAULT '[]'
      );
    `);
    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    dbInstance = drizzle(sqliteDb);
  }
  return dbInstance;
}

// ── Session CRUD ──────────────────────────────────────────────────

export type SessionInfo = {
  id: string;
  title: string;
  createdAt: string;
};

export type SessionData = SessionInfo & {
  messages: string; // JSON string of Message[]
};

/** Create a new session */
export function createSession(id: string, title: string): void {
  const now = new Date().toISOString();
  getDb()
    .insert(sessions)
    .values({ id, title, createdAt: now, updatedAt: now, messages: "[]" })
    .run();
}

/** Get summary info for all sessions (no message bodies) */
export function listSessions(): SessionInfo[] {
  const rows = getDb()
    .select({
      id: sessions.id,
      title: sessions.title,
      createdAt: sessions.createdAt,
    })
    .from(sessions)
    .orderBy(desc(sessions.createdAt))
    .all();

  return rows;
}

/** Get a full session by ID (with messages) */
export function getSession(id: string): SessionData | null {
  const row = getDb()
    .select()
    .from(sessions)
    .where(eq(sessions.id, id))
    .get();

  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt,
    messages: row.messages,
  };
}

/** Update session messages and title */
export function updateSession(
  id: string,
  data: { messages?: string; title?: string },
): void {
  const now = new Date().toISOString();
  const updateData: Partial<NewSession> = { updatedAt: now };

  if (data.messages !== undefined) updateData.messages = data.messages;
  if (data.title !== undefined) updateData.title = data.title;

  getDb()
    .update(sessions)
    .set(updateData)
    .where(eq(sessions.id, id))
    .run();
}

/** Delete a session */
export function deleteSession(id: string): void {
  getDb()
    .delete(sessions)
    .where(eq(sessions.id, id))
    .run();
}

// ── Settings helpers ──────────────────────────────────────────────

/** Get a setting value by key */
export function getSetting(key: string): string | null {
  const row = getDb()
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .get();

  return row?.value ?? null;
}

/** Set a setting value */
export function setSetting(key: string, value: string): void {
  const now = new Date().toISOString();

  // Use INSERT OR REPLACE
  const db = getDb();
  const existing = db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .get();

  if (existing) {
    db.update(settings)
      .set({ value, updatedAt: now })
      .where(eq(settings.key, key))
      .run();
  } else {
    db.insert(settings)
      .values({ key, value, updatedAt: now })
      .run();
  }
}
