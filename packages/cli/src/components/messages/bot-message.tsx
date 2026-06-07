import prettyMs from "pretty-ms";
import { EmptyBorder } from "../border";
import { useTheme } from "../../providers/theme";
import type { Message } from "../../hooks/use-chat";
import { Mode, type ModeType } from "@ryo/shared";
import { TextAttributes } from "@opentui/core";

type ClientMessagePart = Message["parts"][number];
type ToolPart = Extract<ClientMessagePart, { type: `tool-${string}` | "dynamic-tool" }>;

type Props = {
  parts: ClientMessagePart[];
  model: string;
  mode: ModeType;
  durationMs?: number;
};

function formatToolName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
};

function isToolPart(part: ClientMessagePart): part is ToolPart {
  return part.type === "dynamic-tool" || part.type.startsWith("tool-");
};

function formatToolArgs(tc: ToolPart): string {
  if (!("input" in tc) || tc.input == null) return "";
  if (typeof tc.input !== "object") return String(tc.input);
  return Object.values(tc.input).map(String).join(" ");
}

type PartGroup = {
  type: ClientMessagePart["type"];
  parts: ClientMessagePart[];
  key: string;
};

function groupConsecutiveParts(parts: ClientMessagePart[]): PartGroup[] {
  const groups: PartGroup[] = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const lastGroup = groups[groups.length - 1];

     if (lastGroup && lastGroup.type === part.type) {
      lastGroup.parts.push(part);
     } else {
      const key =
        isToolPart(part) ? `group-tc-${part.toolCallId}` : `group-${part.type}-${i}`;
      groups.push({ type: part.type, parts: [part], key });
     }
  }

  return groups;
};

export function BotMessage({
  parts,
  model,
  mode,
  durationMs,
}: Props) {
  const { colors } = useTheme();
  return (
    <box width="100%" paddingY={0.5}>
      <box>
        <box width="100%" flexDirection="column" gap={0}>
          {groupConsecutiveParts(parts).map((group, i) => (
            <box key={group.key} width="100%" paddingTop={i === 0 ? 0 : 0.5}>
              {group.parts.map((part, j) => {
                if (part.type === "reasoning") {
                  return (
                    <box
                      key={`reasoning-${j}`}
                      border={["left"]}
                      borderColor={colors.thinkingBorder}
                      customBorderChars={{
                        ...EmptyBorder,
                        vertical: "|",
                      }}
                      width="100%"
                      paddingX={2}
                      paddingY={0.5}
                    >
                      <box flexDirection="row" gap={1}>
                        <text fg={colors.thinking} attributes={TextAttributes.BOLD} selectable={false}>
                          ~
                        </text>
                        <text attributes={TextAttributes.DIM} selectable={false}>
                          {part.text}
                        </text>
                      </box>
                    </box>
                  );
                }

                if (isToolPart(part)) {
                  const toolName =
                    part.type === "dynamic-tool" ? part.toolName : part.type.slice("tool-".length);

                  const isRunning = part.state !== "output-available" && part.state !== "output-error";
                  const isError = part.state === "output-error";

                  return (
                    <box
                      key={part.toolCallId}
                      border={["left"]}
                      borderColor={isError ? colors.error : colors.thinkingBorder}
                      customBorderChars={{
                        ...EmptyBorder,
                        vertical: "|",
                      }}
                      width="100%"
                      paddingX={2}
                      paddingY={0.5}
                    >
                      <box flexDirection="row" gap={1}>
                        <text
                          fg={isError ? colors.error : colors.info}
                          attributes={TextAttributes.BOLD}
                          selectable={false}
                        >
                          [{isRunning ? "RUN" : isError ? "ERR" : "OK"}]
                        </text>
                        <text
                          fg={isError ? colors.error : colors.info}
                          attributes={TextAttributes.BOLD}
                          selectable={false}
                        >
                          {formatToolName(toolName)}
                        </text>
                        <text attributes={TextAttributes.DIM} selectable={false}>
                          {formatToolArgs(part)}
                          {isRunning ? " ..." : ""}
                          {isError ? ` ${part.errorText}` : ""}
                        </text>
                      </box>
                    </box>
                  );
                }

                if (part.type === "text") {
                  return (
                    <box key={`text-${j}`} paddingX={2} width="100%">
                      <text wrapMode="word" selectable={false}>{part.text}</text>
                    </box>
                  );
                }

                return null;
              })}
            </box>
          ))}

          {/* AI metadata footer */}
          <box paddingX={2} paddingTop={1} width="100%">
            <box flexDirection="row" gap={1} alignItems="center">
              <text
                fg={mode === Mode.PLAN ? colors.planMode : colors.primary}
                attributes={TextAttributes.BOLD}
                selectable={false}
              >
                ai
              </text>
              <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                [{mode === Mode.PLAN ? "PLAN" : "BUILD"}]
              </text>
              <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                |
              </text>
              <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                {model}
              </text>
              {durationMs != null && (
                <>
                  <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                    |
                  </text>
                  <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                    {prettyMs(durationMs)}
                  </text>
                </>
              )}
            </box>
          </box>
        </box>
      </box>
    </box>
  );
};
