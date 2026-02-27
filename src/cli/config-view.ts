import { existsSync } from 'fs';
import path from 'path';
import * as p from '@clack/prompts';
import pc from 'picocolors';

type ConfigViewDeps = {
    appDir: string
    backToMenu: () => Promise<void>
    getConfiguredProvider: () => Promise<string>
    getRuntimeProvider: () => string
    setRuntimeProvider: (provider: string) => void
}

async function changeProvider(deps: ConfigViewDeps): Promise<void> {
    const currentProvider = await deps.getConfiguredProvider();
    const newProvider = await p.select({
        message: `Change Provider (Current: ${currentProvider})`,
        options: [
            { value: 'openai', label: '1) OpenAI (GPT-4o)' },
            { value: 'anthropic', label: '2) Anthropic (Claude)' }
        ]
    });

    if (p.isCancel(newProvider)) {
        await deps.backToMenu();
        return;
    }

    if (newProvider !== currentProvider) {
        try {
            deps.setRuntimeProvider(newProvider as string);
            p.log.success(`Provider changed to: ${newProvider}`);
        } catch (err: any) {
            p.log.error('Failed to update config: ' + err.message);
        }
    }

    await deps.backToMenu();
}

async function showConfig(deps: ConfigViewDeps): Promise<void> {
    p.log.info(pc.yellow('📋 Current Configuration:'));
    try {
        const runtimeProvider = deps.getRuntimeProvider();
        p.log.message(`  Provider: ${pc.cyan(runtimeProvider)}`);
        const mod = await import('../config.js');
        const config = mod.default;
        p.log.message(`  WhatsApp: ${config.whatsapp?.enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`);
        p.log.message(`  Telegram: ${config.telegram?.enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`);
        p.log.message(`  Signal: ${config.signal?.enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`);
        p.log.message(`  iMessage: ${config.imessage?.enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`);
        p.log.message(`  Discord: ${config.discord?.enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`);
    } catch (err: any) {
        p.log.error('Could not read config: ' + err.message);
    }
}

async function testConnection(deps: ConfigViewDeps): Promise<void> {
    p.log.info(pc.cyan('🔍 Testing Connections...'));
    const waAuthPath = path.join(deps.appDir, 'auth_whatsapp');
    p.log.step(`WhatsApp: ${existsSync(waAuthPath) ? pc.green('✅ Auth folder exists') : pc.yellow('⚠️ Not authenticated yet')}`);

    try {
        const config = await import('../config.js');
        p.log.step(`Telegram: ${config.default.telegram?.token ? pc.green('✅ Token configured') : pc.yellow('⚠️ No token configured')}`);
        p.log.step(`Signal: ${config.default.signal?.phoneNumber ? pc.green('✅ Phone configured') : pc.yellow('⚠️ No phone configured')}`);
    } catch (err: any) {
        p.log.error('Could not load config: ' + err.message);
    }

    await p.text({ message: 'Press Enter to continue', initialValue: '' });
    await deps.backToMenu();
}

export function createConfigHandlers(deps: ConfigViewDeps): {
    changeProvider: () => Promise<void>
    showConfig: () => Promise<void>
    testConnection: () => Promise<void>
} {
    return {
        changeProvider: () => changeProvider(deps),
        showConfig: () => showConfig(deps),
        testConnection: () => testConnection(deps),
    };
}
