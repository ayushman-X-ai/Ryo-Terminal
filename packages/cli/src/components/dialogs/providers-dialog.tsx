import { useCallback, useEffect, useRef, useState } from "react";
import { TextAttributes, type InputRenderable, type ScrollBoxRenderable } from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import { providerRegistry } from "@ryo/providers";
import { configManager } from "@ryo/config";
import { useDialog } from "../../providers/dialog";
import { useKeyboardLayer } from "../../providers/keyboard-layer";
import { useTheme } from "../../providers/theme";
import { usePromptConfig } from "../../providers/prompt-config";

const MAX_VISIBLE_MODELS = 8;

// ── Provider info type ───────────────────────────────────────────

type ProviderInfo = {
  id: string;
  name: string;
  active: boolean;
  configured: boolean;
  model: string;
};

// ── Provider List View ────────────────────────────────────────────

type ProviderListViewProps = {
  providers: ProviderInfo[];
  onConfigure: (id: string) => void;
  onActivate: (id: string) => void;
};

function ProviderListView({ providers, onConfigure, onActivate }: ProviderListViewProps) {
  const { colors } = useTheme();

  return (
    <box flexDirection="column" gap={0}>
      {providers.map((p) => (
        <box
          key={p.id}
          flexDirection="row"
          height={1}
          alignItems="center"
          gap={1}
        >
          {/* Active indicator & click to activate */}
          <text
            selectable={false}
            fg={p.active ? colors.primary : "gray"}
            onMouseDown={() => onActivate(p.id)}
          >
            {p.active ? "\u25C9" : "\u25CB"}
          </text>

          {/* Provider name */}
          <text
            selectable={false}
            fg={p.active ? "white" : "gray"}
            onMouseDown={() => onActivate(p.id)}
          >
            {p.name}
          </text>

          {/* Status badge */}
          <text
            selectable={false}
            fg={p.configured ? (p.active ? colors.success : colors.dimSeparator) : colors.error}
            attributes={TextAttributes.DIM}
          >
            {p.configured ? "configured" : "not configured"}
          </text>

          {/* Model name */}
          <text selectable={false} fg={colors.dimSeparator} attributes={TextAttributes.DIM}>
            {p.model}
          </text>

          {/* Configure link */}
          <box flexGrow={1} alignItems="flex-end">
            <text
              selectable={false}
              fg={colors.info}
              onMouseDown={() => onConfigure(p.id)}
            >
              configure
            </text>
          </box>
        </box>
      ))}
    </box>
  );
}

// ── Model Picker ──────────────────────────────────────────────────

type ModelPickerProps = {
  models: string[];
  selectedModel: string;
  onSelectModel: (model: string) => void;
};

function ModelPicker({ models, selectedModel, onSelectModel }: ModelPickerProps) {
  const { colors } = useTheme();
  const [searchValue, setSearchValue] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<InputRenderable>(null);
  const scrollRef = useRef<ScrollBoxRenderable>(null);
  const { isTopLayer } = useKeyboardLayer();

  // Initialize selected index to match the currently selected model
  useEffect(() => {
    const idx = models.findIndex((m) => m === selectedModel);
    setSelectedIndex(idx >= 0 ? idx : 0);
  }, [models, selectedModel]);

  const filtered = useMemo(() => {
    if (!searchValue) return models;
    const q = searchValue.toLowerCase();
    return models.filter((m) => m.toLowerCase().includes(q));
  }, [models, searchValue]);

  const visibleHeight = Math.min(filtered.length, MAX_VISIBLE_MODELS);

  const handleContentChange = useCallback(() => {
    const text = inputRef.current?.value ?? "";
    setSearchValue(text);
    setSelectedIndex(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTo(0);
    }
  }, []);

  useKeyboard((key) => {
    if (!isTopLayer("dialog")) return;

    if (key.name === "return" || key.name === "enter") {
      const item = filtered[selectedIndex];
      if (item) {
        onSelectModel(item);
      }
    } else if (key.name === "up") {
      setSelectedIndex((i) => {
        const newIndex = Math.max(0, i - 1);
        const sb = scrollRef.current;
        if (sb && newIndex < sb.scrollTop) {
          sb.scrollTo(newIndex);
        }
        return newIndex;
      });
    } else if (key.name === "down") {
      setSelectedIndex((i) => {
        const newIndex = Math.min(filtered.length - 1, i + 1);
        const sb = scrollRef.current;
        if (sb) {
          const vh = sb.viewport.height;
          const visibleEnd = sb.scrollTop + vh - 1;
          if (newIndex > visibleEnd) {
            sb.scrollTo(newIndex - vh + 1);
          }
        }
        return newIndex;
      });
    }
  });

  return (
    <box flexDirection="column" gap={0}>
      <text attributes={TextAttributes.DIM}>Model</text>
      <box flexDirection="row" gap={1} alignItems="center" paddingBottom={0.5}>
        <text attributes={TextAttributes.DIM} fg={colors.dimSeparator} selectable={false}>
          ⌕
        </text>
        <input
          ref={inputRef}
          placeholder={`${models.length} models available...`}
          onContentChange={handleContentChange}
        />
      </box>

      {filtered.length === 0 ? (
        <box paddingX={1} paddingY={0.3}>
          <text attributes={TextAttributes.DIM} fg={colors.dimSeparator}>
            No matching models
          </text>
        </box>
      ) : (
        <scrollbox ref={scrollRef} height={visibleHeight}>
          {filtered.map((model, i) => {
            const isSelected = i === selectedIndex;
            const isActiveModel = model === selectedModel;

            return (
              <box
                key={model}
                flexDirection="row"
                height={1}
                overflow="hidden"
                paddingX={1}
                backgroundColor={isSelected ? colors.selection : undefined}
                onMouseMove={() => setSelectedIndex(i)}
                onMouseDown={() => onSelectModel(model)}
              >
                <box width={1} flexShrink={0}>
                  {isSelected && (
                    <text selectable={false} fg={colors.primary}>▸</text>
                  )}
                </box>
                <text
                  selectable={false}
                  fg={isSelected ? "black" : isActiveModel ? colors.primary : "white"}
                >
                  {isActiveModel ? "● " : "  "}
                  {model}
                </text>
              </box>
            );
          })}
        </scrollbox>
      )}
    </box>
  );
}

