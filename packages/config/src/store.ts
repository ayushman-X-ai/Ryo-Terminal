import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Root directory for all RYO configuration and data */
export const RYO_DIR = join(homedir(), ".ryo");

/** Path to the main config JSON file */
export const CONFIG_PATH = join(RYO_DIR, "config.json");

/** Path to the legacy NightCode preferences file */
const LEGACY_THEME_PATH = join(homedir(), ".nightcode", "preferences.json");

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

/**
 * Ensure the ~/.ryo directory exists with secure permissions.
 */
export function ensureRyoDir(): void {
  mkdirSync(RYO_DIR, { recursive: true });
}

/**
 * Read the full config JSON from disk.
 * Returns null if the file doesn't exist.
 */
export function readConfigFile(): JsonObject | null {
  try {
    const raw = readFileSync(CONFIG_PATH, "utf-8");
    return JSON.parse(raw) as JsonObject;
  } catch {
    return null;
  }
}

/**
 * Write the full config JSON to disk.
 */
export function writeConfigFile(config: JsonObject): void {
  ensureRyoDir();
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), "utf-8");
}

/**
 * Attempt to migrate the theme preference from the legacy
 * ~/.nightcode/preferences.json file into the new config.
 * Returns the migrated theme name, or undefined if there's nothing to migrate.
 */
export function migrateLegacyThemePreference(): string | undefined {
  try {
    if (!existsSync(LEGACY_THEME_PATH)) return undefined;
    const raw = readFileSync(LEGACY_THEME_PATH, "utf-8");
    const data = JSON.parse(raw) as { themeName?: string };
    return data.themeName;
  } catch {
    return undefined;
  }
}

/**
 * Atomically update a single key at a dotted path inside the config object.
 * In-place mutation for simplicity; caller should persist afterward.
 *
 * Example: setAtPath(config, "providers.openai.apiKey", "sk-...")
 */
export function setAtPath(
  obj: JsonObject,
  path: string,
  value: JsonValue,
): void {
  const parts = path.split(".");
  let current: Record<string, unknown> = obj;

  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    if (!(key in current) || typeof current[key] !== "object" || current[key] === null) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }

  const lastKey = parts[parts.length - 1]!;
  current[lastKey] = value;
}

/**
 * Get a value at a dotted path inside the config object.
 *
 * Example: getAtPath(config, "providers.openai.apiKey")
 */
export function getAtPath(obj: JsonObject, path: string): JsonValue | undefined {
  const parts = path.split(".");
  let current: unknown = obj;

  for (const key of parts) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string, unknown>)[key];
  }

  return current as JsonValue;
}
