import { describe, expect, test } from "bun:test";
import { getShellCommand, isBinaryAvailable } from "../lib/shell";

describe("getShellCommand", () => {
  test("returns an array with shell and args", () => {
    const [shell, args] = getShellCommand();
    expect(typeof shell).toBe("string");
    expect(Array.isArray(args)).toBe(true);
    expect(args.length).toBeGreaterThan(0);
  });

  test("returns bash -c on non-Windows", () => {
    // Mock: bun test runs on the current platform
    const [shell, args] = getShellCommand();
    if (process.platform === "win32") {
      expect(shell).toBe("cmd.exe");
      expect(args).toEqual(["/c"]);
    } else {
      expect(shell).toBe("bash");
      expect(args).toEqual(["-c"]);
    }
  });
});

describe("isBinaryAvailable", () => {
  test("returns true for known binaries", () => {
    // node should always be available in bun
    const result = isBinaryAvailable("node");
    expect(result).toBe(true);
  });

  test("returns false for non-existent binaries", () => {
    const result = isBinaryAvailable("this-command-does-not-exist-12345");
    expect(result).toBe(false);
  });
});
