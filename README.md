<p align="center">
  <h1 align="center">Clank</h1>
</p>

<p align="center">
  A highly modular, autonomous AI agent framework designed for terminal and cross-platform messaging integration. Powered by the Vercel AI SDK, Clank supports complex personas, persistent memory, CRON scheduling, and pluggable optional tools like Polymarket and Composio integrations.
</p>

---

## Table of Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Identity System](#identity-system)
- [Messaging Platforms](#messaging-platforms)
- [Tools & Integrations](#tools--integrations)
- [Directory Structure](#directory-structure)

---

## Features

- **Vercel AI SDK:** Uses modern underlying architecture supporting Anthropic (Claude 3.5 Sonnet, Haiku) and OpenAI (GPT-4o, etc).
- **Identity System:** Swap out personas completely by changing one environment variable. Give your agent distinct life goals, communication styles, and specialized capabilities.
- **Cross-Platform Messaging:** Connects natively to Discord, WhatsApp (via QR code), Telegram, Signal, and iMessage.
- **Persistent Memory:** Uses long-term and daily logging memory files in your workspace for cross-session continuity.
- **Advanced Tools:** Full CLI capabilities (Read, Write, Bash, Glob, Grep) bounded by the workspace.
- **Optional Pluggable Tools:** Dynamically load tools like Weather APIs or Polymarket EV trading based on environment configurations.
- **CRON Scheduling:** The agent can set future reminders and trigger itself at precise intervals.

---

## Requirements

- Node.js 18+
- TypeScript / tsx installed
- At least one LLM API key (`OPENAI_API_KEY` or `ANTHROPIC_API_KEY`)

---

## Installation

### 1. Clone and install dependencies

```bash
git clone <repo-url> clank
cd clank
npm install
```

### 2. Configure Environment

Copy the example configuration to your `.env` file:

```bash
cp .env.example .env
```

Edit your `.env` file to add your API keys. Add at least one of the following:

```properties
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
```

---

## Quick Start
You don't need to connect messaging platforms to test your agent. You can run the interactive CLI directly!

```bash
npm start
```

This launches the gateway interactive menu:
```
1) Terminal chat              — talk to the assistant locally (acts as Thin Client if Gateway is up)
2) Start Server (Foreground)  — run the messaging gateway for Discord/WhatsApp inside this terminal
3) Start Server (Background)  — spawn the daemon in the background
4) Setup adapters             — configure messaging platforms
...
```

To jump directly into terminal chat, you can run:
```bash
npm run cli chat
```
*Note: If the Gateway server is already running in the background, `clank chat` automatically connects to it over HTTP (Thin Client mode), ensuring only one single AI agent instance is orchestrating the workspace.*

---

## Blueprint & Web Onboarding Architecture

Clank replaces the traditional "system prompt block" with a modular Blueprint template system and a beautiful Web-based Onboarding UI.

1. **Blueprints (`src/blueprints/`)**: You define core agent archetypes here (e.g. `clank`, `sage`, `clank28`). Blueprints contain raw `persona.md` files equipped with Mustache template variables (`{{variable}}`), along with an `onboarding.json` form schema.
2. **Web Setup (`http://localhost:4096`)**: When you boot the gateway for the first time, or if no identity exists, it hosts an Onboarding server. Visit the URL to visually configure your API keys, Polymarket keys, and custom prompt settings.
3. **Identities (`data/identities/<name>`)**: Upon submitting the web form, the Gateway clones the blueprint, evaluates all template variables cleanly, encrypts keys, and drops the live config into this active data folder.

All adapters read directly from the generated active Identity!

---

## Messaging Platforms

### Discord
Set `DISCORD_BOT_TOKEN` in `.env`. The bot will connect automatically when `Start gateway` is selected. Set `DISCORD_ALLOWED_DMS` or `DISCORD_ALLOWED_GROUPS` to control who can talk to it.

### WhatsApp
Enable in config menu. No API token required—start the gateway and scan the QR code printed to the terminal using WhatsApp > Linked Devices.

### Telegram
Message `@BotFather` on Telegram, create a new bot, and paste the token into `TELEGRAM_BOT_TOKEN` inside your `.env`.

---

## Tools & Integrations

Clank comes with built-in core tooling, and optional plugins.

### Core Tools (`src/tools/`)
- **CLI Tools:** `cli_read`, `cli_write`, `cli_edit`, `cli_bash`, `cli_glob`, `cli_grep` allow the agent to manage files and execute code inside the isolated workspace (`~/clank` by default).
- **Gateway Tools:** Send asynchronous messages, send images, use Composio actions.
- **Memory Tools:** Reading schemas and recording memories.
- **CRON Tools:** Scheduling future tasks.

### Optional Tools (`src/tools/optional/`)
You can opt-in to specialized agent functionality to keep your core agent lightweight.

The preferred way to configure these tools is via an identity-specific `config.json` file inside the identity folder (e.g. `src/prompts/identities/clank28/config.json`). This allows you to give different toolsets to different personas. 

Example `config.json`:
```json
{
  "optionalTools": {
    "weather": {
      "enabled": true
    },
    "polymarket": {
      "enabled": true,
      "privateKey": "$POLYMARKET_PK"
    }
  }
}
```
*Note: Values starting with `$` will be dynamically read from `process.env.*` when loaded.*

If no identity-specific configuration is found, Clank falls back to global `.env` options (`ENABLE_WEATHER_TOOL=true`, `ENABLE_POLYMARKET_TOOL=true`, etc).

- **Weather API:** Basic demonstration of a `fetch` wrapper.
- **Polymarket CLOB Client:** Allows the agent to fetch markets, read orderbooks, check portfolios, and place actual trades. Ensure you only load this on an identity (like `clank28`) primed for trading!

### Composio Tools
For 500+ standard app integrations (Google Auth, GitHub, Linear, etc.), provide a `COMPOSIO_API_KEY`. If the key is missing, Clank gracefully disables Composio tool injection without crashing.

---

## Directory Structure

```text
src/
├── adapters/          # Integrations for Discord, WhatsApp, Telegram, etc.
├── admin/             # Static HTML/CSS for the setup UI & Dashboard
├── agent/             # Core AIAgent class unifying tools, prompt building, and routing
├── blueprints/        # The base templates for personalities with JSON schemas
├── commands/          # Interactive CLI menu handler
├── memory/            # Manager for long-term state
├── tools/             # Built-in & Optional Tools (CLI, Composio, Polymarket)
├── cli.ts             # CLI entry (also acts as Thin Client chat over HTTP)
├── config.ts          # Core application configuration
└── gateway.ts         # Server daemon coordinating HTTP, onboarding, and messaging
data/
└── identities/        # Live, instantiated agent configurations generated through the Web UI
```
