import { useTheme } from "../../providers/theme";
import { TextAttributes } from "@opentui/core";

const SHORTCUT_SECTIONS = [
  {
    heading: "general",
    shortcuts: [
      { keys: "tab", description: "Toggle BUILD/PLAN mode" },
      { keys: "/", description: "Open command menu" },
      { keys: "@", description: "Mention files" },
      { keys: "enter", description: "Submit message" },
      { keys: "shift+enter", description: "New line" },
      { keys: "esc", description: "Close / cancel" },
    ],
  },
  {
    heading: "session",
    shortcuts: [
      { keys: "esc", description: "Interrupt AI response" },
      { keys: "y", description: "Approve pending action" },
      { keys: "n", description: "Deny pending action" },
    ],
  },
  {
    heading: "commands",
    shortcuts: [
      { keys: "/new", description: "New conversation" },
      { keys: "/theme", description: "Change theme" },
      { keys: "/shortcuts", description: "This cheat sheet" },
      { keys: "/sessions", description: "Browse past sessions" },
      { keys: "/models", description: "Select AI model" },
      { keys: "/agents", description: "Switch agent" },
      { keys: "/providers", description: "Configure providers" },
      { keys: "/remember", description: "Index project into memory" },
      { keys: "/exit", description: "Quit application" },
    ],
  },
];

const MAX_KEY_WIDTH = 16;

export const ShortcutsDialogContent = () => {
  const { colors } = useTheme();

  return (
    <box flexDirection="column" gap={0.5}>
      {SHORTCUT_SECTIONS.map((section) => (
        <box key={section.heading} flexDirection="column" gap={0} paddingY={0.3}>
          {/* Section heading */}
          <text
            fg={colors.dimSeparator}
            attributes={TextAttributes.DIM}
            selectable={false}
          >
            {section.heading}
          </text>

          {/* Shortcut rows */}
          {section.shortcuts.map((shortcut) => (
            <box
              key={shortcut.keys}
              flexDirection="row"
              gap={1}
              paddingX={1}
              paddingY={0.2}
              alignItems="center"
            >
              <box width={MAX_KEY_WIDTH} flexShrink={0}>
                <text
                  fg={colors.primary}
                  attributes={TextAttributes.BOLD}
                  selectable={false}
                >
                  {shortcut.keys}
                </text>
              </box>
              <text attributes={TextAttributes.DIM} selectable={false}>
                {shortcut.description}
              </text>
            </box>
          ))}
        </box>
      ))}

      {/* Footer hint */}
      <box paddingTop={0.5}>
        <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
          esc to close
        </text>
      </box>
    </box>
  );
};
