import { streamText, generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { ModelProvider, ProviderConfig, StreamChunk, StreamParams, GenerateParams, GenerateResult } from "./types";
import { iterateStream } from "./stream-utils";

const DEFAULT_CONFIG: ProviderConfig = {
  model: "gemini-2.0-flash",
  enabled: false,
};

export class GeminiProvider implements ModelProvider {
  readonly id = "gemini";
  readonly name = "Gemini";
  readonly config: ProviderConfig;

  private client: ReturnType<typeof createGoogleGenerativeAI> | null = null;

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
      "gemini-2.0-flash",
      "gemini-2.0-flash-lite",
      "gemini-2.5-pro",
    ];
  }

  private getClient() {
    if (!this.client) {
      this.client = createGoogleGenerativeAI({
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
