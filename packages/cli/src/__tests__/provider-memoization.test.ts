import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ── Static analysis helpers ──────────────────────────────────────

const SRC_DIR = resolve(import.meta.dir, "..");

function readProvider(name: string): string {
  return readFileSync(resolve(SRC_DIR, "providers", name, "index.tsx"), "utf-8");
}

function assertContains(source: string, pattern: string, description: string): void {
  expect(source.includes(pattern)).toBe(true);
}

function assertNotContains(source: string, pattern: string, description: string): void {
  expect(source.includes(pattern)).toBe(false);
}

// ── Theme Provider ──────────────────────────────────────────────

describe("ThemeProvider memoization", () => {
  const source = readProvider("theme");

  test("uses useMemo for context value", () => {
    assertContains(source, "useMemo", "ThemeProvider should use useMemo");
    assertContains(
      source,
      "() => ({ colors: currentTheme.colors, currentTheme, setTheme })",
      "ThemeProvider useMemo should return the correct value shape",
    );
  });

  test("useMemo depends on currentTheme and setTheme", () => {
    assertContains(
      source,
      "[currentTheme, setTheme]",
      "ThemeProvider useMemo deps should be [currentTheme, setTheme]",
    );
  });

  test("setTheme has empty deps array (stable reference)", () => {
    assertContains(
      source,
      "useCallback((theme: Theme) => {",
      "ThemeProvider should define setTheme as useCallback",
    );
    assertContains(
      source,
      ", []);",
      "ThemeProvider setTheme useCallback should have [] deps",
    );
  });

  test("does NOT pass inline object to context value", () => {
    assertNotContains(
      source,
      "value={{ colors: currentTheme.colors",
      "ThemeProvider should NOT use inline object for context value",
    );
  });

  test("exports ThemeProvider and useTheme", () => {
    assertContains(source, "export function ThemeProvider", "ThemeProvider should be exported");
    assertContains(source, "export function useTheme", "useTheme should be exported");
  });
});

// ── PromptConfig Provider ───────────────────────────────────────

