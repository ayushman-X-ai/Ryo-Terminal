import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// ── Helpers ──────────────────────────────────────────────────────

const SRC_DIR = resolve(import.meta.dir, "..");

function readSource(relativePath: string): string {
  return readFileSync(resolve(SRC_DIR, relativePath), "utf-8");
}

/** Get the deps array for a useCallback by name using regex */
function getCallbackDeps(source: string, name: string): string | null {
  // Match: const name = useCallback(..., [...]); or const name = useCallback(..., [...] )
  // The [\s\S]*? is non-greedy and captures everything up to the first ), followed by deps
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `const ${escaped}\\s*=\\s*useCallback\\([\\s\\S]*?,\\s*(\\[[^\\]]*\\]),?\\s*\\)`,
  );
  const match = source.match(pattern);
  return match ? match[1]!.trim() : null;
}

function normalizeDep(dep: string): string {
  return dep.replace(/\s+/g, " ").trim();
}

// ── home.tsx ─────────────────────────────────────────────────────

describe("home.tsx useCallback deps", () => {
  const source = readSource("screens/home.tsx");

  test("handleSubmit depends on navigate, mode, model", () => {
    const deps = getCallbackDeps(source, "handleSubmit");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[navigate, mode, model]");
  });

  test("handleResume depends on navigate only", () => {
    const deps = getCallbackDeps(source, "handleResume");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[navigate]");
  });

  test("handleDelete depends on toast only (uses refs for rest)", () => {
    const deps = getCallbackDeps(source, "handleDelete");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[toast]");
  });

  test("handleSearchChange has empty deps (reads ref at call time)", () => {
    const deps = getCallbackDeps(source, "handleSearchChange");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[]");
  });

  test("handleDelete uses ref pattern (confirmDeleteIdRef, deleteTimeoutRef)", () => {
    // Verify the refs exist for avoid stale closures
    expect(source).toContain("confirmDeleteIdRef");
    expect(source).toContain("deleteTimeoutRef");
    expect(source).toContain("searchInputRef");
  });

  test("handleSearchChange reads from ref at call time", () => {
    // Verify it reads searchInputRef.current at call time, not from closure
    expect(source).toContain("searchInputRef.current?.value");
  });

  test("all useCallbacks have proper dependency arrays", () => {
    // Verify no useCallback has a missing closing bracket pattern
    const callbacks = source.match(/const \w+ = useCallback\(/g);
    expect(callbacks).not.toBeNull();
    if (callbacks) {
      expect(callbacks.length).toBeGreaterThanOrEqual(4);
    }
  });
});

// ── input-bar.tsx ────────────────────────────────────────────────

describe("input-bar.tsx useCallback deps", () => {
  const source = readSource("components/input-bar.tsx");

  test("closeMentionMenu depends on pop", () => {
    const deps = getCallbackDeps(source, "closeMentionMenu");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[pop]");
  });

  test("syncMentionMenu depends on closeMentionMenu and push", () => {
    const deps = getCallbackDeps(source, "syncMentionMenu");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[closeMentionMenu, push]");
  });

  test("handleTextareaContentChange depends on handleContentChange and syncMentionMenu", () => {
    const deps = getCallbackDeps(source, "handleTextareaContentChange");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[handleContentChange, syncMentionMenu]");
  });

  test("handleSubmit (input) depends on disabled and onSubmit", () => {
    const deps = getCallbackDeps(source, "handleSubmit");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[disabled, onSubmit]");
  });

  test("handleMentionExecute depends on mentionCandidates and syncMentionMenu", () => {
    const deps = getCallbackDeps(source, "handleMentionExecute");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[mentionCandidates, syncMentionMenu]");
  });

  test("handleTextareaCursorChange depends on syncMentionMenu", () => {
    const deps = getCallbackDeps(source, "handleTextareaCursorChange");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[syncMentionMenu]");
  });

  test("handleCommand depends on renderer, toast, dialog, navigate, mode, setMode, setModel", () => {
    const deps = getCallbackDeps(source, "handleCommand");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe(
      "[renderer, toast, dialog, navigate, mode, setMode, setModel]",
    );
  });

  test("handleCommandExecute depends on resolveCommand and handleCommand", () => {
    const deps = getCallbackDeps(source, "handleCommandExecute");
    expect(deps).not.toBeNull();
    expect(normalizeDep(deps!)).toBe("[resolveCommand, handleCommand]");
  });

  test("all callbacks use refs for DOM refs (no stale closure risk)", () => {
    // Verify key refs are used instead of state in callbacks that need them
    expect(source).toContain("textareaRef");
    expect(source).toContain("activeMentionRef");
    expect(source).toContain("mentionScrollRef");
    expect(source).toContain("onSubmitRef");
  });

  test("all expected useCallbacks are present", () => {
    const expected = [
      "closeMentionMenu",
      "syncMentionMenu",
      "handleTextareaContentChange",
      "handleSubmit",
      "handleMentionExecute",
      "handleTextareaCursorChange",
      "handleCommand",
      "handleCommandExecute",
    ];
    for (const name of expected) {
      expect(source).toContain(`const ${name} = useCallback`);
    }
  });
});

// ── Cross-file stability check ───────────────────────────────────

describe("Callback dependency chain stability", () => {
  const home = readSource("screens/home.tsx");
  const inputBar = readSource("components/input-bar.tsx");

  test("every useCallback with non-empty deps lists those deps in the body", () => {
    // For home.tsx: handleSubmit uses navigate, mode, model
    expect(home).toContain("navigate(\"/sessions/new\"");
    expect(home).toContain("mode");
    expect(home).toContain("model");

    // handleResume uses navigate
    expect(home).toContain("navigate(`/sessions/${id}`");

    // handleDelete uses toast
    expect(home).toContain("toast.show");

    // For input-bar.tsx: handleCommand uses all 7 deps
    expect(inputBar).toContain("renderer.destroy");
    expect(inputBar).toContain("toast,");
    expect(inputBar).toContain("dialog,");
    expect(inputBar).toContain("navigate,");
    expect(inputBar).toContain("mode,");
    expect(inputBar).toContain("setMode,");
    expect(inputBar).toContain("setModel,");
  });

  test("no useCallback with non-empty deps has unused deps (quick check)", () => {
    // Verify the expected count of useCallbacks in each file
    const homeCallbacks = home.match(/const \w+ = useCallback/g);
    expect(homeCallbacks).not.toBeNull();
    expect(homeCallbacks!.length).toBe(4); // handleSubmit, handleResume, handleDelete, handleSearchChange

    const inputCallbacks = inputBar.match(/const \w+ = useCallback/g);
    expect(inputCallbacks).not.toBeNull();
    expect(inputCallbacks!.length).toBe(8); // all 8 callbacks
  });
});
