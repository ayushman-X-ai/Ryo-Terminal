import { providerRegistry } from "@ryo/providers";
import type { RyoConfig, ProviderConfigs, ConfigKey } from "./types";
import { DEFAULT_CONFIG } from "./defaults";
import {
  readConfigFile,
  writeConfigFile,
  setAtPath,
  getAtPath,
  migrateLegacyThemePreference,
} from "./store";

/**
 * Manages all RYO Terminal configuration.
 *
 * - Reads/writes ~/.ryo/config.json
 * - Migrates legacy ~/.nightcode/preferences.json on first run
 * - Syncs provider configurations with the ProviderRegistry
 * - Provides a typed API for reading and updating config at runtime
 */
export class ConfigManager {
  private config: RyoConfig;

  constructor() {
    this.config = this.loadConfig();
    this.syncProviders();
  }

  // ── Read ────────────────────────────────────────────────────────

  /** Get the full config object */
  getAll(): RyoConfig {
    return { ...this.config };
  }

  /** Get a typed config value by dotted key */
  get<K extends keyof RyoConfig>(key: K): RyoConfig[K];
  get<P extends keyof ProviderConfigs>(key: `providers.${P}`): ProviderConfigs[P];
  get(key: ConfigKey): unknown {
    if (key.startsWith("providers.")) {
      const parts = key.split(".");
      const providerId = parts[1] as keyof ProviderConfigs;
      return this.config.providers[providerId];
    }
    return this.config[key as keyof RyoConfig];
  }

  /** Get the theme name */
  getTheme(): string {
    return this.config.theme;
  }

  /** Get the default provider ID */
  getDefaultProvider(): string {
    return this.config.defaultProvider;
  }

  /** Get the default model */
  getDefaultModel(): string {
    return this.config.defaultModel;
  }

  /** Get the default mode */
  getDefaultMode(): "BUILD" | "PLAN" {
    return this.config.defaultMode;
  }

  /** Get configuration for a specific provider */
  getProviderConfig(id: keyof ProviderConfigs): ProviderConfigs[keyof ProviderConfigs] {
    return this.config.providers[id];
  }

  // ── Write ───────────────────────────────────────────────────────

  /** Set a single config value by dotted key and persist */
  set<K extends keyof RyoConfig>(key: K, value: RyoConfig[K]): void;
  set<P extends keyof ProviderConfigs>(key: `providers.${P}`, value: ProviderConfigs[P]): void;
  set(key: ConfigKey, value: unknown): void {
    const obj = this.config as Record<string, unknown>;
    setAtPath(obj as any, key, value as any);
    this.persist();
    this.syncProviders();
  }

  /** Update the theme and persist */
  setTheme(themeName: string): void {
    this.config.theme = themeName;
    this.persist();
  }

  /** Update the default provider and persist */
  setDefaultProvider(providerId: string): void {
    this.config.defaultProvider = providerId;
    this.persist();
  }

  /** Update the default model and persist */
  setDefaultModel(modelId: string): void {
    this.config.defaultModel = modelId;
    this.persist();
  }

  /** Update the default mode and persist */
  setDefaultMode(mode: "BUILD" | "PLAN"): void {
    this.config.defaultMode = mode;
    this.persist();
  }

  /** Update a provider's configuration and persist */
  setProviderConfig(id: keyof ProviderConfigs, cfg: Partial<ProviderConfigs[keyof ProviderConfigs]>): void {
    this.config.providers[id] = { ...this.config.providers[id], ...cfg } as any;
    this.persist();
    this.syncProviders();
  }

  // ── Internal ────────────────────────────────────────────────────

  private loadConfig(): RyoConfig {
    const fromDisk = readConfigFile();
    if (fromDisk) {
      // Merge with defaults to fill any missing keys (e.g. after an upgrade)
      return this.mergeWithDefaults(fromDisk as Partial<RyoConfig>);
    }

    // First run — try to migrate legacy NightCode settings
    const legacyTheme = migrateLegacyThemePreference();
    const config = { ...DEFAULT_CONFIG };
    if (legacyTheme) {
      config.theme = legacyTheme;
    }
    this.persistRaw(config);
    return config;
  }

  /** Persist the current config to disk */
  private persist(): void {
    writeConfigFile(this.config as any);
  }

