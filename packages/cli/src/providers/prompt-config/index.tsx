import { createContext, useContext, useState, useCallback, useMemo, useEffect } from "react";
import type { ReactNode } from "react";
import { 
  Mode,
  type ModeType,
  type SupportedChatModelId,
} from "@ryo/shared";
import { configManager } from "@ryo/config";

type PromptConfigContextValue = {
  mode: ModeType;
  toggleMode: () => void;
  setMode: (mode: ModeType) => void;
  model: SupportedChatModelId | string;
  setModel: (model: SupportedChatModelId | string) => void;
};

const PromptConfigContext = createContext<PromptConfigContextValue | null>(null);

export function usePromptConfig(): PromptConfigContextValue {
  const value = useContext(PromptConfigContext);
  if (!value) {
    throw new Error("usePromptConfig must be used within a PromptConfigProvider");
  }
  return value;
};

type PromptConfigProviderProps = {
  children: ReactNode;
};

export function PromptConfigProvider({ children }: PromptConfigProviderProps) {
  const [mode, setModeState] = useState<ModeType>(() => {
    const saved = configManager.getDefaultMode();
    return saved === "PLAN" ? Mode.PLAN : Mode.BUILD;
  });
  const [model, setModelState] = useState<string>(() => {
    return configManager.getDefaultModel();
  });

  // Auto-detect local Ollama models at startup if no model is configured.
  // This ensures every user gets a working default without hardcoding a specific model.
  useEffect(() => {
    let cancelled = false;
    const detect = async () => {
      await configManager.detectLocalModels();
      if (cancelled) return;
      const detectedModel = configManager.getDefaultModel();
      if (detectedModel) {
        setModelState(detectedModel);
      }
    };
    void detect();
    return () => { cancelled = true; };
  }, []);

  const setMode = useCallback((nextMode: ModeType) => {
    setModeState(nextMode);
    configManager.setDefaultMode(nextMode as "BUILD" | "PLAN");
  }, []);

  const setModel = useCallback((nextModel: SupportedChatModelId | string) => {
    setModelState(nextModel);
    // Update the provider's default model in config
    const defaultProvider = configManager.getDefaultProvider();
    configManager.setProviderConfig(defaultProvider as any, { model: nextModel } as any);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((m) => {
      const next = m === Mode.BUILD ? Mode.PLAN : Mode.BUILD;
      configManager.setDefaultMode(next as "BUILD" | "PLAN");
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ mode, toggleMode, setMode, model, setModel }),
    [mode, model, toggleMode, setMode, setModel],
  );

  return (
    <PromptConfigContext.Provider value={value}>
      {children}
    </PromptConfigContext.Provider>
  );
};
