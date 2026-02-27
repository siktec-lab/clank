import 'dotenv/config';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';
import config from './config.js';
import WhatsAppAdapter from './adapters/whatsapp.js';
import iMessageAdapter from './adapters/imessage.js';
import TelegramAdapter from './adapters/telegram.js';
import SignalAdapter from './adapters/signal.js';
import DiscordAdapter from './adapters/discord.js';
import SessionManager from './sessions/manager.js';
import AgentRunner from './agent/runner.js';
import CommandHandler from './commands/handler.js';
import { Composio } from '@composio/core';
import { ChatAdapter } from './types/index.js';
import * as p from '@clack/prompts';
import pc from 'picocolors';

/**
 * Clank Gateway - Routes messages between messaging platforms and Claude agent
 */
class Gateway {
    sessionManager: SessionManager;
    agentRunner: AgentRunner;
    commandHandler: CommandHandler;
    adapters: Map<string, any>;
    pendingApprovals: Map<string, { resolve: (val: string | null) => void, timeout: NodeJS.Timeout }>;
    composio: Composio;
    composioSession: any;
    mcpServers: any;
    httpServer?: http.Server;

    constructor() {
        this.sessionManager = new SessionManager();
        this.agentRunner = new AgentRunner(this.sessionManager, {
            maxTurns: config.agent?.maxTurns || 50,
            provider: config.agent?.provider || 'openai',
            workspace: config.agent?.workspace || '~/clank',
            permissionMode: 'bypassPermissions',
            identity: config.agent?.identity || 'clank28',
        });
        this.commandHandler = new CommandHandler(this);
        this.adapters = new Map();
        this.pendingApprovals = new Map(); // chatId -> { resolve, timeout }
        if (process.env.COMPOSIO_API_KEY) {
            this.composio = new Composio();
        } else {
            p.log.warn('COMPOSIO_API_KEY not found. Composio tools disabled.');
            this.composio = null as any;
        }
        this.composioSession = null;
        this.mcpServers = {};
        this.setupQueueMonitoring();
        this.setupAgentMonitoring();
        this.setupCronExecution();
    }

    async initMcpServers(): Promise<void> {
        if (!this.composio) {
            p.log.warn('Composio Disabled (no API key)');
            return;
        }

        const userId = config.agentId || 'clank-user';
        p.log.step('Composio initializing session for: ' + userId);
        try {
            this.composioSession = await this.composio.create(userId);
            this.mcpServers.composio = {
                type: 'http',
                url: this.composioSession.mcp.url,
                headers: this.composioSession.mcp.headers
            };
            p.log.success('Composio session ready');
        } catch (err: any) {
            p.log.error('Composio failed to initialize: ' + err.message);
        }

    }

    setupQueueMonitoring(): void {
        this.agentRunner.on('queued', ({ runId: _runId, sessionKey: _sessionKey, position, queueLength }: any) => {
            if (position > 0) {
                console.log(`[Queue] 📥 Queued: position ${position + 1}, ${queueLength} pending`);
            }
        });

        this.agentRunner.on('processing', ({ runId: _runId, waitTimeMs, remainingInQueue }: any) => {
            if (waitTimeMs > 100) {
                console.log(`[Queue] ⚙️  Processing (waited ${Math.round(waitTimeMs)}ms, ${remainingInQueue} remaining)`);
            }
        });

        this.agentRunner.on('completed', ({ runId: _runId, processingTimeMs }: any) => {
            console.log(`[Queue] ✓ Completed in ${Math.round(processingTimeMs)}ms`);
        });

        this.agentRunner.on('failed', ({ runId: _runId, error }: any) => {
            console.log(`[Queue] ✗ Failed: ${error}`);
        });
    }

    setupAgentMonitoring(): void {
        this.agentRunner.on('agent:tool', ({ sessionKey: _sessionKey, name }: any) => {
            console.log(`[Agent] 🔧 Using tool: ${name}`);
        });
    }

