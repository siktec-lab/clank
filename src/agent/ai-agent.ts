import { EventEmitter } from 'events';
import MemoryManager from '../memory/manager.js';
import { getCronTools, setContext as setCronContext, getScheduler } from '../tools/cron.js';
import { getGatewayTools, setGatewayContext } from '../tools/gateway.js';
import { getAppleScriptTools } from '../tools/applescript.js';
import { getCliTools } from '../tools/cli.js';
import { getOptionalTools } from '../tools/optional/index.js';
import { getProvider } from '../providers/index.js';
import config from '../config.js';
import { loadIdentityConfig } from '../blueprints/identityConfig.js';
import { AgentProvider } from '../types/index.js';
import { buildSystemPrompt } from '../blueprints/builder.js';

/**
 * AI Agent using the Vercel AI SDK
 * With memory system and cron MCP server
 */
export default class AIAgent extends EventEmitter {
    memoryManager: MemoryManager;
    cronLocalTools: any;
    cronScheduler: any;
    gatewayLocalTools: any;
    gateway: any | null;
    sessions: Map<string, any>;
    abortControllers: Map<string, AbortController>;
    providerName: string;
    provider: AgentProvider;
    applescriptLocalTools: any;
    cliLocalTools: any;
    maxTurns: number;
    permissionMode: string;
    identity: string;

    constructor(config: any = {}) {
        super();
        this.memoryManager = new MemoryManager();
        this.cronLocalTools = getCronTools();
        this.cronScheduler = getScheduler();
        this.gatewayLocalTools = getGatewayTools();
        this.applescriptLocalTools = process.platform === 'darwin' ? getAppleScriptTools() : {};
        this.cliLocalTools = getCliTools(config.workspace || '~/clank');
        this.gateway = null; // Set by gateway after construction
        this.sessions = new Map();
        this.abortControllers = new Map();

        // Provider setup
        this.providerName = config.provider || 'openai';
        const providerConfig = {
            maxTurns: config.maxTurns,
            permissionMode: config.permissionMode,
        };
        this.provider = getProvider(this.providerName, providerConfig);

        // We will build a unified tool record here dynamically during run
        this.maxTurns = config.maxTurns || 50;
        this.permissionMode = config.permissionMode || 'default';
        this.identity = config.identity || 'clank';

        // Forward cron events
        this.cronScheduler.on('execute', (data: any) => this.emit('cron:execute', data));
    }

    getSession(sessionKey: string): any {
        if (!this.sessions.has(sessionKey)) {
            this.sessions.set(sessionKey, {
                sdkSessionId: null,
                createdAt: Date.now(),
                lastActivity: Date.now(),
                messageCount: 0
            });
        }
        return this.sessions.get(sessionKey);
    }

    abort(sessionKey: string): boolean {
    // Delegate abort to the provider
        return this.provider.abort(sessionKey);
    }

    getCronSummary(): string | null {
        const jobs = this.cronScheduler.list();
        if (jobs.length === 0) return null;
        return jobs.map((j: any) => `- ${j.id}: ${j.description} (${j.type})`).join('\n');
    }

    /**
   * Build prompt - supports images for vision
   */
    buildPrompt(message: string, image?: { mediaType: string; data: string } | null): any {
        if (!image) return message;

        return [
            {
                type: 'image',
                source: {
                    type: 'base64',
                    media_type: image.mediaType,
                    data: image.data
                }
            },
            {
                type: 'text',
                text: message
            }
        ];
    }

    /**
   * Generate streaming messages for the SDK
   */
    async *generateMessages(message: string, image?: { mediaType: string; data: string } | null): AsyncGenerator<any, void, unknown> {
        yield {
            type: 'user',
            message: {
                role: 'user',
                content: this.buildPrompt(message, image)
            }
        };
    }

