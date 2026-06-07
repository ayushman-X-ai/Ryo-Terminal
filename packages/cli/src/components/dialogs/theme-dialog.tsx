import { useCallback, useEffect, useRef } from "react";
import { useDialog } from "../../providers/dialog";
import { useTheme } from "../../providers/theme";
import { DialogSearchList } from "../dialog-search-list";
import { THEMES } from "../../theme";
import type { Theme } from "../../theme";

export const ThemeDialogContent = () => {
  const dialog = useDialog();
  const { setTheme, currentTheme } = useTheme();
  const originalThemeRef = useRef(currentTheme);
  const confirmedRef = useRef(false);

  // Revert to original theme if the user dismisses without confirming
  useEffect(() => {
    return () => {
      if (!confirmedRef.current) {
        setTheme(originalThemeRef.current);
      }
    };
  }, [setTheme]);

  const handleSelect = useCallback(
    (theme: Theme) => {
      confirmedRef.current = true;
      setTheme(theme);
      dialog.close();
    },
    [setTheme, dialog],
  );

  const handleHighlight = useCallback(
    (theme: Theme) => {
      setTheme(theme);
    },
    [setTheme],
  );

  return (
    <DialogSearchList
      items={THEMES}
      onSelect={handleSelect}
      onHighlight={handleHighlight}
      filterFn={(t, query) => t.name.toLowerCase().includes(query.toLowerCase())}
      renderItem={(theme, isSelected) => (
        <box flexDirection="row" gap={1} alignItems="center" width="100%">
          <text selectable={false} fg={isSelected ? "black" : "white"}>
            {theme.name === originalThemeRef.current.name ? "\u2022 " : "  "}
            {theme.name}
          </text>
          <box flexGrow={1} />
          <box flexDirection="row" gap={0}>
            <text backgroundColor={theme.colors.primary} selectable={false}>  </text>
            <text backgroundColor={theme.colors.planMode} selectable={false}>  </text>
            <text backgroundColor={theme.colors.surface} selectable={false}>  </text>
            <text backgroundColor={theme.colors.background} selectable={false}>  </text>
          </box>
        </box>
      )}
      getKey={(t) => t.name}
      placeholder="Search themes"
      emptyText="No matching themes"
    />
  );
};
