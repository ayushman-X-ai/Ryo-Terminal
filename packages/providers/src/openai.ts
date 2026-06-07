import { streamText, generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { ModelProvider, ProviderConfig, StreamChunk, StreamParams, GenerateParams, GenerateResult } from "./types";
import { iterateStream } from "./stream-utils";

const DEFAULT_CONFIG: ProviderConfig = {
  model: "gpt-5.4",
  enabled: false,
};

export class OpenAIProvider implements ModelProvider {
  readonly id = "openai";
  readonly name = "OpenAI";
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
    return [
      "gpt-5.4",
      "gpt-5.4-mini",
      "gpt-5.4-nano",
      "gpt-4.1",
      "gpt-4.1-mini",
      "gpt-4.1-nano",
      "o3",
      "o4-mini",
    ];
  }

  private getClient() {
    if (!this.client) {
      this.client = createOpenAI({
        apiKey: this.config.apiKey,
        baseURL: this.config.baseUrl,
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
