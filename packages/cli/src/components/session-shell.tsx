import { TextAttributes } from "@opentui/core";
import type { ReactNode } from "react";
import { InputBar } from "./input-bar";
import { Spinner } from "./spinner";
import { usePromptConfig } from "../providers/prompt-config";
import { useTheme } from "../providers/theme";
import { Mode } from "@ryo/shared";

type Props = {
  children?: ReactNode;
  onSubmit: (text: string) => void;
  inputDisabled?: boolean;
  loading?: boolean;
  interruptible?: boolean;
  approvalPrompt?: ReactNode;
  typingIndicator?: ReactNode;
};

export function SessionShell({
  children,
  onSubmit,
  inputDisabled = false,
  loading = false,
  interruptible = false,
  approvalPrompt,
  typingIndicator,
}: Props) {
  const { mode } = usePromptConfig();
  const { colors } = useTheme();

  return (
    <box
      flexDirection="column"
      flexGrow={1}
      width="100%"
      height="100%"
      paddingY={1}
    >
      {/* Session header */}
      <box
        flexDirection="row"
        justifyContent="space-between"
        paddingX={2}
        paddingBottom={0.5}
      >
        <box flexDirection="row" gap={1} alignItems="center">
          <text fg={mode === Mode.PLAN ? colors.planMode : colors.primary} attributes={TextAttributes.BOLD} selectable={false}>
            *
          </text>
          <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
            RYO
          </text>
          <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
            |
          </text>
          <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
            conversation
          </text>
        </box>
      </box>

      {/* Thin separator */}
      <text fg={colors.dimSeparator} selectable={false}>---</text>

      {/* Messages */}
      <scrollbox flexGrow={1} stickyScroll stickyStart="bottom">
        <box paddingX={2} paddingY={0.5}>{children}</box>
        {typingIndicator}
      </scrollbox>

      {approvalPrompt}

      {/* Input area */}
      <box flexDirection="column" flexShrink={0} paddingX={2} paddingTop={0.5}>
        <InputBar onSubmit={onSubmit} disabled={inputDisabled} />
        <box
          flexDirection="row"
          justifyContent="space-between"
          paddingLeft={1}
          paddingTop={0.5}
        >
          <box flexDirection="row" alignItems="center" gap={2}>
            {loading ? (
              <>
                <Spinner mode={mode} />
                {interruptible ? (
                  <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>esc to stop</text>
                ) : null}
              </>
            ) : null}
          </box>
          <box flexDirection="row" gap={1} alignItems="center">
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>tab</text>
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>
              {mode === Mode.PLAN ? "build" : "plan"}
            </text>
          </box>
        </box>
      </box>
    </box>
  );
};
