import { execSync } from 'child_process';
import * as http from 'http';
import * as p from '@clack/prompts';
import pc from 'picocolors';
import {
    DEFAULT_AGENT_IDENTITY,
    DEFAULT_AGENT_PROVIDER,
    DEFAULT_AGENT_WORKSPACE,
    GATEWAY_BASE_URL,
} from '../common/conf.js';
import { isExitCommand } from '../common/commands.js';

type ChatDeps = {
    isGatewayRunning: () => Promise<boolean>
    getConfiguredProvider: () => Promise<string>
}

function createCanUseToolPrompt() {
    return async (toolName: string, input: any, _options: any) => {
        if (toolName === 'AskUserQuestion') {
            const questions = input.questions || [];
            for (const q of questions) {
                if (q.options) {
                    const answer = await p.select({
                        message: `[Question]: ${q.question}`,
                        options: q.options.map((opt: any) => ({ value: opt.label, label: `${opt.label} - ${opt.description || ''}` }))
                    });
                    input.questions[0].answer = answer;
                    return { behavior: 'allow', updatedInput: input };
                }
                const answer = await p.text({ message: `[Question]: ${q.question}` });
                input.questions[0].answer = answer;
                return { behavior: 'allow', updatedInput: input };
            }
        }

        p.log.warn(`Tool approval needed: ${toolName}`);
        p.log.message(JSON.stringify(input, null, 2));
        const allow = await p.confirm({ message: 'Allow tool execution?' });
        if (allow) return { behavior: 'allow', updatedInput: input };
        return { behavior: 'deny', message: 'User denied the action.' };
    };
}

async function thinClientChat(sessionKey: string = `cli:${Date.now()}`): Promise<void> {
    p.intro(pc.green('Connected to Active Gateway (Thin Client)'));
    p.log.info('Type "exit" to end chat.');

    while (true) {
        let text = await p.text({ message: 'You:' });
        if (p.isCancel(text)) break;
        text = (text as string).trim();

        if (!text) continue;
        if (isExitCommand(text)) break;

        const spinner = p.spinner();
        spinner.start('Thinking...');

        try {
            await new Promise<void>((resolve, reject) => {
                const req = http.request(`${GATEWAY_BASE_URL}/api/chat`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                }, res => {
                    let firstText = true;
                    res.on('data', chunk => {
                        const lines = chunk.toString().split('\n').filter(Boolean);
                        for (const line of lines) {
                            if (!line.startsWith('data: ')) continue;

                            const data = line.slice(6);
                            if (data === '[DONE]') {
                                if (firstText) spinner.stop();
                                console.log('\n');
                                resolve();
                                return;
                            }
                            try {
                                const parsed = JSON.parse(data);
                                if (parsed.type === 'tool_use') {
                                    spinner.message(`Running tool: ${parsed.name}...`);
                                } else if (parsed.type === 'text' && parsed.content && !parsed.isReasoning) {
                                    if (firstText) {
                                        spinner.stop();
                                        process.stdout.write(pc.cyan('Clank:\n  '));
                                        firstText = false;
                                    }
                                    process.stdout.write(parsed.content);
                                } else if (parsed.type === 'error') {
                                    spinner.stop('Error: ' + parsed.error);
                                    resolve();
                                }
                            } catch (_e) {
                                // Ignore parse chunks issue
                            }
                        }
                    });
                    res.on('end', resolve);
                    res.on('error', reject);
                });

                req.on('error', reject);
                req.write(JSON.stringify({ message: text, sessionKey }));
                req.end();
            });
        } catch (err: any) {
            spinner.stop('Error: ' + err.message);
        }
    }

    p.outro('Goodbye!');
    process.exit(0);
}

