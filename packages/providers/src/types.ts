import type { LanguageModelUsage } from "ai";

/**
 * A single chunk from a streaming provider response.
 * Mirrors the AI SDK's fullStream part types for compatibility.
 */
export type StreamChunk =
  | {
      type: "text-delta";
      textDelta: string;
    }
  | {
      type: "tool-call";
      toolCallId: string;
      toolName: string;
      args: Record<string, unknown>;
    }
  | {
      type: "tool-result";
      toolCallId: string;
      toolName: string;
      result: unknown;
      state?: "output-available" | "output-error";
    }
  | {
      type: "error";
      error: string;
    }
  | {
      type: "finish";
      finishReason: string;
      usage?: LanguageModelUsage;
    };

/**
 * Parameters for streaming a response from a provider.
 */
export type StreamParams = {
  system?: string;
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  tools?: Record<string, unknown>;
  maxSteps?: number;
  abortSignal?: AbortSignal;
};

/**
 * Result from a non-streaming generation.
 */
export type GenerateResult = {
  text: string;
  usage?: LanguageModelUsage;
};

/**
 * Parameters for a non-streaming generation.
 */
export type GenerateParams = {
  system?: string;
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  tools?: Record<string, unknown>;
};

/**
 * Configuration that each provider accepts.
 */
export type ProviderConfig = {
  /** Provider-specific API key (not required for Ollama) */
  apiKey?: string;
  /** Provider-specific base URL / endpoint */
  baseUrl?: string;
  /** Default model to use */
  model: string;
  /** Whether this provider is enabled */
  enabled?: boolean;
};

/**
 * Unified interface for AI model providers.
 * Agent logic must never depend directly on any specific provider —
 * all access goes through this interface.
 */
export interface ModelProvider {
  /** Unique identifier (e.g., "ollama", "openai", "anthropic") */
  readonly id: string;

  /** Human-readable name */
  readonly name: string;

  /** Current configuration */
  readonly config: ProviderConfig;

  /**
   * Stream a response from the model.
   * Handles text generation and tool calling internally via the AI SDK.
   * Returns an async iterable of StreamChunks that the agent can consume.
   */
  stream(params: StreamParams): AsyncIterable<StreamChunk>;

  /**
   * Generate a complete response (non-streaming).
   */
  generate(params: GenerateParams): Promise<GenerateResult>;

  /** Whether this provider supports tool calling */
  supportsTools(): boolean;

  /** Whether this provider supports image inputs */
  supportsImages(): boolean;

  /** Whether this provider supports thinking/vision features */
  supportsVision(): boolean;

  /**
   * Whether the provider is currently available and configured.
   * For Ollama: checks if the server is running.
   * For API-based: checks if the API key is set.
   */
  isAvailable(): boolean;

  /** List models available from this provider */
  listModels(): Promise<string[]>;
}
