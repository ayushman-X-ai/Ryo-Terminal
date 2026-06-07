import { TextAttributes } from "@opentui/core";
import { useTheme } from "../providers/theme";
import { usePromptConfig } from "../providers/prompt-config";
import { Mode } from "@ryo/shared";

export function StatusBar() {
  const { mode, model } = usePromptConfig();
  const { colors } = useTheme();

  return (
    <box flexDirection="row" gap={1}>
      <text
        fg={mode === Mode.PLAN ? colors.planMode : colors.primary}
        attributes={TextAttributes.BOLD}
        selectable={false}
      >
        [{mode === Mode.PLAN ? "PLAN" : "BUILD"}]
      </text>
      <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
        {model}
      </text>
    </box>
  );
};
