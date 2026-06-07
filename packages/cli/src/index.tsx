/**
 * RYO Terminal — entry point
 *
 * Handles CLI commands (update, --version) before rendering the TUI.
 * When no command is passed, launches the interactive terminal UI.
 */

// ── CLI commands (no TUI needed) ──────────────────────────────
const command = process.argv[2];

if (command === "update") {
  const { default: runUpdate } = await import("./update");
  await runUpdate();
  process.exit(0);
}

if (command === "--version" || command === "-v") {
  const { printVersion } = await import("./update");
  printVersion();
  process.exit(0);
}

// ── Full TUI mode ─────────────────────────────────────────────
import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { RootLayout } from "./layouts/root-layout";
import { Home } from "./screens/home";
import { NewSession } from "./screens/new-session";
import { Session } from "./screens/session";
import { registerCrashHandlers } from "./lib/crash-recovery";
import { setRendererDestroy } from "./components/error-boundary";

const router = createMemoryRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: "sessions/new", element: <NewSession /> },
      { path: "sessions/:id", element: <Session /> },
    ]
  }
]);

function App() {
  return <RouterProvider router={router} />;
}

const renderer = await createCliRenderer({
  targetFps: 60,
  exitOnCtrlC: false,
});

// Register global crash handlers
registerCrashHandlers();

// Provide the renderer destroy function to the error boundary
setRendererDestroy(() => renderer.destroy());

createRoot(renderer).render(<App />);