  private persistRaw(config: RyoConfig): void {
    writeConfigFile(config as any);
  }

  /** Merge a partial config (e.g., read from disk) with defaults */
  private mergeWithDefaults(partial: Partial<RyoConfig>): RyoConfig {
    return {
      ...DEFAULT_CONFIG,
      ...partial,
      providers: {
        ...DEFAULT_CONFIG.providers,
        ...(partial.providers || {}),
        ollama: { ...DEFAULT_CONFIG.providers.ollama, ...(partial.providers?.ollama || {}) },
        openai: { ...DEFAULT_CONFIG.providers.openai, ...(partial.providers?.openai || {}) },
        anthropic: { ...DEFAULT_CONFIG.providers.anthropic, ...(partial.providers?.anthropic || {}) },
        gemini: { ...DEFAULT_CONFIG.providers.gemini, ...(partial.providers?.gemini || {}) },
        openrouter: { ...DEFAULT_CONFIG.providers.openrouter, ...(partial.providers?.openrouter || {}) },
      },
    };
  }

  /**
   * Detect available models from the local Ollama provider and update
   * the config with the first available model. Does nothing if:
   * - Ollama is not the default provider
   * - A model is already configured
   * - Ollama is not running or has no models
   *
   * Call this at startup to auto-configure the local model.
   */
  async detectLocalModels(): Promise<void> {
    if (this.config.defaultProvider !== "ollama") return;
    // If a model is already configured and appears to be a real local model
    // (not a stale hardcoded reference), skip detection.
    const configModel = this.config.providers.ollama.model;
    if (configModel) {
      // The model is non-empty — check if it actually exists locally
      // before trusting it. This catches stale hardcoded models like
      // "qwen3-coder" that don't exist on the user's system.
      try {
        const ollama = providerRegistry.get("ollama");
        if (ollama) {
          const models = await ollama.listModels();
          if (models.includes(configModel)) {
            return; // Configured model exists locally — keep it
          }
        }
      } catch {
        return; // Can't verify — leave the existing config alone
      }
    }

    try {
      const ollama = providerRegistry.get("ollama");
      if (!ollama) return;

      // Try getStatus first (faster, checks if running)
      const status = await (ollama as any).getStatus().catch(() => null);
      if (!status?.running) return;

      const models = await ollama.listModels();
      if (models.length === 0) return;

      // Use the first available model
      const firstModel = models[0]!;
      this.config.defaultModel = firstModel;
      this.config.providers.ollama.model = firstModel;
      this.persist();
      this.syncProviders();
    } catch {
      // Silently fail — the user can configure manually via /providers
    }
  }

  /**
   * Sync the provider registry with the current config.
   * Called after every config change so providers are always up to date.
   */
  private syncProviders(): void {
    const cfg = this.config;

    // Configure each provider from the config
    const ollamaCfg = cfg.providers.ollama;
    providerRegistry.configure("ollama", {
      model: ollamaCfg.model,
      baseUrl: ollamaCfg.endpoint,
      enabled: ollamaCfg.enabled,
    });

    const openaiCfg = cfg.providers.openai;
    providerRegistry.configure("openai", {
      model: openaiCfg.model,
      apiKey: openaiCfg.apiKey,
      enabled: openaiCfg.enabled,
    });

    const anthropicCfg = cfg.providers.anthropic;
    providerRegistry.configure("anthropic", {
      model: anthropicCfg.model,
      apiKey: anthropicCfg.apiKey,
      enabled: anthropicCfg.enabled,
    });

    const geminiCfg = cfg.providers.gemini;
    providerRegistry.configure("gemini", {
      model: geminiCfg.model,
      apiKey: geminiCfg.apiKey,
      enabled: geminiCfg.enabled,
    });

    const openrouterCfg = cfg.providers.openrouter;
    providerRegistry.configure("openrouter", {
      model: openrouterCfg.model,
      apiKey: openrouterCfg.apiKey,
      baseUrl: "https://openrouter.ai/api/v1",
      enabled: openrouterCfg.enabled,
    });

    // Set the active provider
    providerRegistry.setActive(cfg.defaultProvider);
  }
}

/** Singleton instance */
export const configManager = new ConfigManager();
