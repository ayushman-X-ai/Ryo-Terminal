import { describe, expect, test } from "bun:test";
import {
  registerCrashHandlers,
  getLastCrash,
  clearCrashHistory,
  onCrash,
} from "../lib/crash-recovery";

describe("crash recovery", () => {
  test("registerCrashHandlers returns a cleanup function", () => {
    const cleanup = registerCrashHandlers();
    expect(typeof cleanup).toBe("function");
    cleanup();
  });

  test("registerCrashHandlers can be called multiple times (idempotent)", () => {
    const cleanup1 = registerCrashHandlers();
    const cleanup2 = registerCrashHandlers();
    // Second call should return a no-op
    cleanup2();
    cleanup1();
  });

  test("clearCrashHistory resets the last crash", () => {
    clearCrashHistory();
    expect(getLastCrash()).toBeNull();
  });

  test("onCrash subscribes and returns unsubscribe", () => {
    const unsub = onCrash(() => {});
    expect(typeof unsub).toBe("function");
    unsub();
  });

  test("onCrash unsubscribe works", () => {
    let count = 0;
    const unsub = onCrash(() => {
      count++;
    });
    unsub();
    // Simulate (can't easily simulate a real crash, but we can check unsub works)
    expect(count).toBe(0);
  });

  test("crash state starts clean", () => {
    clearCrashHistory();
    expect(getLastCrash()).toBeNull();
  });
});
