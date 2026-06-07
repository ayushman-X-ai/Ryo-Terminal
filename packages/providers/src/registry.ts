import type { ModelProvider, ProviderConfig } from "./types";
import { OllamaProvider } from "./ollama";
import { OpenAIProvider } from "./openai";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { OpenRouterProvider } from "./openrouter";

/**
 * Registry of all available model providers.
 * Agents query the registry to get the active provider rather than
 * depending on any specific provider implementation.
 */
export class ProviderRegistry {
  private providers = new Map<string, ModelProvider>();
  private activeId = "ollama";

  constructor() {
    // Register with default configurations
    this.register(
      new OllamaProvider({
        model: "qwen3-coder",
        baseUrl: "http://localhost:11434",
        enabled: true,
      }),
    );

    this.register(
      new OpenAIProvider({
        model: "gpt-5.4",
        enabled: false,
      }),
    );

    this.register(
      new AnthropicProvider({
        model: "claude-sonnet-4-6",
        enabled: false,
      }),
    );

    this.register(
      new GeminiProvider({
        model: "gemini-2.0-flash",
        enabled: false,
      }),
    );

    this.register(
      new OpenRouterProvider({
        model: "anthropic/claude-sonnet-4",
        enabled: false,
      }),
    );
  }

  /** Register a provider */
  register(provider: ModelProvider): void {
    this.providers.set(provider.id, provider);
  }

  /** Get a provider by ID */
  get(id: string): ModelProvider | undefined {
    return this.providers.get(id);
  }

  /** Get the currently active provider */
  getActive(): ModelProvider {
    const provider = this.providers.get(this.activeId);
    if (!provider) {
      throw new Error(`Active provider "${this.activeId}" not found in registry`);
    }
    return provider;
  }

  /** Set the active provider by ID */
  setActive(id: string): void {
    if (!this.providers.has(id)) {
      throw new Error(`Provider "${id}" is not registered`);
    }
    this.activeId = id;
  }

  /** Get all registered providers */
  getAll(): ModelProvider[] {
    return Array.from(this.providers.values());
  }

  /** Get all currently available providers (configured and reachable) */
  getAvailable(): ModelProvider[] {
    return this.getAll().filter((p) => p.isAvailable());
  }

  /** Update a provider's configuration */
  configure(id: string, config: Partial<ProviderConfig>): void {
    const provider = this.providers.get(id);
    if (!provider) {
      throw new Error(`Provider "${id}" is not registered`);
    }

    // Create a new provider instance with updated config
    const merged = { ...provider.config, ...config } as ProviderConfig;
    const updated = this.createProvider(id, merged);
    if (updated) {
      this.providers.set(id, updated);
    }
  }

  /** List models from all available providers */
  async listAllModels(): Promise<Array<{ provider: string; models: string[] }>> {
    const results: Array<{ provider: string; models: string[] }> = [];
    for (const provider of this.getAll()) {
      try {
        const models = await provider.listModels();
        results.push({ provider: provider.id, models });
      } catch {
        results.push({ provider: provider.id, models: [] });
      }
    }
    return results;
  }

  private createProvider(id: string, config: ProviderConfig): ModelProvider | null {
    switch (id) {
      case "ollama":
        return new OllamaProvider(config);
      case "openai":
        return new OpenAIProvider(config);
      case "anthropic":
        return new AnthropicProvider(config);
      case "gemini":
        return new GeminiProvider(config);
      case "openrouter":
        return new OpenRouterProvider(config);
      default:
        return null;
    }
  }
}

/** Singleton instance */
export const providerRegistry = new ProviderRegistry();
