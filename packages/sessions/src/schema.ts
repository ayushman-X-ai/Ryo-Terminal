import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * Sessions table — stores conversation sessions locally.
 * Messages are stored as a JSON string in the `messages` column.
 */
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default("Untitled"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  messages: text("messages").notNull().default("[]"),
});

/**
 * Settings key-value store for miscellaneous app settings.
 */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type SessionRow = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
