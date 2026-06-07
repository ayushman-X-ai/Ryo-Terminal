import { streamText, generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import type { ModelProvider, ProviderConfig, StreamChunk, StreamParams, GenerateParams, GenerateResult } from "./types";
import { iterateStream } from "./stream-utils";

const DEFAULT_CONFIG: ProviderConfig = {
  model: "qwen3-coder",
  baseUrl: "http://localhost:11434",
  enabled: true,
};

export class OllamaProvider implements ModelProvider {
  readonly id = "ollama";
  readonly name = "Ollama (Local)";
  readonly config: ProviderConfig;

  private client: ReturnType<typeof createOpenAI> | null = null;
  private runningCache: boolean | null = null;
  private runningCacheTime = 0;
  private readonly CACHE_TTL_MS = 5_000; // Re-check every 5 seconds

  constructor(config: Partial<ProviderConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  supportsTools(): boolean {
    return true;
  }

  supportsImages(): boolean {
    return false;
  }

  supportsVision(): boolean {
    return false;
  }

  // ── Detection ──────────────────────────────────────────────────

  /**
   * Check whether the Ollama binary is installed on the system.
   */
  static isInstalled(): boolean {
    try {
      execSync("ollama --version", { stdio: "ignore", timeout: 5_000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check whether the Ollama server is currently running by pinging
   * the configured endpoint. Results are cached for CACHE_TTL_MS.
   */
  async checkRunning(): Promise<boolean> {
    const now = Date.now();
    if (this.runningCache !== null && now - this.runningCacheTime < this.CACHE_TTL_MS) {
      return this.runningCache;
    }

    try {
      const baseUrl = this.config.baseUrl || DEFAULT_CONFIG.baseUrl;
      const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(3_000) });
      this.runningCache = res.ok;
    } catch {
      this.runningCache = false;
    }

    this.runningCacheTime = now;
    return this.runningCache;
  }

  /**
   * Return a detailed status object describing the Ollama setup.
   */
  async getStatus(): Promise<{
    installed: boolean;
    running: boolean;
    version: string | null;
    error: string | null;
  }> {
    const installed = OllamaProvider.isInstalled();
    let version: string | null = null;

    if (installed) {
      try {
        version = execSync("ollama --version", { encoding: "utf-8", timeout: 5_000 }).trim();
      } catch {
        version = null;
      }
    }

    let running = false;
    let error: string | null = null;

    if (installed) {
      running = await this.checkRunning();
      if (!running) {
        error = "Ollama is installed but not running. Start it with 'ollama serve'.";
      }
    } else {
      error = "Ollama is not installed. Install from https://ollama.com";
    }

    return { installed, running, version, error };
  }

  // ── Model Management ────────────────────────────────────────────

  /**
   * List models currently available in the local Ollama instance.
   * Returns model names (e.g. "qwen3-coder:latest").
   */
  async listModels(): Promise<string[]> {
    try {
      const baseUrl = this.config.baseUrl || DEFAULT_CONFIG.baseUrl;
      const res = await fetch(`${baseUrl}/api/tags`);
      if (!res.ok) return [];
      const data = (await res.json()) as { models?: Array<{ name: string }> };
      return (data.models || []).map((m) => m.name);
    } catch {
      return [];
    }
  }

  /**
   * Pull (download) a model from the Ollama library.
   * Returns an async iterable of status lines as the pull progresses.
   */
  async *pullModel(modelName: string): AsyncIterable<string> {
    const baseUrl = this.config.baseUrl || DEFAULT_CONFIG.baseUrl;
    const res = await fetch(`${baseUrl}/api/pull`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: modelName, stream: true }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to pull model "${modelName}": ${text}`);
    }

    const reader = res.body?.getReader();
    if (!reader) throw new Error("No response body");

    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const lines = decoder.decode(value, { stream: true }).split("\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line);
          if (json.status) yield json.status;
          if (json.error) throw new Error(json.error);
        } catch {
          // Skip malformed lines
        }
      }
    }
  }

  /**
   * Delete a model from the local Ollama instance.
   */
  async deleteModel(modelName: string): Promise<void> {
    const baseUrl = this.config.baseUrl || DEFAULT_CONFIG.baseUrl;
    const res = await fetch(`${baseUrl}/api/delete`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: modelName }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to delete model "${modelName}": ${text}`);
    }
  }

  // ── Provider Interface ──────────────────────────────────────────

  isAvailable(): boolean {
    // isAvailable must be synchronous for the interface, but checkRunning
    // is async. We lazily check and cache — the first call that fails
    // will return false, and subsequent calls within CACHE_TTL will
    // use the cached result.
    if (this.runningCache !== null) return this.runningCache;
    
    // Fire off an async check that will populate the cache
    this.checkRunning().catch(() => {});
    return true; // Optimistically assume it's running
  }

  private getClient() {
    if (!this.client) {
      this.client = createOpenAI({
        baseURL: `${this.config.baseUrl || DEFAULT_CONFIG.baseUrl}/v1`,
        apiKey: "ollama", // Ollama doesn't require a real API key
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
