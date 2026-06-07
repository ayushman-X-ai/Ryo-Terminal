/**
 * Configuration schema for RYO Terminal.
 * Stored in ~/.ryo/config.json
 */
export type RyoConfig = {
  /** Config schema version for migrations */
  version: number;
  /** UI theme name */
  theme: string;
  /** Default provider ID */
  defaultProvider: string;
  /** Default model ID for the default provider */
  defaultModel: string;
  /** Default agent mode (BUILD or PLAN) */
  defaultMode: "BUILD" | "PLAN";
  /** Per-provider configurations */
  providers: ProviderConfigs;
};

/**
 * Configuration for each supported provider.
 */
export type ProviderConfigs = {
  ollama: {
    enabled: boolean;
    model: string;
    endpoint: string;
  };
  openai: {
    enabled: boolean;
    model: string;
    apiKey: string;
  };
  anthropic: {
    enabled: boolean;
    model: string;
    apiKey: string;
  };
  gemini: {
    enabled: boolean;
    model: string;
    apiKey: string;
  };
  openrouter: {
    enabled: boolean;
    model: string;
    apiKey: string;
  };
};

/** Keys in the config that can be updated at runtime */
export type ConfigKey = keyof RyoConfig | `providers.${keyof ProviderConfigs}`;