describe("PromptConfigProvider memoization", () => {
  const source = readProvider("prompt-config");

  test("uses useMemo for context value", () => {
    assertContains(source, "useMemo", "PromptConfigProvider should use useMemo");
    assertContains(
      source,
      "() => ({ mode, toggleMode, setMode, model, setModel })",
      "PromptConfigProvider useMemo should return the correct value shape",
    );
  });

  test("useMemo depends on mode, model, and all callbacks", () => {
    assertContains(
      source,
      "[mode, model, toggleMode, setMode, setModel]",
      "PromptConfigProvider useMemo deps should include mode, model, and all callbacks",
    );
  });

  test("all callbacks have empty deps (stable references)", () => {
    // setMode
    expect(source.match(/const setMode = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    // setModel
    expect(source.match(/const setModel = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    // toggleMode
    expect(source.match(/const toggleMode = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
  });

  test("does NOT pass inline object to context value", () => {
    assertNotContains(
      source,
      "value={{ mode",
      "PromptConfigProvider should NOT use inline object for context value",
    );
  });

  test("exports PromptConfigProvider and usePromptConfig", () => {
    assertContains(source, "export function PromptConfigProvider", "PromptConfigProvider should be exported");
    assertContains(source, "export function usePromptConfig", "usePromptConfig should be exported");
  });
});

// ── Dialog Provider ─────────────────────────────────────────────

describe("DialogProvider memoization", () => {
  const source = readProvider("dialog");

  test("uses useMemo for context value", () => {
    assertContains(source, "useMemo", "DialogProvider should use useMemo");
    assertContains(
      source,
      "[open, close]",
      "DialogProvider useMemo deps should be [open, close]",
    );
  });

  test("close depends on pop only (stable chain)", () => {
    assertContains(
      source,
      "useCallback(() => {",
      "DialogProvider close is a useCallback",
    );
    // pop is from useKeyboardLayer which is stable
    assertContains(source, ", [pop]);", "close depends on pop");
  });

  test("open depends on push and close (both stable)", () => {
    assertContains(
      source,
      "[push, close]",
      "open depends on push and close",
    );
  });

  test("does NOT pass inline object to context value", () => {
    assertNotContains(
      source,
      "value: DialogContextValue = {",
      "DialogProvider should NOT use inline object for context value",
    );
  });

  test("exports DialogProvider and useDialog", () => {
    assertContains(source, "export function DialogProvider", "DialogProvider should be exported");
    assertContains(source, "export function useDialog", "useDialog should be exported");
  });
});

// ── KeyboardLayer Provider ──────────────────────────────────────

describe("KeyboardLayerProvider memoization", () => {
  const source = readProvider("keyboard-layer");

  test("uses useMemo for context value", () => {
    assertContains(source, "useMemo", "KeyboardLayerProvider should use useMemo");
    assertContains(
      source,
      "[push, pop, isTopLayer, setResponder]",
      "KeyboardLayerProvider useMemo deps should be [push, pop, isTopLayer, setResponder]",
    );
  });

  test("isTopLayer reads stackRef.current (not stack state) for stable reference", () => {
    assertContains(
      source,
      "stackRef.current",
      "isTopLayer should read from stackRef.current instead of stack",
    );
  });

  test("isTopLayer has empty deps (stable reference)", () => {
    assertContains(
      source,
      "const isTopLayer = useCallback(",
      "isTopLayer should be defined as useCallback",
    );
    // Check that deps is [] not [stack]
    const match = source.match(/const isTopLayer = useCallback\([\s\S]*?,\s*(\[.*?\])\)/);
    expect(match).not.toBeNull();
    if (match) {
      expect(match[1]).toBe("[]");
    }
  });

  test("all callbacks have empty deps (stable references)", () => {
    expect(source.match(/const push = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(source.match(/const pop = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(source.match(/const setResponder = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
  });

  test("does NOT pass inline object to context value", () => {
    assertNotContains(
      source,
      "value={{ push, pop",
      "KeyboardLayerProvider should NOT use inline object for context value",
    );
  });

  test("exports KeyboardLayerProvider and useKeyboardLayer", () => {
    assertContains(source, "export function KeyboardLayerProvider", "KeyboardLayerProvider should be exported");
    assertContains(source, "export function useKeyboardLayer", "useKeyboardLayer should be exported");
  });
});

// ── Cross-provider dependency chain ─────────────────────────────

describe("Provider dependency chain stability", () => {
  const theme = readProvider("theme");
  const promptConfig = readProvider("prompt-config");
  const dialog = readProvider("dialog");
  const keyboardLayer = readProvider("keyboard-layer");

  test("all callbacks in all providers have [] deps where appropriate", () => {
    // ThemeProvider: setTheme
    expect(theme.match(/const setTheme = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    // PromptConfigProvider: setMode, setModel, toggleMode
    expect(promptConfig.match(/const setMode = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(promptConfig.match(/const setModel = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(promptConfig.match(/const toggleMode = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    // KeyboardLayerProvider: push, pop, isTopLayer, setResponder
    expect(keyboardLayer.match(/const push = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(keyboardLayer.match(/const pop = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
    expect(keyboardLayer.match(/const setResponder = useCallback\([\s\S]*?, \[\]\)/)).not.toBeNull();
  });

  test("all providers wrap context value in useMemo", () => {
    // Count useMemo imports in each file
    expect(theme.match(/useMemo/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(promptConfig.match(/useMemo/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(dialog.match(/useMemo/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(keyboardLayer.match(/useMemo/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  test("no provider uses inline object for context value", () => {
    // Check none of the providers pass a raw object as context value
    const providers = [theme, promptConfig, dialog, keyboardLayer];
    for (const src of providers) {
      // Should NOT have value={{... without useMemo wrapping
      // It's allowed to have value={...} for variables, just not inline objects
      const hasInlineValue = /value=\{\s*\{[^}]*\}\s*\}/.test(src);
      expect(hasInlineValue).toBe(false);
    }
  });
});
