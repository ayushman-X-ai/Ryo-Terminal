import { useCallback, useRef, useState } from "react";
import { TextAttributes, type InputRenderable } from "@opentui/core";
import { useKeyboard } from "@opentui/react";
import { providerRegistry } from "@ryo/providers";
import { configManager } from "@ryo/config";
import { useDialog } from "../../providers/dialog";
import { useKeyboardLayer } from "../../providers/keyboard-layer";
import { useTheme } from "../../providers/theme";
import { usePromptConfig } from "../../providers/prompt-config";

type ProviderInfo = {
  id: string;
  name: string;
  active: boolean;
  configured: boolean;
  statusText: string;
  model: string;
};

// ── Provider List View ────────────────────────────────────────────

type ProviderListViewProps = {
  providers: ProviderInfo[];
  onSelect: (id: string) => void;
};

function ProviderListView({ providers, onSelect }: ProviderListViewProps) {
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
          {/* Active indicator */}
          <text selectable={false} fg={p.active ? colors.primary : "gray"}>
            {p.active ? "\u25C9" : "\u25CB"}
          </text>

          {/* Provider name */}
          <text selectable={false} fg={p.active ? "white" : "gray"}>
            {p.name}
          </text>

          {/* Status badge */}
          <text
            selectable={false}
            fg={
              p.configured
                ? p.active
                  ? colors.success
                  : colors.dimSeparator
                : colors.error
            }
            attributes={TextAttributes.DIM}
          >
            {p.configured ? "configured" : "not configured"}
          </text>

          {/* Model name */}
          <text selectable={false} fg={colors.dimSeparator} attributes={TextAttributes.DIM}>
            {p.model}
          </text>

          {/* Configure button */}
          <box flexGrow={1} alignItems="flex-end">
            <text
              selectable={false}
              fg={colors.info}
              onMouseDown={() => onSelect(p.id)}
            >
              configure
            </text>
          </box>
        </box>
      ))}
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
  const apiKeyRef = useRef<InputRenderable>(null);
  const modelRef = useRef<InputRenderable>(null);
  const baseUrlRef = useRef<InputRenderable>(null);
  const [saving, setSaving] = useState(false);

  const isOllama = providerId === "ollama";

  const handleSave = useCallback(() => {
    setSaving(true);

    // Update config via configManager
    if (isOllama) {
      configManager.setProviderConfig("ollama", {
        endpoint: baseUrl || "http://localhost:11434",
        model: model || "qwen3-coder",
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

  // Simulate auto-save: save when the user presses enter on the last field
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
        // Ollama only needs endpoint URL and model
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

          <text attributes={TextAttributes.DIM}>Model</text>
          <input
            ref={modelRef}
            placeholder="qwen3-coder"
            value={model}
            onContentChange={() => {
              setModel(modelRef.current?.value ?? "");
            }}
            onSubmit={handleSave}
          />
        </>
      ) : (
        // BYOK providers need API key and model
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

          <text attributes={TextAttributes.DIM}>Model</text>
          <input
            ref={modelRef}
            placeholder={provider?.config.model || "model-id"}
            value={model}
            onContentChange={() => {
              setModel(modelRef.current?.value ?? "");
            }}
            onSubmit={handleSave}
          />
        </>
      )}

      {/* Save button */}
      <box flexDirection="row" justifyContent="flex-end" gap={1}>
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
  const providers: ProviderInfo[] = providerRegistry.getAll().map((p) => {
    const available = p.isAvailable();
    return {
      id: p.id,
      name: p.name,
      active: providerRegistry.getActive().id === p.id,
      configured: available,
      statusText: available ? "configured" : "not configured",
      model: p.config.model,
    };
  });

  const handleSelectProvider = useCallback((id: string) => {
    setSelectedProviderId(id);
    setView("detail");
  }, []);

  const handleBack = useCallback(() => {
    setView("list");
    setSelectedProviderId(null);
  }, []);

  const handleConfigured = useCallback(() => {
    setView("list");
    setSelectedProviderId(null);
  }, []);

  // Keyboard shortcut: switch active provider without entering detail
  const { isTopLayer } = useKeyboardLayer();
  useKeyboard((key) => {
    if (!isTopLayer("dialog") || view !== "list") return;

    // 1-5 to quickly switch providers
    const allProviders = providerRegistry.getAll();
    const num = parseInt(key.name);
    if (num >= 1 && num <= allProviders.length) {
      const provider = allProviders[num - 1]!;
      providerRegistry.setActive(provider.id);
      configManager.setDefaultProvider(provider.id);
      setModel(provider.config.model); // switch to provider's default model
    }
  });

  // Close on escape from list view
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
        onSelect={handleSelectProvider}
      />

      {/* Footer hints */}
      <box flexDirection="row" gap={2} marginTop={1}>
        <text attributes={TextAttributes.DIM}>1-5 switch provider</text>
        <text attributes={TextAttributes.DIM}>enter to configure</text>
      </box>
    </box>
  );
};