    setupCronExecution(): void {
    // Handle cron job execution - send scheduled messages or invoke agent
        this.agentRunner.agent.cronScheduler.on('execute', async ({ jobId, platform, chatId, sessionKey, message, invokeAgent }: any) => {
            console.log(`[Cron] ⏰ Executing job ${jobId}${invokeAgent ? ' (invoking agent)' : ''}`);

            const adapter = this.adapters.get(platform);
            if (!adapter) {
                console.error(`[Cron] No adapter for platform: ${platform}`);
                return;
            }

            try {
                if (invokeAgent) {
                    // Run the agent with the message and send the response
                    console.log(`[Cron] Invoking agent with: ${message}`);
                    const response = await this.agentRunner.agent.runAndCollect({
                        message,
                        sessionKey: sessionKey || `cron:${jobId}`,
                        platform,
                        chatId,
                        mcpServers: this.mcpServers
                    });

                    if (response) {
                        await adapter.sendMessage(chatId, response);
                        console.log(`[Cron] Agent response sent for job ${jobId}`);
                    }
                } else {
                    // Just send the message directly
                    await adapter.sendMessage(chatId, message);
                    console.log(`[Cron] Message sent for job ${jobId}`);
                }
            } catch (err: any) {
                console.error(`[Cron] Failed to execute job:`, err.message);
            }
        });
    }

    /**
   * Send a message and wait for the user's reply.
   * Used for tool approval prompts and clarifying questions.
   */
    waitForApproval(chatId: string, adapter: ChatAdapter, message: string, timeoutMs = 120000): Promise<string | null> {
    // Clear any existing pending approval for this chat
        const existing = this.pendingApprovals.get(chatId);
        if (existing) {
            clearTimeout(existing.timeout);
            existing.resolve(null);
        }

        return new Promise(async (resolve) => {
            const timeout = setTimeout(() => {
                this.pendingApprovals.delete(chatId);
                resolve(null); // Timeout = no response
            }, timeoutMs);

            this.pendingApprovals.set(chatId, { resolve, timeout });

            try {
                await adapter.sendMessage(chatId, message);
            } catch (err: any) {
                console.error('[Gateway] Failed to send approval prompt:', err.message);
                clearTimeout(timeout);
                this.pendingApprovals.delete(chatId);
                resolve(null);
            }
        });
    }

