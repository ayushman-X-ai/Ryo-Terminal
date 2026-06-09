import { providerRegistry } from "@ryo/providers";
import { indexProject, clearMemory } from "@ryo/memory";
import { 
  AgentsDialogContent,
  ModelsDialogContent,
  SessionsDialogContent,
  ThemeDialogContent,
  ProvidersDialogContent,
  ShortcutsDialogContent,
} from "../dialogs";
import type { Command } from "./types";

export const COMMANDS: Command[] = [
  {
    name: "new",
    description: "Start a new conversation",
    value: "/new",
    action: (ctx) => {
      ctx.navigate("/");
    },
  },
  {
    name: "agents",
    description: "Switch agents",
    value: "/agents",
    action: (ctx) => {
      ctx.dialog.open({
        title: "Select Agent",
        children: <AgentsDialogContent currentMode={ctx.mode} onSelectMode={ctx.setMode} />,
      })
    },
  },
  {
    name: "models",
    description: "Select AI model for generation",
    value: "/models",
    action: async (ctx) => {
      // Dynamically load models from the active provider
      const active = providerRegistry.getActive();
      let models: string[] = [];
      try {
        models = await active.listModels();
      } catch {
        models = [active.config.model];
      }
      ctx.dialog.open({
        title: `Select Model (${active.name})`,
        children: (
          <ModelsDialogContent
            models={models}
            onSelectModel={ctx.setModel}
          />
        ),
      })
    },
  },
  {
    name: "sessions",
    description: "Browse past sessions",
    value: "/sessions",
    action: (ctx) => {
      ctx.dialog.open({
        title: "Sessions",
        children: <SessionsDialogContent />,
      })
    },
  },
  {
    name: "theme",
    description: "Change color theme",
    value: "/theme",
    action: (ctx) => {
      ctx.dialog.open({
        title: "Select Theme",
        children: <ThemeDialogContent />,
      })
    },
  },
  {
    name: "providers",
    description: "Configure AI providers (Ollama, OpenAI, Anthropic, etc.)",
    value: "/providers",
    action: (ctx) => {
      ctx.dialog.open({
        title: "Providers",
        children: <ProvidersDialogContent />,
      })
    },
  },
  {
    name: "remember",
    description: "Index project files into local memory for semantic search",
    value: "/remember",
    action: async (ctx) => {
      ctx.toast.show({ message: "Indexing project files...", durationMs: 2000 });
      const projectRoot = process.cwd();
      try {
        // Resolve glob patterns and collect matching files
        const globPatterns = [
          "src/**/*.ts",
          "src/**/*.tsx",
          "src/**/*.js",
          "src/**/*.jsx",
          "src/**/*.rs",
          "src/**/*.go",
          "src/**/*.py",
          "src/**/*.rb",
        ];
        const filePaths: string[] = [];
        for (const pattern of globPatterns) {
          try {
            const glob = new Bun.Glob(pattern);
            for await (const match of glob.scan({ cwd: projectRoot, onlyFiles: true })) {
              filePaths.push(match);
            }
          } catch {
            // Skip patterns that fail to scan
          }
        }
        await indexProject(projectRoot, filePaths);
        ctx.toast.show({ message: `Indexed ${filePaths.length} files into memory.`, durationMs: 3000 });
      } catch (err) {
        ctx.toast.show({
          message: `Memory indexing failed: ${err instanceof Error ? err.message : String(err)}`,
          durationMs: 5000,
        });
      }
    },
  },
  {
    name: "memory-clear",
    description: "Clear all indexed local memory",
    value: "/memory clear",
    action: async (ctx) => {
      try {
        await clearMemory();
        ctx.toast.show({ message: "Local memory cleared.", durationMs: 3000 });
      } catch (err) {
        ctx.toast.show({
          message: `Failed to clear memory: ${err instanceof Error ? err.message : String(err)}`,
          durationMs: 5000,
        });
      }
    },
  },
  {
    name: "shortcuts",
    description: "View keyboard shortcuts",
    value: "/shortcuts",
    action: (ctx) => {
      ctx.dialog.open({
        title: "Keyboard Shortcuts",
        children: <ShortcutsDialogContent />,
      })
    },
  },
  {
    name: "exit",
    description: "Quit the application",
    value: "/exit",
    action: (ctx) => {
      ctx.exit();
    },
  },
];
