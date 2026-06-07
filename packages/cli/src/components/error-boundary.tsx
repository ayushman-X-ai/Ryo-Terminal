/**
 * React Error Boundary
 *
 * Catches rendering errors in the component tree and shows a fallback UI
 * instead of crashing the entire terminal application.
 *
 * Must be placed INSIDE the KeyboardLayerProvider so useKeyboard works.
 * The user can press R to restart the current view or Esc to cleanly exit.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import { TextAttributes } from "@opentui/core";
import { useKeyboard } from "@opentui/react";

// ── Module-level renderer ref for clean shutdown ───────────────────────────

let _rendererDestroy: (() => void) | null = null;

/**
 * Set the renderer destroy function so the error boundary can cleanly
 * exit the application when the user presses Escape.
 */
export function setRendererDestroy(fn: () => void): void {
  _rendererDestroy = fn;
}

// ── Props ──────────────────────────────────────────────────────────────────

type ErrorBoundaryProps = {
  children: ReactNode;
  /** Callback to restart the app (navigate to home, clear state) */
  onRestart?: () => void;
};

type ErrorBoundaryState = {
  hasError: boolean;
  error: Error | null;
};

// ── Error Boundary Class Component ─────────────────────────────────────────

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error("[ErrorBoundary] Caught rendering error:", error);
    console.error("[ErrorBoundary] Component stack:", errorInfo.componentStack);
  }

  handleRestart = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onRestart?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error}
          onRestart={this.handleRestart}
        />
      );
    }

    return this.props.children;
  }
}

// ── Fallback UI ────────────────────────────────────────────────────────────

type FallbackProps = {
  error: Error | null;
  onRestart: () => void;
};

function ErrorFallback({ error, onRestart }: FallbackProps) {
  useKeyboard((key) => {
    if (key.name === "r" || key.name === "R") {
      onRestart();
    } else if (key.name === "escape") {
      // Cleanly destroy the renderer (restores terminal state)
      _rendererDestroy?.();
      process.exit(0);
    }
  });

  return (
    <box
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      width="100%"
      height="100%"
      gap={1}
      paddingX={4}
    >
      <text fg="#FF5555" attributes={TextAttributes.BOLD}>
        ✕ Application Error
      </text>

      <box
        width="100%"
        maxWidth={80}
        paddingX={2}
        paddingY={1}
        border={["all"]}
        borderColor="#FF5555"
      >
        <text wrapMode="word" width="100%">
          {error?.message ?? "An unexpected error occurred."}
        </text>
      </box>

      {error?.stack && (
        <box width="100%" maxWidth={80} paddingX={1}>
          <text attributes={TextAttributes.DIM} wrapMode="word" width="100%">
            {error.stack.split("\n").slice(0, 6).join("\n")}
            {error.stack.split("\n").length > 6 ? "\n..." : ""}
          </text>
        </box>
      )}

      <box flexDirection="column" alignItems="center" gap={0.5} paddingTop={1}>
        <text attributes={TextAttributes.DIM}>
          Press <text fg="#56D6C2">R</text> to restart ·{" "}
          <text fg="#FF5555">Esc</text> to exit
        </text>
      </box>
    </box>
  );
}
