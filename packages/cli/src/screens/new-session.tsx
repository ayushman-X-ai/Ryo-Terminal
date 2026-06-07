import { useEffect, useMemo, useRef } from "react";
import { z } from "zod";
import { Mode, modeSchema } from "@ryo/shared";
import { useNavigate, useLocation } from "react-router";
import { SessionShell } from "../components/session-shell";
import { UserMessage } from "../components/messages";
import { createSession } from "@ryo/sessions";

const newSessionStateSchema = z.object({
  message: z.string(),
  mode: modeSchema,
  model: z.string(),
});

export function NewSession() {
  const navigate = useNavigate();
  const location = useLocation();
  const hasStartedRef = useRef(false);

  const state = useMemo(() => {
    const parsed = newSessionStateSchema.safeParse(location.state);
    return parsed.success ? parsed.data : null;
  }, [location.state])

  // Guard: if navigated here directly without state, go home
  useEffect(() => {
    if (!state) {
      navigate("/", { replace: true });
    }
  }, [state, navigate]);

  // Create the session in SQLite on mount
  useEffect(() => {
    if (!state || hasStartedRef.current) return;

    hasStartedRef.current = true;

    const sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const title = state.message.slice(0, 100);

    createSession(sessionId, title);

    navigate(
      `/sessions/${sessionId}`,
      { replace: true, state: { initialPrompt: state } }
    );
  }, [state, navigate]);

  if (!state) return null;

  return (
    <SessionShell onSubmit={() => {}} inputDisabled loading>
      <UserMessage message={state.message} mode={state.mode} />
    </SessionShell>
  );
};
