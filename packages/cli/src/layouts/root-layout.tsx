import { useState } from "react";
import { Outlet, useNavigate } from "react-router";
import { ToastProvider } from "../providers/toast";
import { DialogProvider } from "../providers/dialog";
import { KeyboardLayerProvider } from "../providers/keyboard-layer";
import { ThemeProvider } from "../providers/theme";
import { ThemedRoot } from "./themed-root";
import { PromptConfigProvider } from "../providers/prompt-config";
import { ErrorBoundary } from "../components/error-boundary";
import { SplashScreen } from "../components/splash-screen";
import { clearCrashHistory } from "../lib/crash-recovery";

export function RootLayout() {
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState(true);

  return (
    <ThemeProvider>
      <ToastProvider>
        <KeyboardLayerProvider>
          <DialogProvider>
            <PromptConfigProvider>
              <ThemedRoot>
                {showSplash ? (
                  <SplashScreen onFinish={() => setShowSplash(false)} />
                ) : (
                  <ErrorBoundary
                    onRestart={() => {
                      clearCrashHistory();
                      navigate("/", { replace: true });
                    }}
                  >
                    <Outlet />
                  </ErrorBoundary>
                )}
              </ThemedRoot>
            </PromptConfigProvider>
          </DialogProvider>
        </KeyboardLayerProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};
