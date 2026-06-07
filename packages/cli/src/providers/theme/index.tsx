import { createContext, useContext, useState, useCallback, useMemo } from "react";
import type { ReactNode } from "react";
import type { ThemeColors, Theme } from "../../theme";
import { DEFAULT_THEME, THEMES } from "../../theme";
import { configManager } from "@ryo/config";

type ThemeContextValue = {
  colors: ThemeColors;
  currentTheme: Theme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return value;
}

type ThemeProviderProps = {
  children: ReactNode;
};

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [currentTheme, setCurrentTheme] = useState<Theme>(() => {
    const savedName = configManager.getTheme();
    const found = THEMES.find((t) => t.name === savedName);
    return found ?? DEFAULT_THEME;
  });

  const setTheme = useCallback((theme: Theme) => {
    setCurrentTheme(theme);
    configManager.setTheme(theme.name);
  }, []);

  const value = useMemo(
    () => ({ colors: currentTheme.colors, currentTheme, setTheme }),
    [currentTheme, setTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};