    async start(): Promise<void> {

        const { existsSync, readdirSync } = fs;
        const identitiesDir = path.join(process.cwd(), 'data', 'identities');

        // Check if there is an active identity:
        let hasActiveIdentity = false;
        if (existsSync(identitiesDir)) {
            const dirs = readdirSync(identitiesDir, { withFileTypes: true })
                .filter(d => d.isDirectory());
            if (dirs.length > 0) hasActiveIdentity = true;
        }

        // If no active identity, start in onboarding mode:
        if (!hasActiveIdentity) {
            p.log.warn('No active identity found. Clank is entering Onboarding Mode.');
            const port = process.env.PORT || 4096;
            p.note(`Visit ${pc.cyan(`http://localhost:${port}`)} to configure your agent.`, 'Setup Required');
            this.startHttpServer(true); // Start in onboarding mode
            return;
        }

        p.log.info(pc.cyan(`\n🔌 Gateway Engine Active [${config.agentId}]`));

        // Log platform security settings:
        const { PLATFORM_NAMES } = await import('./common/platforms.js');
        for (const plat of PLATFORM_NAMES) {
            const platConfig = (config as any)[plat];
            if (!platConfig?.enabled) continue;
            const dms = platConfig.allowedDMs?.length ? platConfig.allowedDMs.join(', ') : 'NONE';
            const groups = platConfig.allowedGroups?.length ? platConfig.allowedGroups.join(', ') : 'NONE';
            p.log.step(`[Security] ${plat}: DMs=${dms} | Groups=${groups}`);
        }

        // Initialize MCP servers:
        await this.initMcpServers();
        this.agentRunner.setMcpServers(this.mcpServers);

        // Pre-initialize provider (connect/start server before messages arrive)
        if (this.agentRunner.agent.provider.initialize) {
            try {
                await this.agentRunner.agent.provider.initialize();
                p.log.success('[Provider] Engine heated up');
            } catch (err: any) {
                p.log.error(`[Provider] Init failed: ${err.message}`);
            }
        }

        // Set gateway pointer to agent:
        this.agentRunner.agent.gateway = this;

        // Initialize WhatsApp adapter
        if (config.whatsapp.enabled) {
            p.log.step('[Gateway] Spinning up WhatsApp adapter...');
            const whatsapp = new WhatsAppAdapter(config.whatsapp);
            this.setupAdapter(whatsapp, 'whatsapp', config.whatsapp);
            this.adapters.set('whatsapp', whatsapp);

            try {
                await whatsapp.start();
            } catch (err: any) {
                p.log.error(`[Gateway] WhatsApp adapter failed: ${err.message}`);
            }
        }

        // Initialize iMessage adapter
        if (config.imessage.enabled) {
            p.log.step('[Gateway] Spinning up iMessage adapter...');
            const imessage = new iMessageAdapter(config.imessage);
            this.setupAdapter(imessage, 'imessage', config.imessage);
            this.adapters.set('imessage', imessage);

            try {
                await imessage.start();
            } catch (err: any) {
                p.log.error(`[Gateway] iMessage adapter failed: ${err.message}`);
            }
        }

        // Initialize Telegram adapter
        if (config.telegram?.enabled) {
            p.log.step('[Gateway] Spinning up Telegram adapter...');
            const telegram = new TelegramAdapter(config.telegram);
            this.setupAdapter(telegram, 'telegram', config.telegram);
            this.adapters.set('telegram', telegram);

            try {
                await telegram.start();
            } catch (err: any) {
                p.log.error(`[Gateway] Telegram adapter failed: ${err.message}`);
            }
        }

        // Initialize Signal adapter
        if (config.signal?.enabled) {
            console.log('[Gateway] Initializing Signal adapter...');
            const signal = new SignalAdapter(config.signal);
            this.setupAdapter(signal, 'signal', config.signal);
            this.adapters.set('signal', signal);

            try {
                await signal.start();
            } catch (err: any) {
                console.error('[Gateway] Signal adapter failed to start:', err.message);
            }
        }

        // Initialize Discord adapter
        if (config.discord?.enabled) {
            console.log('[Gateway] Initializing Discord adapter...');
            const discord = new DiscordAdapter(config.discord);
            this.setupAdapter(discord, 'discord', config.discord);
            this.adapters.set('discord', discord);

            try {
                await discord.start();
            } catch (err: any) {
                console.error('[Gateway] Discord adapter failed to start:', err.message);
            }
        }

        // Handle shutdown
        process.on('SIGINT', () => this.stop());
        process.on('SIGTERM', () => this.stop());

        // Start HTTP server for health checks and WhatsApp QR code
        this.startHttpServer();

        p.log.success('Gateway ready and listening for messages');
        p.log.step('Using Vercel AI SDK with memory + cron + Composio');
        p.log.message('Commands: /help, /new, /status, /memory, /stop');

        const port = process.env.PORT || 4096;
        p.note(
            `Dashboard: ${pc.cyan(`http://localhost:${port}/admin`)}\n` +
            `QR Screen: ${pc.cyan(`http://localhost:${port}/qr`)}`,
            'Endpoints'
        );

        // Post-Onboarding Greeting Logic (Direct Injection)
        const { loadIdentityConfig } = await import('./blueprints/identityConfig.js');
        const activeIdentity = config.agent?.identity || config.agentId || 'clank28';
        const idConfig = loadIdentityConfig(activeIdentity);

        // Check if there is a pending onboarding task:
        const pendingFile = path.join(process.cwd(), 'data', 'identities', activeIdentity, '.onboarding_pending');
        if (idConfig?.postOnboardingPrompt && fs.existsSync(pendingFile)) {
            p.log.info('Executing post-onboarding initialization task...');

            // Delete the marker file so it only runs once
            fs.unlinkSync(pendingFile);

            // Execute the post-onboarding task:
            setTimeout(async () => {
                try {
                    // Inject directly into the engine, bypassing the adapter layer entirely
                    const response = await this.agentRunner.agent.runAndCollect({
                        message: idConfig.postOnboardingPrompt,
                        sessionKey: 'system:onboarding',
                        platform: 'system',
                        chatId: 'internal',
                        mcpServers: this.mcpServers
                    });

                    if (response) {
                        p.log.message(pc.green('★ Post-Onboarding Response: ') + response);
                    }
                } catch (err: any) {
                    p.log.error('Post-onboarding execution failed: ' + err.message);
                }
            }, 3000);
        }
    }

    setupAdapter(adapter: ChatAdapter, platform: string, _platformConfig: any): void {
        adapter.onMessage(async (message: any) => {
            const sessionKey = adapter.generateSessionKey(config.agentId, platform, message);

            console.log('');
            console.log(`[${platform.toUpperCase()}] Incoming message:`);
            console.log(`  Session: ${sessionKey}`);
            console.log(`  From: ${message.sender}`);
            console.log(`  Group: ${message.isGroup}`);
            console.log(`  Text: ${message.text.substring(0, 100)}${message.text.length > 100 ? '...' : ''}`);
            if (message.image) {
                console.log(`  Image: ${Math.round(message.image.data.length / 1024)}KB`);
            }

            // Check for pending approval — if one exists, resolve it with the user's reply
            const pending = this.pendingApprovals.get(message.chatId);
            if (pending) {
                console.log(`[${platform.toUpperCase()}] Resolving pending approval with: ${message.text}`);
                clearTimeout(pending.timeout);
                this.pendingApprovals.delete(message.chatId);
                pending.resolve(message.text);
                return;
            }

            // Check for pending /model or /provider selection
            if (this.commandHandler.handlePendingReply(message.text, message.chatId)) {
                console.log(`[${platform.toUpperCase()}] Resolved pending command selection: ${message.text}`);
                return;
            }

            try {
                // Check for slash commands first
                const commandResult = await this.commandHandler.execute(
                    message.text,
                    sessionKey,
                    adapter,
                    message.chatId
                );

                if (commandResult.handled) {
                    console.log(`[${platform.toUpperCase()}] Command handled: ${message.text.split(' ')[0]}`);
                    if (commandResult.response) {
                        await adapter.sendMessage(message.chatId, commandResult.response);
                    }
                    return;
                }

                // Check queue status and show typing indicator
                const queueStatus = this.agentRunner.getQueueStatus(sessionKey);

                if (adapter.sendTyping) {
                    await adapter.sendTyping(message.chatId);
                }

                if (queueStatus.pending > 0 && adapter.react && message.raw?.key?.id) {
                    await adapter.react(message.chatId, message.raw.key.id, '⏳');
                }

                // Enqueue agent run with optional image
                console.log(`[${platform.toUpperCase()}] Processing...`);
                await this.agentRunner.enqueueRun(
                    sessionKey,
                    message.text,
                    adapter,
                    message.chatId,
                    message.image // Pass image if present
                );

                if (adapter.stopTyping) {
                    await adapter.stopTyping(message.chatId);
                }

                console.log(`[${platform.toUpperCase()}] Done`);
            } catch (error: any) {
                console.error(`[${platform.toUpperCase()}] Error:`, error.message);

                if (adapter.stopTyping) {
                    await adapter.stopTyping(message.chatId);
                }

                try {
                    await adapter.sendMessage(
                        message.chatId,
                        "Sorry, I encountered an error. Please try again."
                    );
                } catch (sendErr: any) {
                    console.error(`[${platform.toUpperCase()}] Failed to send error message:`, sendErr.message);
                }
            }
        });
    }

    startHttpServer(onboardingMode: boolean = false): void {
        const port = process.env.PORT || 4096;
        const __filename = fileURLToPath(import.meta.url);
        const __dirname = path.dirname(__filename);

        this.httpServer = http.createServer(async (req, res) => {
            res.setHeader('Access-Control-Allow-Origin', '*');

            if (req.url === '/admin') {
                try {
                    // Try src/admin or dist/admin depending on where we are running
                    const isDist = __dirname.endsWith('dist');
                    const htmlPath = path.join(__dirname, isDist ? '../src/admin/index.html' : 'admin/index.html');
                    const html = fs.readFileSync(htmlPath, 'utf8');
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    res.end(html);
                } catch (err: any) {
                    res.writeHead(500, { 'Content-Type': 'text/plain' });
                    res.end('Admin dashboard not found: ' + err.message);
                }
                return;
            }

            if (req.url === '/styles.css') {
                try {
                    const isDist = __dirname.endsWith('dist');
                    const cssPath = path.join(__dirname, isDist ? '../src/admin/styles.css' : 'admin/styles.css');
                    const css = fs.readFileSync(cssPath, 'utf8');
                    res.writeHead(200, { 'Content-Type': 'text/css' });
                    res.end(css);
                } catch (_err: any) {
                    res.writeHead(404, { 'Content-Type': 'text/plain' });
                    res.end('Not found');
                }
                return;
            }

            if (req.url === '/qr') {
                const wa = this.adapters.get('whatsapp');
                if (!wa || !wa.latestQr) {
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    const status = wa?.myJid ? 'WhatsApp is connected.' : 'No QR code available. Waiting for WhatsApp...';
                    res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="5"><title>WhatsApp QR</title><style>body{font-family:system-ui;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#111;color:#fff}</style></head><body><p>${status}</p></body></html>`);
                    return;
                }

                try {
                    const qrDataUrl = await QRCode.toDataURL(wa.latestQr, { width: 400, margin: 2 });
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    res.end(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="10"><title>WhatsApp QR</title><style>body{font-family:system-ui;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#111;color:#fff}img{border-radius:12px}</style></head><body><h2>Scan with WhatsApp</h2><img src="${qrDataUrl}" alt="QR Code"/><p>Page refreshes automatically.</p></body></html>`);
                } catch (_err: any) {
                    res.writeHead(500, { 'Content-Type': 'text/plain' });
                    res.end('Failed to generate QR');
                }
                return;
            }

            // --- ONBOARDING ROUTES ---
            if (onboardingMode) {
                if (req.method === 'GET' && (req.url === '/' || req.url === '/admin')) {
                    try {
                        const isDist = __dirname.endsWith('dist');
                        const htmlPath = path.join(__dirname, isDist ? '../src/admin/onboarding.html' : 'admin/onboarding.html');
                        const html = fs.readFileSync(htmlPath, 'utf8');
                        res.writeHead(200, { 'Content-Type': 'text/html' });
                        res.end(html);
                    } catch (err: any) {
                        res.writeHead(500, { 'Content-Type': 'text/plain' });
                        res.end('Onboarding UI not found: ' + err.message);
                    }
                    return;
                }

                if (req.method === 'GET' && req.url === '/api/blueprints') {
                    try {
                        const isDist = __dirname.endsWith('dist');
                        const blueprintsDir = path.join(__dirname, isDist ? '../src/blueprints' : 'blueprints');
                        const dirs = fs.readdirSync(blueprintsDir, { withFileTypes: true }).filter(d => d.isDirectory());

                        const blueprints = [];
                        for (const dir of dirs) {
                            if (dir.name === 'parts') continue; // skip shared parts
                            const onboardPath = path.join(blueprintsDir, dir.name, 'onboarding.json');
                            if (fs.existsSync(onboardPath)) {
                                const data = JSON.parse(fs.readFileSync(onboardPath, 'utf8'));
                                blueprints.push({ id: dir.name, ...data });
                            }
                        }
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ blueprints }));
                    } catch (err: any) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ error: err.message }));
                    }
                    return;
                }

                if (req.method === 'POST' && req.url === '/api/onboard') {
                    let body = '';
                    req.on('data', chunk => body += chunk.toString());
                    req.on('end', async () => {
                        try {
                            const data = JSON.parse(body);
                            const { blueprintId, config: userConfig } = data;

                            // 1. Create Identity Folder
                            const isDist = __dirname.endsWith('dist');
                            const sourceDir = path.join(__dirname, isDist ? '../src/blueprints' : 'blueprints', blueprintId);
                            const targetDir = path.join(process.cwd(), 'data', 'identities', blueprintId);

                            if (!fs.existsSync(targetDir)) {
                                fs.mkdirSync(targetDir, { recursive: true });
                            }

                            // 2. Copy blueprint markdown files & evaluate templates
                            const files = fs.readdirSync(sourceDir);
                            for (const file of files) {
                                if (file.endsWith('.md')) {
                                    let content = fs.readFileSync(path.join(sourceDir, file), 'utf8');

                                    // Inject variables from the form submission
                                    for (const [key, value] of Object.entries(userConfig)) {
                                        const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
                                        content = content.replace(regex, String(value));
                                    }

                                    // Clear any unfilled optional templating markers
                                    content = content.replace(/\{\{\s*[\w]+\s*\}\}/g, '');

                                    fs.writeFileSync(path.join(targetDir, file), content);
                                }
                            }

                            // 3. Generate Secret ID & Save Config
                            const crypto = await import('crypto');
                            const finalConfig = {
                                ...userConfig,
                                secretId: crypto.randomBytes(32).toString('hex'),
                                originalBlueprint: blueprintId,
                                onboardedAt: Date.now()
                            };
                            fs.writeFileSync(path.join(targetDir, 'config.json'), JSON.stringify(finalConfig, null, 2));

                            // 4. Create the pending marker & Reboot
                            fs.writeFileSync(path.join(targetDir, '.onboarding_pending'), '');

                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: true }));

                            setTimeout(() => {
                                p.log.success(`Identity '${blueprintId}' generated. Rebooting...`);
                                process.exit(0); // Let PM2/Nodemon/User restart it
                            }, 1000);

                        } catch (err: any) {
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ error: err.message }));
                        }
                    });
                    return;
                }

                // Block other routes in onboarding mode
                res.writeHead(404);
                res.end('Not found (Onboarding Mode Active)');
                return;
            }

            // --- API ROUTES FOR DASHBOARD & CLI CLIENT ---

            if (req.method === 'POST' && req.url === '/api/stop') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, message: 'Server stopping...' }));
                console.log(pc.red('\n[System] Shutdown requested via API...'));
                setTimeout(() => process.exit(0), 500);
                return;
            }

            if (req.method === 'POST' && req.url === '/api/chat') {
                let body = '';
                req.on('data', chunk => body += chunk.toString());
                req.on('end', async () => {
                    try {
                        const { message, sessionKey } = JSON.parse(body);
                        res.writeHead(200, {
                            'Content-Type': 'text/event-stream',
                            'Cache-Control': 'no-cache',
                            'Connection': 'keep-alive'
                        });

                        try {
                            for await (const chunk of this.agentRunner.agent.run({
                                message,
                                sessionKey: sessionKey || 'cli:default',
                                platform: 'cli',
                                mcpServers: this.mcpServers
                            })) {
                                res.write(`data: ${JSON.stringify(chunk)}\n\n`);
                            }
                            res.write('data: [DONE]\n\n');
                            res.end();
                        } catch (err: any) {
                            res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
                            res.end();
                        }
                    } catch (_err: any) {
                        res.writeHead(400);
                        res.end('Bad Request');
                    }
                });
                return;
            }

            if (req.url === '/api/status' || req.url === '/') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                const adaptersStatus: Record<string, any> = {};
                for (const [name, adapter] of this.adapters) {
                    adaptersStatus[name] = { connected: !!adapter.sock || !!adapter.bot };
                }
                // Get general queue length (rough estimate across all active sessions)
                let queueLength = 0;
                for (const session of this.agentRunner.queues.values()) {
                    queueLength += session.items.length + (session.processing ? 1 : 0);
                }

                res.end(JSON.stringify({
                    status: 'ok',
                    adapters: adaptersStatus,
                    queueLength
                }));
                return;
            }

            if (req.url === '/api/sessions') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                const sessionsList = [];
                for (const [key, sess] of this.agentRunner.agent.sessions) {
                    sessionsList.push({ key, messageCount: sess.messageCount, lastActivity: sess.lastActivity });
                }
                // Sort by recent
                sessionsList.sort((a, b) => b.lastActivity - a.lastActivity);
                res.end(JSON.stringify({ sessions: sessionsList }));
                return;
            }

            if (req.url === '/api/crons') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                const crons = this.agentRunner.agent.cronScheduler.list();
                res.end(JSON.stringify({ crons }));
                return;
            }

            if (req.url === '/api/memory') {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                // The memory manager context gets built into a long string in the prompt
                // We'll read the context directly to show it on the dashboard
                const memoryContext = this.agentRunner.agent.memoryManager.getMemoryContext();
                const lines = memoryContext ? memoryContext.split('\n').filter((l: string) => l.startsWith('[')) : [];
                res.end(JSON.stringify({ contextLines: lines }));
                return;
            }

            // Not found
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not found');
        });

        this.httpServer.listen(port, () => {
            // Suppress the console log since it's displayed nicely in start()
        });
    }

    async stop(): Promise<void> {
        console.log('\n[Gateway] Shutting down...');

        // Stop cron scheduler
        this.agentRunner.agent.stopCron();

        for (const adapter of this.adapters.values()) {
            try {
                await adapter.stop();
            } catch (err: any) {
                console.error('[Gateway] Error stopping adapter:', err.message);
            }
        }

        console.log('[Gateway] Goodbye!');
        process.exit(0);
    }
}

// Start the gateway
const gateway = new Gateway();
gateway.start().catch((err: any) => {
    console.error('[Gateway] Fatal error:', err);
    process.exit(1);
});
