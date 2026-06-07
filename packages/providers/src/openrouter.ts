import { streamText, generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { ModelProvider, ProviderConfig, StreamChunk, StreamParams, GenerateParams, GenerateResult } from "./types";
import { iterateStream } from "./stream-utils";

const DEFAULT_CONFIG: ProviderConfig = {
  model: "anthropic/claude-sonnet-4",
  baseUrl: "https://openrouter.ai/api/v1",
  enabled: false,
};

export class OpenRouterProvider implements ModelProvider {
  readonly id = "openrouter";
  readonly name = "OpenRouter";
  readonly config: ProviderConfig;

  private client: ReturnType<typeof createOpenAI> | null = null;

  constructor(config: Partial<ProviderConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  supportsTools(): boolean {
    return true;
  }

  supportsImages(): boolean {
    return true;
  }

  supportsVision(): boolean {
    return true;
  }

  isAvailable(): boolean {
    return !!this.config.apiKey && this.config.enabled !== false;
  }

  async listModels(): Promise<string[]> {
    // OpenRouter exposes hundreds of models; return common ones
    return [
      "anthropic/claude-sonnet-4",
      "anthropic/claude-opus-4",
      "openai/gpt-5.4",
      "openai/gpt-4.1",
      "google/gemini-2.0-flash",
      "meta-llama/llama-4-maverick",
      "deepseek/deepseek-v4",
    ];
  }

  private getClient() {
    if (!this.client) {
      this.client = createOpenAI({
        apiKey: this.config.apiKey,
        baseURL: this.config.baseUrl || DEFAULT_CONFIG.baseUrl,
      });
    }
    return this.client;
  }

  async *stream(params: StreamParams): AsyncIterable<StreamChunk> {
    const client = this.getClient();
    const model = client(this.config.model);

    const result = streamText({
      model,
      system: params.system,
      messages: params.messages as any,
      tools: params.tools as any,
      maxSteps: params.maxSteps ?? 15,
      abortSignal: params.abortSignal,
    });

    yield* iterateStream(result, params.abortSignal);
  }

  async generate(params: GenerateParams): Promise<GenerateResult> {
    const client = this.getClient();
    const model = client(this.config.model);

    const result = await generateText({
      model,
      system: params.system,
      messages: params.messages as any,
      tools: params.tools as any,
    });

    return {
      text: result.text,
      usage: result.usage,
    };
  }
}
