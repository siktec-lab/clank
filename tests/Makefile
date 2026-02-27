# ─────────────────────────────────────────────────────────────
# Clank Test Suite — Makefile
# Run from project root: make -C tests <target>
# Or from tests/: make <target>
# ─────────────────────────────────────────────────────────────

# Force cmd.exe on Windows so npx/node resolve correctly
ifdef OS
  SHELL := cmd.exe
  .SHELLFLAGS := /c
endif

ROOT := ..

# ── Individual Tests ─────────────────────────────────────────

.PHONY: test-agent
test-agent: ## Agent connectivity & inference test
	@echo ---- Agent Connectivity Test ----
	cd $(ROOT) && npx tsx tests/agent/test-agent.ts

.PHONY: test-cli
test-cli: ## CLI smoke test
	@echo ---- CLI Smoke Test ----
	cd $(ROOT) && npx tsx tests/cli/test-cli.ts

.PHONY: test-discord
test-discord: ## Discord adapter smoke test
	@echo ---- Discord Adapter Test ----
	cd $(ROOT) && npx tsx tests/discord/test-discord.ts

.PHONY: test-tools-core
test-tools-core: ## Core tools smoke test (cli/cron/gateway/applescript)
	@echo ---- Core Tools Smoke Test ----
	cd $(ROOT) && npx tsx tests/tools/test-tools-core.ts

.PHONY: test-tools
test-tools: ## Optional tools smoke test (weather/polymarket)
	@echo ---- Optional Tools Smoke Test ----
	cd $(ROOT) && npx tsx tests/tools/test-tools-optional.ts

.PHONY: test-dist
test-dist: ## Dist build validation (requires npm run build first)
	@echo ---- Dist Build Validation ----
	cd $(ROOT) && node tests/build/test-dist.js

.PHONY: test-lint
test-lint: ## ESLint validation
	@echo ---- ESLint Validation ----
	cd $(ROOT) && node tests/build/test-lint.js

.PHONY: test-tsc
test-tsc: ## TypeScript type-check
	@echo ---- TypeScript Type-Check ----
	cd $(ROOT) && node tests/build/test-tsc.cjs

# ── Grouped Tests ────────────────────────────────────────────

.PHONY: test-build
test-build: test-lint test-tsc test-dist ## All build validation tests

.PHONY: test-all
test-all: test-tsc test-lint test-agent test-cli test-discord test-tools-core test-tools ## All tests

# ── Help ─────────────────────────────────────────────────────

.PHONY: help
help: ## Show available targets
	@echo.
	@echo   Clank Test Suite
	@echo   ================
	@echo.
	@echo   test-agent     Agent connectivity and inference test
	@echo   test-cli       CLI smoke test
	@echo   test-discord   Discord adapter smoke test
	@echo   test-tools-core Core tools smoke test
	@echo   test-tools     Optional tools smoke test
	@echo   test-dist      Dist build validation
	@echo   test-lint      ESLint validation
	@echo   test-tsc       TypeScript type-check
	@echo   test-build     All build tests (lint + tsc + dist)
	@echo   test-all       Run all tests
	@echo.

.DEFAULT_GOAL := help
