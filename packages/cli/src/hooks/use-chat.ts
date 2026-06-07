import { useState, useRef, useCallback } from "react";
import { 
  convertToModelMessages,
  tool,
  type LanguageModelUsage,
  type UIMessage,
} from "ai";
import { 
  type ModeType, 
  type SupportedChatModelId, 
  getToolContracts,
  toolInputSchemas,
} from "@ryo/shared";
import { providerRegistry } from "@ryo/providers";
import { executeLocalTool } from "../lib/local-tools";
import { buildSystemPrompt } from "../lib/system-prompt";
import { gatherContext, formatContext } from "../lib/context-engine";
import { getSession, updateSession } from "@ryo/sessions";

export type ChatMessageMetadata = {
  mode?: ModeType;
  model?: SupportedChatModelId | string;
  durationMs?: number;
  usage?: LanguageModelUsage;
};

export type Message = UIMessage<ChatMessageMetadata>;

function loadMessages(sessionId: string): Message[] {
  try {
    const session = getSession(sessionId);
    if (!session) return [];
    return JSON.parse(session.messages) as Message[];
  } catch {
    return [];
  }
}

function saveMessages(sessionId: string, messages: Message[], title?: string): void {
  try {
    updateSession(sessionId, {
      messages: JSON.stringify(messages),
      ...(title ? { title } : {}),
    });
  } catch (e) {
    console.error("Failed to save session:", e);
  }
}

// Build ai-sdk tool definitions with local execute functions.
function buildExecutableTools(mode: ModeType) {
  const contracts = getToolContracts(mode);
  const executableTools: Record<string, ReturnType<typeof tool>> = {};

  for (const [name, contract] of Object.entries(contracts)) {
    executableTools[name] = tool({
      description: contract.description,
      inputSchema: (toolInputSchemas as Record<string, unknown>)[name] as any,
      execute: async (input: any) => {
        return executeLocalTool(name, input, mode);
      },
    });
  }

  return executableTools;
}

/** Determine which provider handles a given model ID */
function resolveProviderForModel(modelId: string): string {
  if (modelId.startsWith("claude-")) return "anthropic";
  if (modelId.startsWith("gpt-") || modelId.startsWith("o3") || modelId.startsWith("o4-")) return "openai";
  if (modelId.startsWith("gemini-")) return "gemini";
  if (modelId.includes("/")) return "openrouter"; // OpenRouter models like "anthropic/claude-sonnet-4"
  return providerRegistry.getActive().id; // fallback to active provider (ollama by default)
}

