import { useEffect, useState } from "react";
import { TextAttributes } from "@opentui/core";
import { useTheme } from "../providers/theme";
import { usePromptConfig } from "../providers/prompt-config";
import { Mode } from "@ryo/shared";

const DOT_FRAMES = [".   ", "..  ", "... ", "....", " ...", "  ..", "   .", "    "];

export function TypingIndicator() {
  const { colors } = useTheme();
  const { mode } = usePromptConfig();
  const [dotFrame, setDotFrame] = useState(0);

  useEffect(() => {
    const dotInterval = setInterval(() => {
      setDotFrame((prev) => (prev + 1) % DOT_FRAMES.length);
    }, 150);
    return () => clearInterval(dotInterval);
  }, []);

  const accentColor = mode === Mode.PLAN ? colors.planMode : colors.primary;

  return (
    <box flexDirection="row" gap={1} alignItems="center" paddingX={2} paddingY={0.5}>
      <text
        fg={accentColor}
        attributes={TextAttributes.BOLD}
        selectable={false}
      >
        ai
      </text>
      <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
        thinking{DOT_FRAMES[dotFrame]}
      </text>
    </box>
  );
};
