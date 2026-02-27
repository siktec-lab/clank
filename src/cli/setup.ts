import { existsSync } from 'fs';
import path from 'path';
import * as p from '@clack/prompts';
import pc from 'picocolors';
import { parseCsvList } from '../common/text.js';
import {
    WHATSAPP_SETUP_AUTH_TIMEOUT_MS,
    WHATSAPP_SETUP_POLL_INTERVAL_MS,
} from '../common/time.js';

type SetupDeps = {
    backToMenu: () => Promise<void>
    updateConfig: (platform: string, updates: Record<string, any>) => Promise<void>
    updateConfigFull: (platform: string, updates: Record<string, any>) => Promise<void>
    appDir: string
}

class SetupWizard {
    deps: SetupDeps;

    constructor(deps: SetupDeps) {
        this.deps = deps;
    }

    async run(): Promise<void> {
        const choice = await p.select({
            message: 'Which adapter would you like to configure?',
            options: [
                { value: 'whatsapp', label: '1) WhatsApp (scan QR code)' },
                { value: 'telegram', label: '2) Telegram (bot token)' },
                { value: 'signal', label: '3) Signal (signal-cli)' },
                { value: 'imessage', label: '4) iMessage (macOS only)' },
                { value: 'back', label: '5) Back to main menu' }
            ]
        });

        if (p.isCancel(choice) || choice === 'back') {
            await this.deps.backToMenu();
            return;
        }

        switch (choice) {
            case 'whatsapp':
                await this.setupWhatsApp();
                break;
            case 'telegram':
                await this.setupTelegram();
                break;
            case 'signal':
                await this.setupSignal();
                break;
            case 'imessage':
                await this.setupiMessage();
                break;
        }

        await this.run();
    }

    async setupWhatsApp(): Promise<void> {
        p.log.info(pc.cyan('📱 WhatsApp Setup'));
        const waAuthPath = path.join(this.deps.appDir, 'auth_whatsapp');

        if (existsSync(waAuthPath)) {
            p.log.success('WhatsApp is already authenticated!');
            const reauth = await p.confirm({ message: 'Re-authenticate (scan new QR)?' });
            if (reauth) {
                const fs = await import('fs');
                fs.rmSync(waAuthPath, { recursive: true, force: true });
            } else {
                await this.deps.updateConfig('whatsapp', { enabled: true });
                p.log.success('WhatsApp enabled!');
                return;
            }
        }

        const enable = await p.confirm({ message: 'Enable and authenticate WhatsApp now?' });
        if (!enable) {
            await this.deps.updateConfig('whatsapp', { enabled: false });
            p.log.info('WhatsApp disabled.');
            return;
        }

        p.log.info('Starting WhatsApp authentication. A QR code will appear below.');
        const spinner = p.spinner();
        spinner.start('Connecting...');

        try {
            const { default: WhatsAppAdapter } = await import('../adapters/whatsapp.js');
            const adapter = new WhatsAppAdapter({
                enabled: true,
                allowedDMs: ['*'],
                allowedGroups: [],
                respondToMentionsOnly: true,
            });

            await new Promise<void>((resolve, reject) => {
                let connected = false;
                let timeout: NodeJS.Timeout | null = null;

                const checkConnection = setInterval(() => {
                    if (adapter.sock?.user?.id) {
                        connected = true;
                        clearInterval(checkConnection);
                        if (timeout) clearTimeout(timeout);
                        resolve();
                    }
                }, WHATSAPP_SETUP_POLL_INTERVAL_MS);

                adapter.start().catch(reject);
                timeout = setTimeout(() => {
                    clearInterval(checkConnection);
                    if (!connected) {
                        adapter.stop().catch(() => {});
                        reject(new Error('Authentication timed out. Please try again.'));
                    }
                }, WHATSAPP_SETUP_AUTH_TIMEOUT_MS);
            });

            spinner.stop('WhatsApp authenticated successfully!');
            await adapter.stop();

            const groupChoice = await p.select({
                message: 'Group Message Settings:',
                options: [
                    { value: 'all', label: '1) Respond in all groups (when @mentioned)' },
                    { value: 'dms', label: '2) DMs only (ignore all groups)' },
                    { value: 'specific', label: '3) Specific groups only' }
                ]
            });

            let allowedGroups: string[] = [];
            if (groupChoice === 'all') {
                allowedGroups = ['*'];
                p.log.success('Will respond in all groups when @mentioned');
            } else if (groupChoice === 'specific') {
                const groups = await p.text({ message: 'Enter group JIDs (comma-separated):' });
                if (!p.isCancel(groups)) {
                    allowedGroups = parseCsvList(groups as string);
                }
                p.log.success(`Will respond in ${allowedGroups.length} specific group(s)`);
            } else {
                p.log.success('DMs only - groups disabled');
            }
            await this.deps.updateConfigFull('whatsapp', { enabled: true, allowedGroups });
        } catch (err: any) {
            spinner.stop('Authentication failed: ' + err.message);
        }
    }

    async setupTelegram(): Promise<void> {
        p.log.info(pc.blue('🤖 Telegram Setup'));
        const enable = await p.confirm({ message: 'Enable Telegram adapter?' });
        if (enable) {
            const token = await p.text({ message: 'Enter your bot token:' });
            if (!p.isCancel(token) && token.trim()) {
                await this.deps.updateConfig('telegram', { enabled: true, token: token.trim() });
                p.log.success('Telegram configured!');
            } else {
                p.log.warn('No token provided, Telegram not enabled.');
            }
        } else {
            await this.deps.updateConfig('telegram', { enabled: false });
            p.log.info('Telegram disabled.');
        }
    }

    async setupSignal(): Promise<void> {
        p.log.info(pc.cyan('🔒 Signal Setup'));
        const enable = await p.confirm({ message: 'Enable Signal adapter?' });
        if (enable) {
            const phone = await p.text({ message: 'Enter your Signal phone number (e.g., +1234567890):' });
            const cliPath = await p.text({ message: 'Path to signal-cli (press Enter for default):', initialValue: 'signal-cli' });
            if (!p.isCancel(phone) && phone.trim()) {
                await this.deps.updateConfig('signal', {
                    enabled: true,
                    phoneNumber: phone.trim(),
                    signalCliPath: p.isCancel(cliPath) || !cliPath.trim() ? 'signal-cli' : cliPath.trim(),
                });
                p.log.success('Signal configured!');
            }
        } else {
            await this.deps.updateConfig('signal', { enabled: false });
        }
    }

    async setupiMessage(): Promise<void> {
        p.log.info(pc.yellow('💬 iMessage Setup (macOS only)'));
        const enable = await p.confirm({ message: 'Enable iMessage adapter?' });
        if (enable) {
            await this.deps.updateConfig('imessage', { enabled: true });
            p.log.success('iMessage enabled!');
        } else {
            await this.deps.updateConfig('imessage', { enabled: false });
        }
    }
}

export function createSetupWizard(deps: SetupDeps): () => Promise<void> {
    const wizard = new SetupWizard(deps);
    return () => wizard.run();
}