async function terminalChat(deps: ChatDeps): Promise<void> {
    const isRunning = await deps.isGatewayRunning();
    if (isRunning) {
        return thinClientChat();
    }

    p.intro(pc.red('Starting Local Isolated Terminal Chat...'));
    const selectedProvider = await deps.getConfiguredProvider() || DEFAULT_AGENT_PROVIDER;
    p.log.info(`Using provider: ${selectedProvider}`);

    const spinner = p.spinner();
    spinner.start('Initializing agent with all MCP servers...');

    try {
        const { default: AIAgent } = await import('../agent/ai-agent.js');
        const { default: config } = await import('../config.js');
        const { Composio } = await import('@composio/core').catch(() => ({ Composio: null }));

        const mcpServers: any = {};
        if (Composio) {
            try {
                const composio = new Composio();
                const session = await composio.create(config.agentId || 'clank-terminal');
                mcpServers.composio = { type: 'http', url: session.mcp.url, headers: session.mcp.headers };
                p.log.success('Composio ready');
            } catch (err: any) {
                p.log.warn('Composio warning: ' + err.message);
            }
        }

        const agent = new AIAgent({
            maxTurns: config.agent?.maxTurns || 50,
            provider: selectedProvider,
            workspace: config.agent?.workspace || DEFAULT_AGENT_WORKSPACE,
            identity: config.agent?.identity || DEFAULT_AGENT_IDENTITY,
        });

        if (agent.provider.initialize) {
            try {
                await agent.provider.initialize();
            } catch (err: any) {
                p.log.warn('Provider Init warning: ' + err.message);
            }
        }

        const sessionKey = `terminal:${Date.now()}`;
        spinner.stop('Agent initialized');

        agent.cronScheduler.on('execute', async ({ jobId, message, invokeAgent }: any) => {
            p.note(`${message} (job: ${jobId})`, '⏰ Scheduled Cron');
            try {
                execSync('afplay /System/Library/Sounds/Glass.aiff &', { stdio: 'ignore' });
            } catch (_e) {
                process.stdout.write('\x07');
            }

            if (invokeAgent) {
                try {
                    let fullReply = '';
                    for await (const chunk of agent.run({ message, sessionKey, platform: 'terminal', mcpServers })) {
                        if (chunk.type === 'text' && chunk.content) fullReply += chunk.content;
                    }
                    if (fullReply) p.log.message(pc.cyan('Clank (Cron): ') + fullReply.trim());
                } catch (err: any) {
                    p.log.error('Cron Error: ' + err.message);
                }
            }
        });

        const canUseTool = createCanUseToolPrompt();

        p.log.info('Chat started! Type "exit" to end, "/model" to switch models.');

        while (true) {
            let text = await p.text({ message: 'You:' });
            if (p.isCancel(text)) break;
            text = (text as string).trim();

            if (!text) continue;
            if (isExitCommand(text)) break;

            if (text.toLowerCase() === '/model') {
                const models = agent.provider.getAvailableModels();
                const newModel = await p.select({
                    message: 'Select Model:',
                    options: models.map(m => ({ value: m.id, label: m.label }))
                });
                if (!p.isCancel(newModel)) {
                    agent.provider.setModel(newModel as string);
                    p.log.success(`Model set to: ${newModel}`);
                }
                continue;
            }

            spinner.start('Thinking...');
            try {
                let firstText = true;
                for await (const chunk of agent.run({ message: text, sessionKey, platform: 'terminal', mcpServers, canUseTool })) {
                    if (chunk.type === 'tool_use') {
                        spinner.message(`Running tool: ${chunk.name}...`);
                    } else if (chunk.type === 'text' && chunk.content && !chunk.isReasoning) {
                        if (firstText) {
                            spinner.stop();
                            process.stdout.write(pc.cyan('Clank:\n  '));
                            firstText = false;
                        }
                        process.stdout.write(chunk.content);
                    }
                }
                if (firstText) spinner.stop();
                console.log('\n');
            } catch (err: any) {
                spinner.stop('Error: ' + err.message);
            }
        }

        agent.stopCron();
        p.outro('Goodbye!');
        process.exit(0);
    } catch (err: any) {
        p.log.error('Failed to start chat: ' + err.message);
        process.exit(1);
    }
}

export function createChatHandlers(deps: ChatDeps): { terminalChat: () => Promise<void>; thinClientChat: (sessionKey?: string) => Promise<void> } {
    return {
        terminalChat: () => terminalChat(deps),
        thinClientChat,
    };
}
