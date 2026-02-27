#!/usr/bin/env node

import 'dotenv/config';
import menuHelpers from './cli/helpers.js';
import Menu from './cli/menu.js';
import { createSetupWizard } from './cli/setup.js';
import { createChatHandlers } from './cli/chat.js';
import { createConfigHandlers } from './cli/config-view.js';
import {
    getConfiguredProvider as getProviderFromRuntime,
    updatePlatformConfig,
    updateRuntimeConfig,
} from './cli/runtime-config.js';
import {
    isGatewayRunning as isGatewayRunningProcess,
    startGateway as startGatewayProcess,
    startGatewayBackground as startGatewayBackgroundProcess,
    stopGateway as stopGatewayProcess,
} from './cli/gateway-process.js';
import { dirnameFromMetaUrl } from './common/paths.js';

const __dirname = dirnameFromMetaUrl(import.meta.url);

async function getConfiguredProvider(): Promise<string> {
    return getProviderFromRuntime('openai');
}

async function updateConfig(platform: string, updates: Record<string, any>): Promise<void> {
    updatePlatformConfig(platform as any, updates);
}

async function updateConfigFull(platform: string, updates: Record<string, any>): Promise<void> {
    updatePlatformConfig(platform as any, updates);
}

async function isGatewayRunning(): Promise<boolean> {
    return isGatewayRunningProcess();
}

async function startGateway(): Promise<void> {
    return startGatewayProcess();
}

async function startGatewayBackground(): Promise<void> {
    return startGatewayBackgroundProcess();
}

async function stopGateway(): Promise<void> {
    return stopGatewayProcess();
}

const setupWizard = createSetupWizard({
    backToMenu: mainMenu,
    updateConfig,
    updateConfigFull,
    appDir: __dirname,
});

const { terminalChat } = createChatHandlers({
    isGatewayRunning,
    getConfiguredProvider,
});

const { changeProvider, showConfig, testConnection } = createConfigHandlers({
    appDir: __dirname,
    backToMenu: mainMenu,
    getConfiguredProvider,
    getRuntimeProvider: () => getProviderFromRuntime('openai'),
    setRuntimeProvider: provider => {
        updateRuntimeConfig({ agent: { provider } });
    },
});

const menu = new Menu(
    {
        chat: terminalChat,
        gateway: startGateway,
        gatewayBackground: startGatewayBackground,
        stop: stopGateway,
        setup: setupWizard,
        showConfig,
        test: testConnection,
        provider: changeProvider,
    },
    {
        printHeader: () => menuHelpers.printHeader(),
        getProvider: getConfiguredProvider,
    }
);

async function mainMenu(): Promise<void> {
    return menu.show();
}

// Entry Point:
async function run(): Promise<void> {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        await mainMenu();
        return;
    }

    const command = args[0];
    switch (command) {
        case 'chat':
            await terminalChat();
            return;
        case 'start':
            await startGateway();
            return;
        case 'gateway-bg':
            await startGatewayBackground();
            return;
        case 'stop':
            await stopGateway();
            process.exit(0);
            return;
        case 'setup':
            await setupWizard();
            process.exit(0);
            return;
        case 'config':
            await showConfig();
            process.exit(0);
            return;
        case 'help':
        case '--help':
        case '-h':
            await menuHelpers.printHeader();
            console.log('Commands:\n  chat, start, setup, config, help\nRun without arguments for interactive UI.');
            return;
        default:
            console.log(`Unknown command: ${command}\nRun "clank help" for usage.`);
            process.exit(1);
    }
}

run().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
