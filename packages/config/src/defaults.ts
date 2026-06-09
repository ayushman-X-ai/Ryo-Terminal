import type { RyoConfig } from "./types";

/**
 * Default configuration used when no config file exists yet.
 */
export const DEFAULT_CONFIG: RyoConfig = {
  version: 1,
  theme: "Nightfox",
  defaultProvider: "ollama",
  defaultModel: "",
  defaultMode: "BUILD",
  providers: {
    ollama: {
      enabled: true,
      model: "",
      endpoint: "http://localhost:11434",
    },
    openai: {
      enabled: false,
      model: "gpt-5.4",
      apiKey: "",
    },
    anthropic: {
      enabled: false,
      model: "claude-sonnet-4-6",
      apiKey: "",
    },
    gemini: {
      enabled: false,
      model: "gemini-2.0-flash",
      apiKey: "",
    },
    openrouter: {
      enabled: false,
      model: "anthropic/claude-sonnet-4",
      apiKey: "",
    },
  },
};
