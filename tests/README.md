# Clank Test Suite

Centralized test files for the Clank agent gateway.

## Quick Start

```bash
# Run all tests
make -C tests test-all

# Or from project root
npm test
```

## Available Tests

| Command | What it tests | Needs API Key? |
|---------|--------------|----------------|
| `make test-agent` | Agent instantiation + inference query | ✅ `OPENAI_API_KEY` |
| `make test-cli` | CLI smoke test (agent + tool loading) | ✅ `OPENAI_API_KEY` |
| `make test-discord` | Discord adapter module loading | ❌ |
| `make test-tools-core` | Core tools smoke test (cli/cron/gateway/applescript) | ❌ |
| `make test-tools` | Optional tools smoke test (weather/polymarket) | ❌ |
| `make test-dist` | Compiled `dist/` build validation | ✅ `OPENAI_API_KEY` |
| `make test-lint` | ESLint on `src/` | ❌ |
| `make test-tsc` | TypeScript type-check (`tsc --noEmit`) | ❌ |
| `make test-build` | All build tests (lint + tsc + dist) | ✅ `OPENAI_API_KEY` |
| `make test-all` | Everything | ✅ `OPENAI_API_KEY` |

## Directory Structure

```
tests/
├── README.md          ← You are here
├── Makefile           ← Test runner
├── agent/
│   └── test-agent.ts  ← Agent connectivity & inference
├── build/
│   ├── test-dist.js   ← Dist build validation
│   ├── test-lint.js   ← ESLint runner
│   └── test-tsc.cjs   ← TypeScript type-check
├── cli/
│   └── test-cli.ts    ← CLI smoke test
├── tools/
│   ├── test-tools-core.ts     ← Core tools smoke test
│   └── test-tools-optional.ts ← Optional tools smoke test
└── discord/
    └── test-discord.ts ← Discord adapter smoke test
```

## Prerequisites

- **Node.js** 18+ with `tsx` installed (`npx tsx`)
- **`.env`** file at project root with `OPENAI_API_KEY` (for agent tests)
- **`npm run build`** must succeed before running `test-dist`

## Coverage Gaps (TODO)

These areas don't have tests yet and should be added:

- [ ] WhatsApp adapter integration
- [ ] Telegram adapter integration
- [ ] Signal adapter integration
- [ ] iMessage adapter integration
- [ ] Memory manager (MemoryManager)
- [x] Tool execution (cron, gateway, applescript, cli tools)
- [x] Optional tools smoke tests (weather, polymarket)
- [ ] Gateway HTTP server
- [ ] Session management