// ── Loading spinner ──────────────────────────────────────────────

function LoadingIndicator() {
  return (
    <box paddingY={0.5}>
      <text attributes={TextAttributes.DIM}>Scanning available models...</text>
    </box>
  );
}

// ── Provider Detail/Edit View ─────────────────────────────────────

type ProviderDetailViewProps = {
  providerId: string;
  onBack: () => void;
  onConfigured: () => void;
};

function ProviderDetailView({ providerId, onBack, onConfigured }: ProviderDetailViewProps) {
  const { colors } = useTheme();
  const provider = providerRegistry.get(providerId);
  const [apiKey, setApiKey] = useState(provider?.config.apiKey || "");
  const [model, setModel] = useState(provider?.config.model || "");
  const [baseUrl, setBaseUrl] = useState(provider?.config.baseUrl || "");
  const [saving, setSaving] = useState(false);

  // Model scanning state
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [scanning, setScanning] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);

  const apiKeyRef = useRef<InputRenderable>(null);
  const baseUrlRef = useRef<InputRenderable>(null);

  const isOllama = providerId === "ollama";

  // Scan models on mount
  useEffect(() => {
    let cancelled = false;
    const scan = async () => {
      setScanning(true);
      setScanError(null);
      try {
        const provider = providerRegistry.get(providerId);
        if (!provider) {
          setAvailableModels([]);
          setScanning(false);
          return;
        }
        const models = await provider.listModels();
        if (!cancelled) {
          setAvailableModels(models);
          setScanning(false);
          // Auto-select the current model if it's in the list, or pick the first one
          if (models.length > 0) {
            const currentModel = provider.config.model;
            if (currentModel && models.includes(currentModel)) {
              setModel(currentModel);
            } else {
              setModel(models[0]!);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setScanError(err instanceof Error ? err.message : "Failed to scan models");
          setScanning(false);
        }
      }
    };
    void scan();
    return () => { cancelled = true; };
  }, [providerId]);

  const handleModelSelect = useCallback((selected: string) => {
    setModel(selected);
  }, []);

  const handleSave = useCallback(() => {
    setSaving(true);

    if (isOllama) {
      configManager.setProviderConfig("ollama", {
        endpoint: baseUrl || "http://localhost:11434",
        model: model || "",
        enabled: true,
      } as any);
    } else {
      const providerKey = providerId as "openai" | "anthropic" | "gemini" | "openrouter";
      configManager.setProviderConfig(providerKey, {
        apiKey: apiKey,
        model: model || provider?.config.model,
        enabled: !!apiKey,
      } as any);
    }

    setSaving(false);
    onConfigured();
  }, [providerId, apiKey, model, baseUrl, isOllama, provider, onConfigured]);

  useKeyboard((key) => {
    if (key.name === "escape") {
      onBack();
    }
  });

  return (
    <box flexDirection="column" gap={1}>
      {/* Header */}
      <box flexDirection="row" justifyContent="space-between" alignItems="center">
        <text attributes={TextAttributes.BOLD}>
          {provider?.name || providerId}
        </text>
        <text
          selectable={false}
          attributes={TextAttributes.DIM}
          onMouseDown={() => onBack()}
        >
          esc back
        </text>
      </box>

      {isOllama ? (
        <>
          <text attributes={TextAttributes.DIM}>Endpoint URL</text>
          <input
            ref={baseUrlRef}
            placeholder="http://localhost:11434"
            value={baseUrl}
            onContentChange={() => {
              setBaseUrl(baseUrlRef.current?.value ?? "");
            }}
          />

          {scanning ? (
            <LoadingIndicator />
          ) : scanError ? (
            <box flexDirection="column" gap={0.5}>
              <text fg={colors.error} attributes={TextAttributes.DIM}>
                Could not scan models: {scanError}
              </text>
              <text attributes={TextAttributes.DIM}>Model</text>
              <input
                placeholder="model-name"
                value={model}
                onContentChange={() => {}}
              />
            </box>
          ) : (
            <ModelPicker
              models={availableModels}
              selectedModel={model}
              onSelectModel={handleModelSelect}
            />
          )}
        </>
      ) : (
        <>
          <text attributes={TextAttributes.DIM}>API Key</text>
          <input
            ref={apiKeyRef}
            placeholder="sk-..."
            value={apiKey}
            onContentChange={() => {
              setApiKey(apiKeyRef.current?.value ?? "");
            }}
          />

          {scanning ? (
            <LoadingIndicator />
          ) : scanError ? (
            <box flexDirection="column" gap={0.5}>
              <text fg={colors.error} attributes={TextAttributes.DIM}>
                Could not scan models: {scanError}
              </text>
              <text attributes={TextAttributes.DIM}>Model</text>
              <input
                placeholder={provider?.config.model || "model-id"}
                value={model}
                onContentChange={() => {}}
              />
            </box>
          ) : (
            <ModelPicker
              models={availableModels}
              selectedModel={model}
              onSelectModel={handleModelSelect}
            />
          )}
        </>
      )}

      {/* Action buttons */}
      <box flexDirection="row" justifyContent="flex-end" gap={1} paddingTop={0.5}>
        <text
          selectable={false}
          attributes={TextAttributes.DIM}
          onMouseDown={() => onBack()}
        >
          cancel
        </text>
        <text
          selectable={false}
          fg={colors.primary}
          onMouseDown={handleSave}
        >
          {saving ? "saving..." : "save"}
        </text>
      </box>
    </box>
  );
}

// ── Main Providers Dialog ─────────────────────────────────────────

export const ProvidersDialogContent = () => {
  const { close } = useDialog();
  const { mode, setModel } = usePromptConfig();

  const [view, setView] = useState<"list" | "detail">("list");
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);

  // Collect provider info with status from each provider
  // Computed on every render so the list stays in sync with the registry
  const providers: ProviderInfo[] = providerRegistry.getAll().map((p) => {
    const available = p.isAvailable();
    return {
      id: p.id,
      name: p.name,
      active: providerRegistry.getActive().id === p.id,
      configured: available,
      model: p.config.model,
    };
  });

  const handleConfigure = useCallback((id: string) => {
    setSelectedProviderId(id);
    setView("detail");
  }, []);

  const handleActivate = useCallback((id: string) => {
    const provider = providerRegistry.get(id);
    if (provider) {
      providerRegistry.setActive(id);
      configManager.setDefaultProvider(id);
      setModel(provider.config.model);
    }
  }, [setModel]);

  const handleBack = useCallback(() => {
    setView("list");
    setSelectedProviderId(null);
  }, []);

  const handleConfigured = useCallback(() => {
    setView("list");
    setSelectedProviderId(null);
  }, []);

  // Keyboard shortcut: 1-5 to quickly switch providers
  const { isTopLayer } = useKeyboardLayer();
  useKeyboard((key) => {
    if (!isTopLayer("dialog") || view !== "list") return;

    const allProviders = providerRegistry.getAll();
    const num = parseInt(key.name);
    if (num >= 1 && num <= allProviders.length) {
      const p = allProviders[num - 1]!;
      providerRegistry.setActive(p.id);
      configManager.setDefaultProvider(p.id);
      setModel(p.config.model);
    }
  });

  useKeyboard((key) => {
    if (key.name === "escape" && isTopLayer("dialog") && view === "list") {
      close();
    }
  });

  if (view === "detail" && selectedProviderId) {
    return (
      <ProviderDetailView
        providerId={selectedProviderId}
        onBack={handleBack}
        onConfigured={handleConfigured}
      />
    );
  }

  return (
    <box flexDirection="column" gap={1}>
      {/* Active provider info */}
      <box flexDirection="column" gap={0}>
        <text attributes={TextAttributes.DIM}>
          Active: {providerRegistry.getActive().name}
        </text>
        <text attributes={TextAttributes.DIM}>Mode: {mode}</text>
      </box>

      {/* Provider list */}
      <ProviderListView
        providers={providers}
        onConfigure={handleConfigure}
        onActivate={handleActivate}
      />

      {/* Footer hints */}
      <box flexDirection="row" gap={2} marginTop={1}>
        <text attributes={TextAttributes.DIM}>1-5 switch provider</text>
        <text attributes={TextAttributes.DIM}>enter to configure</text>
      </box>
    </box>
  );
};
