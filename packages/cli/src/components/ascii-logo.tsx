import { TextAttributes } from "@opentui/core";
import { useTheme } from "../providers/theme";

type AsciiLogoProps = {
  size?: "full" | "compact";
};

export function AsciiLogo({ size = "full" }: AsciiLogoProps) {
  const { colors } = useTheme();

  if (size === "compact") {
    return (
      <box flexDirection="row" gap={1} alignItems="center">
        <text fg={colors.primary} attributes={TextAttributes.BOLD} selectable={false}>
          *
        </text>
        <text fg={colors.primary} attributes={TextAttributes.BOLD} selectable={false}>
          RYO
        </text>
      </box>
    );
  }

  return (
    <box flexDirection="column" alignItems="center" gap={0}>
      <box flexDirection="row" gap={1} alignItems="center">
        <text fg={colors.primary} attributes={TextAttributes.BOLD} selectable={false}>
          *
        </text>
        <text fg={colors.primary} attributes={TextAttributes.BOLD} selectable={false}>
          RYO
        </text>
      </box>
      <text
        fg={colors.dimSeparator}
        attributes={TextAttributes.DIM}
        selectable={false}
      >
        Terminal — your AI coding assistant
      </text>
    </box>
  );
};
