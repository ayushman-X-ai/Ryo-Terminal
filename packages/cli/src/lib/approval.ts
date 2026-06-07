import { DANGEROUS_TOOLS } from "@ryo/shared";

type PendingApproval = {
  toolName: string;
  input: unknown;
  description: string;
  resolve: (approved: boolean) => void;
};

let pending: PendingApproval | null = null;
let listeners: Array<() => void> = [];

/**
 * Check whether a tool requires user approval.
 */
export function requiresApproval(toolName: string): boolean {
  return DANGEROUS_TOOLS.has(toolName);
}

/**
 * Request user approval for a dangerous tool execution.
 * Returns a promise that resolves with `true` if the user approved,
 * or `false` if they denied.
 * The UI should subscribe to `onPendingChange` to display the prompt.
 */
export function requestApproval(
  toolName: string,
  input: unknown,
  description?: string,
): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    pending = {
      toolName,
      input,
      description: description || `Execute ${toolName}?`,
      resolve,
    };
    notifyListeners();
  });
}

/**
 * Get the currently pending approval request, or null.
 */
export function getPendingApproval(): PendingApproval | null {
  return pending;
}

/**
 * Approve the pending operation.
 */
export function approvePending(): void {
  if (!pending) return;
  pending.resolve(true);
  pending = null;
  notifyListeners();
}

/**
 * Deny the pending operation.
 */
export function denyPending(): void {
  if (!pending) return;
  pending.resolve(false);
  pending = null;
  notifyListeners();
}

/**
 * Subscribe to changes in pending approval state.
 * Returns an unsubscribe function.
 */
export function onPendingChange(listener: () => void): () => void {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter((l) => l !== listener);
  };
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}
