import { tool } from 'ai';
import { z } from 'zod';

interface GatewayContext {
    gateway: any | null
    currentPlatform: string | null
    currentChatId: string | null
    currentSessionKey: string | null
}

/**
 * Gateway context - set by gateway before agent runs
 */
let gatewayContext: GatewayContext = {
    gateway: null,
    currentPlatform: null,
    currentChatId: null,
    currentSessionKey: null
};

export function setGatewayContext(ctx: Partial<GatewayContext>): void {
    gatewayContext = { ...gatewayContext, ...ctx };
}

export function getGatewayContext(): GatewayContext {
    return gatewayContext;
}

/**
 * Create Gateway MCP server with tools for interacting with the gateway
 */
export function getGatewayTools() {
    return {
        gateway_send_message: (() => {
            const params = z.object({
                platform: z.enum(['whatsapp', 'imessage', 'telegram', 'signal']).describe('The messaging platform'),
                chat_id: z.string().describe('The chat ID to send to (e.g., phone@s.whatsapp.net for WhatsApp)'),
                message: z.string().describe('The message text to send')
            });
            return tool({
                description: 'Send a message to a specific chat on any connected platform. Use this to proactively message users or send to different chats.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const { gateway } = gatewayContext;
                    if (!gateway) {
                        return JSON.stringify({ success: false, error: 'Gateway not available' });
                    }

                    const adapter = gateway.adapters.get(args.platform);
                    if (!adapter) {
                        return JSON.stringify({ success: false, error: `Platform ${args.platform} not connected` });
                    }

                    try {
                        await adapter.sendMessage(args.chat_id, args.message);
                        return JSON.stringify({ success: true, platform: args.platform, chat_id: args.chat_id, message_length: args.message.length });
                    } catch (err: any) {
                        return JSON.stringify({ success: false, error: err.message });
                    }
                }
            });
        })(),

        gateway_list_platforms: tool({
            description: 'List all connected messaging platforms and their status',
            inputSchema: z.object({}),
            execute: async () => {
                const { gateway } = gatewayContext;
                if (!gateway) {
                    return JSON.stringify({ success: false, error: 'Gateway not available' });
                }

                const platforms: any[] = [];
                for (const [name, adapter] of gateway.adapters) {
                    platforms.push({
                        name,
                        connected: !!adapter.sock || !!adapter.bot || !!adapter.process
                    });
                }

                return JSON.stringify({ success: true, platforms });
            }
        }),

        gateway_get_queue_status: (() => {
            const params = z.object({
                session_key: z.string().optional().describe('Optional session key to check specific session')
            });
            return tool({
                description: 'Get the current queue status for all sessions or a specific session',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const { gateway } = gatewayContext;
                    if (!gateway) {
                        return JSON.stringify({ success: false, error: 'Gateway not available' });
                    }

                    if (args.session_key) {
                        const status = gateway.agentRunner.getQueueStatus(args.session_key);
                        return JSON.stringify({ success: true, session: args.session_key, ...status });
                    }

                    const globalStats = gateway.agentRunner.getGlobalStats();
                    return JSON.stringify({ success: true, ...globalStats });
                }
            });
        })(),

        gateway_get_current_context: tool({
            description: 'Get information about the current conversation context (platform, chat, session)',
            inputSchema: z.object({}),
            execute: async () => {
                const { currentPlatform, currentChatId, currentSessionKey } = gatewayContext;
                return JSON.stringify({
                    success: true,
                    platform: currentPlatform,
                    chat_id: currentChatId,
                    session_key: currentSessionKey
                });
            }
        }),

        gateway_list_sessions: tool({
            description: 'List all active sessions with their last activity time',
            inputSchema: z.object({}),
            execute: async () => {
                const { gateway } = gatewayContext;
                if (!gateway) {
                    return JSON.stringify({ success: false, error: 'Gateway not available' });
                }

                const sessions: any[] = [];
                for (const [key, data] of gateway.agentRunner.agent.sessions) {
                    sessions.push({
                        key,
                        message_count: data.messageCount,
                        last_activity: new Date(data.lastActivity).toISOString(),
                        created: new Date(data.createdAt).toISOString()
                    });
                }

                return JSON.stringify({ success: true, sessions, count: sessions.length });
            }
        }),

        gateway_broadcast_message: (() => {
            const params = z.object({
                targets: z.array(z.object({
                    platform: z.enum(['whatsapp', 'imessage', 'telegram', 'signal']),
                    chat_id: z.string()
                })).describe('Array of targets to send to'),
                message: z.string().describe('The message to broadcast')
            });
            return tool({
                description: 'Send a message to multiple chats across platforms. Use with caution.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const { gateway } = gatewayContext;
                    if (!gateway) {
                        return JSON.stringify({ success: false, error: 'Gateway not available' });
                    }

                    const results: any[] = [];
                    for (const target of args.targets) {
                        const adapter = gateway.adapters.get(target.platform);
                        if (!adapter) {
                            results.push({ ...target, success: false, error: 'Platform not connected' });
                            continue;
                        }

                        try {
                            await adapter.sendMessage(target.chat_id, args.message);
                            results.push({ ...target, success: true });
                        } catch (err: any) {
                            results.push({ ...target, success: false, error: err.message });
                        }
                    }

                    const successful = results.filter(r => r.success).length;
                    return JSON.stringify({ success: true, sent: successful, failed: results.length - successful, results });
                }
            });
        })()
    };
}