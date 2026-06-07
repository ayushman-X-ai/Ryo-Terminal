import { TextAttributes } from "@opentui/core";
import { EmptyBorder } from "../border";
import { useTheme } from "../../providers/theme";

type Props = {
  message: string;
};

export function ErrorMessage({ message }: Props) {
  const { colors } = useTheme();

  return (
    <box width="100%" paddingY={0.5}>
      <box
        border={["left"]}
        borderColor={colors.error}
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
              <text fg={colors.error} attributes={TextAttributes.BOLD} selectable={false}>
                error
              </text>
            </box>
            <text fg={colors.error} attributes={TextAttributes.DIM} selectable={false}>
              {message}
            </text>
          </box>
        </box>
      </box>
    </box>
  );
};
