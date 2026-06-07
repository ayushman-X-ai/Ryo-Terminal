import { describe, expect, test, beforeEach } from "bun:test";
import {
  requiresApproval,
  requestApproval,
  getPendingApproval,
  approvePending,
  denyPending,
  onPendingChange,
} from "../lib/approval";

describe("approval workflow", () => {
  beforeEach(() => {
    // Reset state between tests
    denyPending();
  });
  test("requiresApproval returns true for dangerous tools", () => {
    expect(requiresApproval("bash")).toBe(true);
    expect(requiresApproval("gitCommit")).toBe(true);
  });

  test("requiresApproval returns false for safe tools", () => {
    expect(requiresApproval("readFile")).toBe(false);
    expect(requiresApproval("writeFile")).toBe(false);
    expect(requiresApproval("memorySearch")).toBe(false);
    expect(requiresApproval("grep")).toBe(false);
  });

  test("requestApproval creates a pending approval", async () => {
    const promise = requestApproval("bash", { command: "ls" });
    const pending = getPendingApproval();
    expect(pending).not.toBeNull();
    expect(pending!.toolName).toBe("bash");
    pending!.resolve(true);
    const result = await promise;
    expect(result).toBe(true);
  });

  test("approvePending resolves with true", async () => {
    const promise = requestApproval("bash", { command: "ls" });
    approvePending();
    const result = await promise;
    expect(result).toBe(true);
    expect(getPendingApproval()).toBeNull();
  });

  test("denyPending resolves with false", async () => {
    const promise = requestApproval("bash", { command: "ls" });
    denyPending();
    const result = await promise;
    expect(result).toBe(false);
    expect(getPendingApproval()).toBeNull();
  });

  test("onPendingChange notifies on new approval", async () => {
    let notified = false;
    const unsub = onPendingChange(() => {
      notified = true;
    });

    requestApproval("bash", { command: "ls" });
    expect(notified).toBe(true);

    approvePending();
    unsub();
  });

  test("onPendingChange notifies on approval resolve", async () => {
    let notificationCount = 0;
    const unsub = onPendingChange(() => {
      notificationCount++;
    });

    requestApproval("bash", { command: "ls" });
    expect(notificationCount).toBe(1);

    approvePending();
    expect(notificationCount).toBe(2);

    unsub();
  });

  test("onPendingChange unsubscribes correctly", () => {
    let count = 0;
    const unsub = onPendingChange(() => {
      count++;
    });

    unsub();

    requestApproval("bash", { command: "ls" });
    approvePending();
    expect(count).toBe(0);
  });

  test("approvePending on null does nothing", () => {
    // Should not throw
    approvePending();
    expect(getPendingApproval()).toBeNull();
  });

  test("denyPending on null does nothing", () => {
    // Should not throw
    denyPending();
    expect(getPendingApproval()).toBeNull();
  });
});
