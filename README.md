#  RYO Terminal

**Local-first AI coding assistant — right in your terminal.**

RYO Terminal is a terminal-native AI coding companion that works fully offline with Ollama or connects to cloud providers (Anthropic, OpenAI, Gemini, OpenRouter). It runs as a beautiful TUI built with [OpenTUI](https://opentui.com), providing a rich, interactive experience without leaving your terminal.

```
    *
    RYO
  Terminal — your AI coding assistant

  > explore my codebase
  > fix a bug
  > explain a function
  > write some tests

  ┃ Ask anything... "Fix a bug in the database"
  ┃                                       [BUILD] gpt-5.4-nano

  tab  build  /  commands  @  files
```

---

## Features

-  **Two modes** — `BUILD` (full read/write) and `PLAN` (read-only planning)
-  **Local-first** — Works fully offline with Ollama
-  **Cloud providers** — OpenAI, Anthropic, Gemini, OpenRouter
-  **30+ themes** — Nightfox, Catppuccin, Dracula, Tokyo Night, Nord, Gruvbox, and more
- **@file mentions** — Autocomplete file paths in your prompts
-  **Session management** — Persistent conversation history with search & delete
-  **Local memory** — Index your codebase for semantic search
-  **Git integration** — Status, diff, and commit tools
-  **Approval system** — Dangerous operations (bash, git commit) require confirmation
-  **Crash recovery** — Sessions survive unexpected exits
-  **Configuration persistence** — Theme, provider, and model settings saved to `~/.ryo/config.json`

---

## Quick Start

### One-liner install

**Option 1 — npm (recommended):**
```bash
npm install -g @ryo_cli/cli
ryo
```

**Option 2 — Shell (macOS / Linux):**
```bash
curl -fsSL https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.sh | sh
```

**Option 3 — PowerShell (Windows):**
```powershell
powershell -c "irm https://raw.githubusercontent.com/ayushman-X-ai/Ryo-Terminal/main/scripts/install.ps1 | iex"
```

After installation, just run:
```bash
ryo
```

### Manual download

Download the latest binary for your platform from the [Releases page](https://github.com/ayushman-X-ai/Ryo-Terminal/releases).

```bash
# macOS / Linux
chmod +x ryo
./ryo
```

### Keeping RYO updated

```bash
ryo update
```

Download the latest binary for your platform from the [Releases page](https://github.com/ayushman-X-ai/Ryo-Terminal/releases).

```bash
# macOS / Linux
chmod +x ryo
./ryo
```

### Build from source

```bash
git clone https://github.com/ayushman-X-ai/Ryo-Terminal.git
cd ryo-terminal
bun install
bun run build:binary
./ryo
```

### Requirements

- A terminal with 24-bit color and modern Unicode support
- [Ollama](https://ollama.com) (optional — works offline) or API keys for cloud providers

---

## Configuration

### Environment variables

RYO loads a `.env` file from the project root and supports these provider API keys:

| Variable | Provider |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic (Claude models) |
| `OPENAI_API_KEY` | OpenAI (GPT models) |
| `GEMINI_API_KEY` | Google Gemini |
| `OPENROUTER_API_KEY` | OpenRouter |

### Provider setup

Open the command menu with `/` and select **providers**, or run `/providers` to configure:

- **Ollama** — No API key needed. Works out of the box at `http://localhost:11434`
- **OpenAI** — Set `OPENAI_API_KEY` env var or configure in the providers dialog
- **Anthropic** — Set `ANTHROPIC_API_KEY` env var or configure in the providers dialog
- **Gemini** — Set `GEMINI_API_KEY` env var or configure in the providers dialog
- **OpenRouter** — Set `OPENROUTER_API_KEY` env var or configure in the providers dialog

### Persisted settings

Configuration is stored at `~/.ryo/config.json` and includes:

- Theme selection
- Default provider
- Default model
- Default mode (BUILD/PLAN)
- Per-provider settings (endpoint, API keys, model)

---

## Usage

### Commands

Type `/` to open the command menu, or type any of these directly:

| Command | Description |
|---|---|
| `/new` | Start a new conversation |
| `/agents` | Switch between BUILD and PLAN mode |
| `/models` | Select the AI model |
| `/sessions` | Browse and resume past sessions |
| `/theme` | Change the color theme |
| `/providers` | Configure AI providers |
| `/remember` | Index project files for semantic search |
| `/memory clear` | Clear all indexed local memory |
| `/shortcuts` | View keyboard shortcuts |
| `/exit` | Quit the application |

### Keyboard shortcuts

| Key | Action |
|---|---|
| `Tab` | Toggle between BUILD and PLAN mode |
| Type `@filename` | Trigger file mention autocomplete in the input bar |
| `Escape` | Cancel input or dismiss mentions |
| `↑` / `↓` | Navigate command/file mention menus |
| `Y` / `N` | Approve or deny dangerous operations |
| `Ctrl+C` | Clear current input (if non-empty) |

### File mentions

Type `@` followed by a filename or path to autocomplete files in your project directory:

```
@src/components/header.tsx
```

The mention menu shows matching files and folders, supports nested directories, and can recursively search for deeply nested files.

---

## Modes

### BUILD mode (default)

Full agentic access. The AI can:

-  Read, create, and edit files
-  Run shell commands
-  Search code with grep and glob
-  Check git status and diffs
-  Commit changes
-  Search local memory

### PLAN mode

Read-only planning. The AI can only:

-  Read files
-  List directories
-  Run glob searches
-  Grep file contents
-  Check git status and diffs
-  Search local memory

Switch modes with `Tab` or the `/agents` command.

---

## Supported Models

| Model | Provider | Input (per 1M tokens) | Output (per 1M tokens) |
|---|---|---|---|
| Claude Opus 4-6 | Anthropic | $5.00 | $25.00 |
| Claude Sonnet 4-6 | Anthropic | $3.00 | $15.00 |
| Claude Haiku 4-5 | Anthropic | $1.00 | $5.00 |
| GPT-5.4 | OpenAI | $2.50 | $15.00 |
| GPT-5.4-mini | OpenAI | $0.75 | $4.50 |
| GPT-5.4-nano | OpenAI | $0.20 | $1.25 |

Additional models are available through Ollama (local) and OpenRouter (multi-provider).

---

## Themes

RYO ships with **32 carefully crafted themes**:

| Theme | Vibe |
|---|---|
| Nightfox | Default — dark blue-teal |
| Catppuccin Mocha | Warm purple-brown |
| Catppuccin Frappe | Cool gray-purple |
| Dracula | Iconic purple-pink |
| Tokyo Night | Deep blue-purple |
| Nord | Frosty blue-gray |
| Monokai Pro | Yellow-purple |
| Gruvbox Dark | Retro warm |
| Solarized Dark | Scientific blue-green |
| Rosé Pine | Soft rose-pine |
| Kanagawa | Zen ink wash |
| Everforest Dark | Calm green |
| Hacker Terminal | Green-on-black |
| Synthwave | Retro neon |
| Minimal Dark | Clean slate |
| One Dark | Atom editor inspired |
| +18 more | |

Switch themes anytime with the `/theme` command.

---

## Architecture

```
ryo-terminal/
├── packages/
│   ├── cli/          # Terminal UI (React + OpenTUI)
│   ├── shared/       # Shared types, tool schemas, model config
│   ├── config/       # Configuration manager (~/.ryo/config.json)
│   ├── sessions/     # SQLite session persistence
│   ├── memory/       # Local semantic memory (LanceDB)
│   ├── providers/    # AI provider registry (Ollama, OpenAI, etc.)
│   └── server/       # (optional) Remote API server
├── package.json      # Root workspace config
└── tsconfig.json     # Shared TypeScript config
```

### Tech stack

- **Frontend**: [React](https://react.dev) + [OpenTUI](https://opentui.com) (terminal UI framework)
- **Runtime**: [Bun](https://bun.sh)
- **AI SDK**: [Vercel AI SDK](https://sdk.vercel.ai)
- **AI Providers**: @ai-sdk/openai, @ai-sdk/anthropic
- **Storage**: SQLite (via better-sqlite3/bun:sqlite), LanceDB (memory)
- **Validation**: [Zod](https://zod.dev)
- **Testing**: [Bun test](https://bun.sh/docs/cli/test)

---

## Development

```bash
# Install dependencies
bun install

# Run in development mode (with hot reload)
bun run dev

# Build for production
bun run build          # Bundles to dist/
bun run build:binary   # Compiles standalone binary (ryo/ryo.exe)

# Run tests
bun test               # 106+ tests, 0 failures expected
bun test --watch       # Watch mode
```

### Binary size

The standalone binary is ~208 MB (Bun-compiled with all dependencies). It requires no external runtime — just download and run.

---

## Crash Recovery

RYO Terminal includes automatic crash recovery:

- **Session persistence** — Conversations are saved to SQLite in real-time
- **Auto-restore** — On restart, previous sessions are available in the sessions list
- **Error boundaries** — Individual rendering errors are caught without crashing the app
- **Global signal handlers** — SIGTERM, SIGINT, and uncaught exceptions trigger graceful shutdown

---

## License

MIT — see [LICENSE](./LICENSE) for details.