export function useChat(sessionId: string, initialMessages: Message[]) {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = loadMessages(sessionId);
    return saved.length > 0 ? saved : initialMessages;
  });
  const [status, setStatus] = useState<"ready" | "submitted" | "streaming" | "error">("ready");
  const [error, setError] = useState<Error | undefined>();
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const submit = useCallback(async (params: {
    userText: string;
    mode: ModeType;
    model: SupportedChatModelId;
  }) => {
    setStatus("submitted");
    setError(undefined);

    const userMessage: Message = {
      id: `msg-${Date.now()}-user`,
      role: "user",
      parts: [{ type: "text", text: params.userText }],
      metadata: { mode: params.mode, model: params.model },
    };

    const currentMessages = messagesRef.current;
    const updatedMessages = [...currentMessages, userMessage];
    setMessages(updatedMessages);
    saveMessages(sessionId, updatedMessages);

    const abortController = new AbortController();
    abortRef.current = abortController;

    try {
      setStatus("streaming");

      const startTime = Date.now();

      // Gather project context automatically before every AI response
      const context = await gatherContext(params.userText);
      const contextBlock = formatContext(context);

      // Build system prompt with auto-injected context
      const systemPrompt = buildSystemPrompt({
        mode: params.mode,
        projectContext: contextBlock,
      });

      // Resolve the provider for this model and configure it
      const providerId = resolveProviderForModel(params.model);
      providerRegistry.setActive(providerId);
      providerRegistry.configure(providerId, { model: params.model });

      const activeProvider = providerRegistry.getActive();
      const executableTools = buildExecutableTools(params.mode);

      // Proactive provider availability check
      if (activeProvider.id === "ollama") {
        // OllamaProvider has getStatus() — use it for accurate diagnostics
        const ollamaProvider = providerRegistry.get("ollama") as any;
        if (ollamaProvider?.getStatus) {
          const status = await ollamaProvider.getStatus();
          if (!status.running) {
            throw new Error(
              !status.installed
                ? "Ollama is not installed. Install from https://ollama.com"
                : "Ollama is installed but not running. Start it with 'ollama serve'.",
            );
          }
        } else if (!activeProvider.isAvailable()) {
          throw new Error("Make sure Ollama is running (http://localhost:11434).");
        }
      } else if (!activeProvider.isAvailable()) {
        throw new Error(
          `Set your ${activeProvider.name} API key in /providers.`,
        );
      }

      // Convert messages to core format for the provider
      const coreMessages = convertToModelMessages(updatedMessages);

      const stream = activeProvider.stream({
        system: systemPrompt,
        messages: coreMessages as any,
        tools: executableTools as any,
        maxSteps: 15,
        abortSignal: abortController.signal,
      });

      // Build the assistant message parts as we stream
      let fullText = "";
      const assistantMessageId = `msg-${Date.now()}-assistant`;
      const toolCallParts: any[] = [];

      for await (const part of stream) {
        if (abortController.signal.aborted) break;

        if (part.type === "text-delta") {
          fullText += part.textDelta;
          
          // Build final parts: text + any completed tool calls
          const parts: any[] = [];
          if (fullText) {
            parts.push({ type: "text", text: fullText });
          }
          parts.push(...toolCallParts);

          setMessages((prev) => {
            const existingIndex = prev.findIndex((m) => m.id === assistantMessageId);
            const assistantMsg: Message = {
              id: assistantMessageId,
              role: "assistant",
              parts,
              metadata: {
                mode: params.mode,
                model: params.model,
                durationMs: Date.now() - startTime,
              },
            };

            const next = existingIndex >= 0
              ? prev.map((m, i) => i === existingIndex ? assistantMsg : m)
              : [...prev, assistantMsg];

            return next;
          });
        } else if (part.type === "tool-call") {
          toolCallParts.push({
            type: `tool-${part.toolName}`,
            toolCallId: part.toolCallId,
            toolName: part.toolName,
            args: part.args,
          });
        } else if (part.type === "tool-result") {
          // Update the tool call part with the result
          const idx = toolCallParts.findIndex(
            (p: any) => p.toolCallId === part.toolCallId,
          );
          if (idx >= 0) {
            toolCallParts[idx] = {
              ...toolCallParts[idx],
              state: "output-available",
              output: part.result,
            };
          }
        } else if (part.type === "error") {
          console.error("Stream error part:", part.error);
        }
      }

      // Final update with the complete message
      setMessages((prev) => {
        const existingIndex = prev.findIndex((m) => m.id === assistantMessageId);
        if (existingIndex >= 0) {
          const final: Message = {
            ...prev[existingIndex],
            metadata: {
              ...prev[existingIndex].metadata,
              durationMs: Date.now() - startTime,
            },
          };
          const next = prev.map((m, i) => i === existingIndex ? final : m);
          saveMessages(sessionId, next);
          return next;
        }
        saveMessages(sessionId, prev);
        return prev;
      });

      setStatus("ready");
      abortRef.current = null;
    } catch (err) {
      if (abortController.signal.aborted) {
        setStatus("ready");
        abortRef.current = null;
        return;
      }

      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);
      setStatus("error");
      abortRef.current = null;

      setMessages((prev) => {
        const errorMsg: Message = {
          id: `msg-${Date.now()}-error`,
          role: "assistant",
          parts: [{ type: "text", text: `Error: ${errorObj.message}` }],
          metadata: { mode: params.mode, model: params.model },
        };
        const next = [...prev, errorMsg];
        saveMessages(sessionId, next);
        return next;
      });
    }
  }, [sessionId]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  return {
    messages,
    status,
    error,
    submit,
    abort,
    interrupt: abort,
  };
};
