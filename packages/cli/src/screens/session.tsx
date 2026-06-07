import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { TextAttributes } from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import { EmptyBorder } from "../components/border";
import { type ModeType, type SupportedChatModelId } from "@ryo/shared";
import { SessionShell } from "../components/session-shell";
import { 
  UserMessage, 
  BotMessage, 
  ErrorMessage
} from "../components/messages";
import { TypingIndicator } from "../components/typing-indicator";
import { AnimatedMessage } from "../components/animated-message";
import { useChat } from "../hooks/use-chat";
import { useApproval } from "../hooks/use-approval";
import { usePromptConfig } from "../providers/prompt-config";
import { useTheme } from "../providers/theme";
import type { Message } from "../hooks/use-chat";
import { useKeyboardLayer } from "../providers/keyboard-layer";
import { getSession } from "@ryo/sessions";

type SessionData = {
  id: string;
  title: string;
  createdAt: string;
  messages: Message[];
};

function loadSessionFromDb(sessionId: string): SessionData | null {
  try {
    const session = getSession(sessionId);
    if (!session) return null;
    return {
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      messages: JSON.parse(session.messages) as Message[],
    };
  } catch {
    return null;
  }
}

const sessionLocationSchema = z.object({
  session: z.custom<SessionData>((val) => val != null && typeof val === "object" && "id" in val),
  initialPrompt: z
    .object({
      message: z.string(),
      mode: z.custom<ModeType>(),
      model: z.custom<SupportedChatModelId>(),
    })
    .optional(),
});

function ChatMessage(
  { msg, index }: {
    msg: Message;
    index: number;
  }
) {
  if (msg.role === "user") {
    const text = msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text")
      .map((p) => p.text)
      .join("");

    return (
      <AnimatedMessage animate={index > 0} delay={0}>
        <UserMessage message={text} mode={msg.metadata?.mode ?? "BUILD"} />
      </AnimatedMessage>
    );
  }

  return (
    <AnimatedMessage animate={index > 0} delay={50}>
      <BotMessage
        parts={msg.parts}
        model={msg.metadata?.model ?? "unknown"}
        mode={msg.metadata?.mode ?? "BUILD"}
        durationMs={msg.metadata?.durationMs}
          />
    </AnimatedMessage>
  );
};

function SessionChat({ 
  session,
  initialPrompt,
}: { 
  session: SessionData,
  initialPrompt?: { message: string; mode: ModeType; model: SupportedChatModelId };
}) {
  const [initialMessages] = useState(() => session.messages as Message[]);
  const { mode, model } = usePromptConfig();
  const { isTopLayer } = useKeyboardLayer();
  const { messages, status, submit, abort, interrupt, error } = useChat(
    session.id,
    initialMessages
  );
  const { colors } = useTheme();
  const { pending: pendingApproval, approve, deny } = useApproval();
  const hasSubmittedInitialPromptRef = useRef(false);

  // Stop the pending reply when the user leaves this session.
  useEffect(() => {
    return () => {
      void abort();
    };
  }, [abort]);

  // Let the user cancel a reply even before the first streamed chunk arrives.
  useKeyboard((key) => {
    if (key.name === "escape" && isTopLayer("base") && status === "streaming") {
      key.preventDefault();
      interrupt();
    }
  });

  // Keyboard shortcuts for approval: Y to approve, N to deny
  useKeyboard((key) => {
    if (!pendingApproval) return;
    if (key.name === "y" || key.name === "Y") {
      approve();
    } else if (key.name === "n" || key.name === "N") {
      deny();
    }
  });

  useEffect(() => {
    if (!initialPrompt || hasSubmittedInitialPromptRef.current) return;
    hasSubmittedInitialPromptRef.current = true;
    void submit({
      userText: initialPrompt.message,
      mode: initialPrompt.mode,
      model: initialPrompt.model,
    });
  }, [initialPrompt, submit]);

  return (
    <SessionShell
      onSubmit={(text) => submit({ userText: text, mode, model })}
      loading={status === "submitted" || status === "streaming"}
      interruptible={status === "submitted" || status === "streaming"}
      approvalPrompt={pendingApproval ? (
        <box
          flexShrink={0}
          paddingLeft={3}
          paddingY={0}
          width="100%"
          border={["left"]}
          borderColor={colors.planMode}
          customBorderChars={{ ...EmptyBorder, vertical: "┃", bottomLeft: "╹" }}
        >
          <box flexDirection="column" gap={0} paddingY={0}>
            <text fg={colors.planMode} attributes={TextAttributes.BOLD}>
              Approve: {pendingApproval.description}
            </text>
            <text attributes={TextAttributes.DIM}>
              Y to approve · N to deny
            </text>
          </box>
        </box>
      ) : undefined}
      typingIndicator={
        status === "submitted" || status === "streaming" ? <TypingIndicator /> : undefined
      }
    >
      {messages.map((msg, i) => (
        <ChatMessage key={msg.id} msg={msg} index={i} />
      ))}
      {error && <ErrorMessage message={error.message} />}
    </SessionShell>
  );
}

export function Session() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const prefetched = useMemo(() => {
    const parsed = sessionLocationSchema.safeParse(location.state);
    return parsed.success ? parsed.data : null;
  }, [location.state]);

  const [session, setSession] = useState<SessionData | null>(prefetched?.session ?? null);

  useEffect(() => {
    // Skip fetch if session was passed via location state
    if (prefetched?.session) return;

    setSession(null);

    if (!id) return;

    // Load session from SQLite
    const data = loadSessionFromDb(id);
    if (data) {
      setSession(data);
    } else {
      navigate("/", { replace: true });
    }
  }, [id, prefetched, navigate]);

  if (!session) {
    return <SessionShell onSubmit={() => {}} inputDisabled loading />;
  }

  return (
    <SessionChat 
      key={session.id} 
      session={session} 
      initialPrompt={prefetched?.initialPrompt}
    />
  );
};
