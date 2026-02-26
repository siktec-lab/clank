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
1) Terminal chat      — talk to the assistant locally via terminal
2) Start gateway      — run the messaging gateway for Discord/WhatsApp
3) Setup adapters     — configure messaging platforms
4) Show current config
5) Test connection
6) Change provider
7) Exit
```

To jump directly into terminal chat, you can run:
```bash
npm run cli chat
```

---

## Configuration

All core settings live in `src/config.ts` and pull values from your `.env` file. You can configure:
- The active AI provider (`openai` vs `anthropic`)
- Allowed user IDs and group IDs for messaging platforms (preventing spam)
- Optional Tool feature flags

---

## Identity System

Clank replaces the traditional "system prompt block" with a complex, modular identity builder. You can define new agents by creating a folder in `src/prompts/identities/<name>`.

Each identity folder contains these files:
1. `persona.md` - Who the agent is and what they specialize in.
2. `life-goals.md` - Core motivations governing their autonomous decisions.
3. `style.md` - Tone, formatting rules, and vibe.
4. `config.json` - (Optional) Identitity-specific tool configurations (e.g., Polymarket, Weather). Supports '$VAR_NAME' notation to map to environment variables.

Toggle identities using the `.env` variable:
```properties
AGENT_IDENTITY=clank28
```
*Current default identities include `clank` (general assistant), `sage` (slow, methodical advisor), and `clank28` (energetic high-EV Polymarket trader).*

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
├── agent/             # Core AIAgent class unifying tools, prompt building, and routing
├── commands/          # Interactive CLI menu handler
├── memory/            # Manager for long-term state
├── prompts/           # The Identity System and shared Tool Prompts
│   ├── identities/    # persona.md, life-goals.md, style.md configurations
│   └── parts/         # Modular system prompts injectables (memory.md, cron.md)
├── providers/         # Vercel AI SDK initialization (Anthropic, OpenAI)
├── tools/             # Built-in Tools
│   └── optional/      # Opt-in specialized tools (Weather, Polymarket)
├── types/             # TypeScript interfaces
├── cli.ts             # CLI entry
├── config.ts          # Core application configuration
└── gateway.ts         # Platform adapter coordinator
```
