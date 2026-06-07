import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { TextAttributes } from "@opentui/core";
import type { InputRenderable } from "@opentui/core";
import { Header } from "../components/header";
import { InputBar } from "../components/input-bar";
import { usePromptConfig } from "../providers/prompt-config";
import { useTheme } from "../providers/theme";
import { Mode } from "@ryo/shared";
import { listSessions, deleteSession } from "@ryo/sessions";
import type { SessionInfo } from "@ryo/sessions";
import { useToast } from "../providers/toast";

const TIPS = [
  "explore my codebase",
  "fix a bug",
  "explain a function",
  "write some tests",
];

function getRelativeTime(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

export function Home() {
  const navigate = useNavigate();
  const { mode, model } = usePromptConfig();
  const { colors } = useTheme();
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const confirmDeleteIdRef = useRef<string | null>(null);
  const deleteTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<InputRenderable>(null);
  const toast = useToast();

  useEffect(() => {
    setSessions(listSessions());
  }, []);

  const handleSubmit = useCallback(
    (text: string) => {
      navigate("/sessions/new", { state: { message: text, mode, model } });
    },
    [navigate, mode, model],
  );

  const handleResume = useCallback(
    (id: string) => {
      navigate(`/sessions/${id}`);
    },
    [navigate],
  );

  // Clean up delete timeout on unmount
  useEffect(() => {
    return () => {
      if (deleteTimeoutRef.current) {
        clearTimeout(deleteTimeoutRef.current);
      }
    };
  }, []);

  const handleDelete = useCallback((id: string) => {
    if (confirmDeleteIdRef.current === id) {
      try {
        deleteSession(id);
        setSessions((prev) => prev.filter((s) => s.id !== id));
        confirmDeleteIdRef.current = null;
        setConfirmDeleteId(null);
      } catch {
        toast.show({ message: "Failed to delete session", durationMs: 3000 });
      }
    } else {
      confirmDeleteIdRef.current = id;
      setConfirmDeleteId(id);
      deleteTimeoutRef.current = setTimeout(() => {
        if (confirmDeleteIdRef.current === id) {
          confirmDeleteIdRef.current = null;
          setConfirmDeleteId(null);
        }
      }, 3000);
    }
  }, [toast]);

  const handleSearchChange = useCallback(() => {
    setSearchQuery(searchInputRef.current?.value ?? "");
  }, []);

  const filteredSessions = searchQuery
    ? sessions.filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : sessions;

  const accent = mode === Mode.PLAN ? colors.planMode : colors.primary;

  return (
    <box
      alignItems="center"
      justifyContent="center"
      flexGrow={1}
      gap={0}
      width="100%"
      height="100%"
    >
      <box
        width="100%"
        maxWidth={76}
        paddingX={2}
        flexDirection="column"
        gap={1}
      >
        <Header />

        {/* Quick-start tips */}
        <box flexDirection="column" gap={0} paddingX={1} paddingY={0.5}>
          {TIPS.map((tip) => (
            <box
              key={tip}
              flexDirection="row"
              gap={1}
              paddingX={1}
              paddingY={0.3}
              onMouseDown={() => handleSubmit(tip)}
            >
              <text
                fg={accent}
                attributes={TextAttributes.BOLD}
                selectable={false}
              >
                >
              </text>
              <text fg={accent} selectable={false}>
                {tip}
              </text>
            </box>
          ))}
        </box>

        {/* Sessions management */}
        {sessions.length > 0 && (
          <box flexDirection="column" gap={0} paddingX={1} paddingY={0.5}>
            <box
              paddingX={1}
              paddingBottom={0.3}
              flexDirection="row"
              alignItems="center"
              justifyContent="space-between"
            >
              <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                -- sessions ({sessions.length}) --
              </text>
            </box>

            {/* Search input */}
            <box paddingX={1} paddingBottom={0.3}>
              <input
                ref={searchInputRef}
                placeholder="filter sessions..."
                onContentChange={handleSearchChange}
              />
            </box>

            {/* Session list */}
            <box flexDirection="column" gap={0}>
              {filteredSessions.length === 0 ? (
                <box paddingX={1} paddingY={0.3}>
                  <text fg={colors.dimSeparator} attributes={TextAttributes.DIM} selectable={false}>
                    no matching sessions
                  </text>
                </box>
              ) : (
                filteredSessions.map((session) => {
                  const isConfirming = confirmDeleteId === session.id;
                  return (
                    <box
                      key={session.id}
                      flexDirection="row"
                      gap={1}
                      paddingX={1}
                      paddingY={0.3}
                      alignItems="center"
                    >
                      {/* Session title — click to resume */}
                      <box
                        flexGrow={1}
                        flexShrink={1}
                        overflow="hidden"
                        onMouseDown={() => handleResume(session.id)}
                      >
                        <text selectable={false}>
                          {session.title || "Untitled"}
                        </text>
                      </box>

                      {/* Relative time */}
                      <text
                        fg={colors.dimSeparator}
                        attributes={TextAttributes.DIM}
                        selectable={false}
                      >
                        {getRelativeTime(session.createdAt)}
                      </text>

                      {/* Delete button */}
                      <text
                        selectable={false}
                        fg={isConfirming ? colors.error : colors.dimSeparator}
                        attributes={isConfirming ? TextAttributes.BOLD : TextAttributes.DIM}
                        onMouseDown={() => handleDelete(session.id)}
                      >
                        {isConfirming ? "[x]" : " [x]"}
                      </text>
                    </box>
                  );
                })
              )}
            </box>
          </box>
        )}

        <InputBar onSubmit={handleSubmit} />

        <box flexDirection="row" justifyContent="center" gap={0}>
          <box flexDirection="row" gap={2}>
            <box flexDirection="row" gap={1} alignItems="center">
              <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>tab</text>
              <text fg={colors.dimSeparator}>{mode === Mode.PLAN ? "plan" : "build"}</text>
            </box>
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>/</text>
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>commands</text>
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>@</text>
            <text fg={colors.dimSeparator} attributes={TextAttributes.DIM}>files</text>
          </box>
        </box>
      </box>
    </box>
  );
};