    /**
   * Run the agent for a message
   */
    async *run(params: any): AsyncGenerator<any, void, unknown> {
        const {
            message,
            sessionKey,
            platform = 'unknown',
            chatId = null,
            image = null,
            mcpServers = {},
            canUseTool
        } = params;

        const session = this.getSession(sessionKey);
        session.lastActivity = Date.now();
        session.messageCount++;

        // Set cron context for scheduled messages
        setCronContext({ platform, chatId, sessionKey });

        // Set gateway context
        setGatewayContext({
            gateway: this.gateway,
            currentPlatform: platform,
            currentChatId: chatId,
            currentSessionKey: sessionKey
        });

        // Build system prompt
        const memoryContext = this.memoryManager.getMemoryContext();
        const cronInfo = this.getCronSummary();
        const systemPrompt = buildSystemPrompt({
            identity: this.identity,
            sessionInfo: { sessionKey, platform },
            memoryContext,
            cronInfo,
            providerName: this.providerName
        });

        // Load identity specific config for tools
        const identityConfig = loadIdentityConfig(this.identity);

        // Combine all allowed tools
        const optionalTools = getOptionalTools(identityConfig?.optionalTools || config.optionalTools);
        const allLocalTools = {
            ...this.cliLocalTools,
            ...this.cronLocalTools,
            ...this.gatewayLocalTools,
            ...(this.applescriptLocalTools ? this.applescriptLocalTools : {}),
            ...optionalTools
        };

        // Check if composio tools were provided from gateway
        if (mcpServers?.composio?.tools) {
            Object.assign(allLocalTools, mcpServers.composio.tools);
        }

        if (image) console.log('[AIAgent] With image attachment');

        this.emit('run:start', { sessionKey, message, hasImage: !!image });

        try {
            let fullText = '';
            let hasStreamedContent = false;

            // Delegate to provider - pass prompt and all options
            const queryParams: any = {
                prompt: this.generateMessages(message, image),
                chatId: sessionKey,
                allowedTools: allLocalTools,
                maxTurns: this.maxTurns,
                systemPrompt,
                permissionMode: this.permissionMode
            };
            if (canUseTool) {
                queryParams.canUseTool = canUseTool;
            }
            for await (const chunk of this.provider.query(queryParams)) {
                // Handle streaming partial messages (token-level streaming)
                if (chunk.type === 'stream_event' && chunk.event) {
                    const event = chunk.event;
                    hasStreamedContent = true;

                    // Text delta - stream individual tokens
                    if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
                        const text = event.delta.text;
                        if (text) {
                            fullText += text;
                            yield { type: 'text', content: text, isReasoning: !!event.isReasoning };
                            this.emit('run:text', { sessionKey, content: text });
                        }
                    }
                    // Tool use start
                    else if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
                        yield {
                            type: 'tool_use',
                            name: event.content_block.name,
                            input: event.content_block.input || {},
                            id: event.content_block.id
                        };
                        this.emit('run:tool', { sessionKey, name: event.content_block.name });
                    }
                    continue;
                }

                // Handle complete assistant messages (only if we haven't streamed content)
                if (chunk.type === 'assistant' && chunk.message?.content) {
                    for (const block of chunk.message.content) {
                        if (block.type === 'text' && block.text && !hasStreamedContent) {
                            fullText += block.text;
                            yield { type: 'text', content: block.text };
                            this.emit('run:text', { sessionKey, content: block.text });
                        } else if (block.type === 'tool_use') {
                            if (!hasStreamedContent) {
                                yield { type: 'tool_use', name: block.name, input: block.input, id: block.id };
                                this.emit('run:tool', { sessionKey, name: block.name });
                            }
                        }
                    }
                    continue;
                }

                // Handle tool results
                if (chunk.type === 'tool_result' || chunk.type === 'result') {
                    yield { type: 'tool_result', result: chunk.result || chunk.content };
                    continue;
                }

                // Handle done/aborted/error from provider
                if (chunk.type === 'done') {
                    break;
                }
                if (chunk.type === 'aborted') {
                    // silently handle abort
                    yield { type: 'aborted' };
                    this.emit('run:aborted', { sessionKey });
                    return;
                }
                if (chunk.type === 'error') {
                    yield { type: 'error', error: chunk.error };
                    this.emit('run:error', { sessionKey, error: chunk.error });
                    return;
                }

                if (chunk.type !== 'system') {
                    yield chunk;
                }
            }

            yield { type: 'done', fullText };
            this.emit('run:complete', { sessionKey, response: fullText });

        } catch (error: any) {
            if (error.name === 'AbortError') {
                // silently handle abort
                yield { type: 'aborted' };
                this.emit('run:aborted', { sessionKey });
            } else {
                console.error('[AIAgent] Error:', error);
                yield { type: 'error', error: error.message };
                this.emit('run:error', { sessionKey, error });
                throw error;
            }
        }
    }

    /**
   * Run and collect full response
   */
    async runAndCollect(params: any): Promise<string> {
        let fullText = '';
        for await (const chunk of this.run(params)) {
            if (chunk.type === 'text') {
                fullText += chunk.content;
            }
            if (chunk.type === 'done') {
                return chunk.fullText || fullText;
            }
            if (chunk.type === 'error') {
                throw new Error(chunk.error);
            }
        }
        return fullText;
    }

    stopCron(): void {
        this.cronScheduler.stop();
    }
}
