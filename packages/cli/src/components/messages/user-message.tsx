import { Mode, type ModeType } from "@ryo/shared";
import { EmptyBorder } from "../border";
import { useTheme } from "../../providers/theme";
import { TextAttributes } from "@opentui/core";

type Props = {
  message: string;
  mode: ModeType;
};

export function UserMessage({ message, mode }: Props) {
  const { colors } = useTheme();

  return (
    <box width="100%" paddingY={0.5}>
      <box
        border={["left"]}
        borderColor={mode === Mode.PLAN ? colors.planMode : colors.primary}
        width="100%"
        customBorderChars={{
          ...EmptyBorder,
          vertical: "|",
        }}
      >
        <box
          paddingX={2}
          paddingY={0.5}
          width="100%"
        >
          <box flexDirection="column" gap={0.5}>
            <box flexDirection="row" gap={1} alignItems="center">
              <text
                fg={mode === Mode.PLAN ? colors.planMode : colors.primary}
                attributes={TextAttributes.BOLD}
                selectable={false}
              >
                you
              </text>
              <text
                fg={colors.dimSeparator}
                attributes={TextAttributes.DIM}
                selectable={false}
              >
                [{mode === Mode.PLAN ? "PLAN" : "BUILD"}]
              </text>
            </box>
            <text wrapMode="word" selectable={false}>{message}</text>
          </box>
        </box>
      </box>
    </box>
  );
};
