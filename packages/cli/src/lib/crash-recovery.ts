/**
 * Global Crash Recovery
 *
 * Registers handlers for unhandled promise rejections and uncaught exceptions
 * so the application can show a recovery message instead of silently dying.
 *
 * In a CLI terminal app, process-level handlers are the last line of defense
 * before the user gets dumped back to their shell with no context.
 */

// ── Types ──────────────────────────────────────────────────────────────────

export type CrashInfo = {
  type: "unhandledRejection" | "uncaughtException";
  message: string;
  stack?: string;
  timestamp: number;
};

type CrashListener = (crash: CrashInfo) => void;

// ── State ──────────────────────────────────────────────────────────────────

let crashListeners: CrashListener[] = [];
let lastCrash: CrashInfo | null = null;
let hasRegistered = false;

// ── Public API ─────────────────────────────────────────────────────────────

/**
 * Register global crash handlers (unhandledRejection + uncaughtException).
 * Safe to call multiple times — only registers once.
 *
 * @returns A cleanup function to remove the handlers.
 */
export function registerCrashHandlers(): () => void {
  if (hasRegistered) return () => {};

  const rejectionHandler = (reason: unknown, _promise: Promise<unknown>): void => {
    const crash: CrashInfo = {
      type: "unhandledRejection",
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
      timestamp: Date.now(),
    };
    lastCrash = crash;
    notifyListeners(crash);
  };

  const exceptionHandler = (error: Error): void => {
    const crash: CrashInfo = {
      type: "uncaughtException",
      message: error.message,
      stack: error.stack,
      timestamp: Date.now(),
    };
    lastCrash = crash;
    notifyListeners(crash);
  };

  process.on("unhandledRejection", rejectionHandler);
  process.on("uncaughtException", exceptionHandler);

  // Also handle SIGTERM and SIGINT gracefully
  const sigtermHandler = (): void => {
    console.error("\nRYO Terminal: Received SIGTERM, shutting down gracefully.");
    process.exit(0);
  };
  const sigintHandler = (): void => {
    // SIGINT is already handled by OpenTUI's exitOnCtrlC, but we add a fallback
    console.error("\nRYO Terminal: Interrupted. Exiting.");
    process.exit(0);
  };

  process.on("SIGTERM", sigtermHandler);
  process.on("SIGINT", sigintHandler);

  hasRegistered = true;

  return () => {
    process.off("unhandledRejection", rejectionHandler);
    process.off("uncaughtException", exceptionHandler);
    process.off("SIGTERM", sigtermHandler);
    process.off("SIGINT", sigintHandler);
    hasRegistered = false;
  };
}

/**
 * Subscribe to crash events. The listener is called immediately
 * if there's a recent crash (within 5 seconds).
 */
export function onCrash(listener: CrashListener): () => void {
  crashListeners.push(listener);

  // If there's a recent crash, notify immediately
  if (lastCrash && Date.now() - lastCrash.timestamp < 5000) {
    try {
      listener(lastCrash);
    } catch {
      // Ignore errors in crash listeners
    }
  }

  return () => {
    crashListeners = crashListeners.filter((l) => l !== listener);
  };
}

/**
 * Get the most recent crash info, if any.
 */
export function getLastCrash(): CrashInfo | null {
  return lastCrash;
}

/**
 * Clear the crash history.
 */
export function clearCrashHistory(): void {
  lastCrash = null;
}

// ── Internal ───────────────────────────────────────────────────────────────

function notifyListeners(crash: CrashInfo): void {
  // Log to stderr so the crash is visible even if the renderer is dead
  console.error("\n═══════════════════════════════════════");
  console.error(`RYO Terminal ${crash.type}`);
  console.error(`  ${crash.message}`);
  if (crash.stack) {
    console.error(`  ${crash.stack.split("\n").slice(0, 3).join("\n  ")}`);
  }
  console.error("═══════════════════════════════════════\n");

  for (const listener of crashListeners) {
    try {
      listener(crash);
    } catch {
      // Don't let crash in a crash listener cause a loop
    }
  }
}
