import { ChatAdapter, Message } from '../types/index.js';

/**
 * Base adapter interface for messaging platforms
 */
export default class BaseAdapter implements ChatAdapter {
    platform: string = 'base';
    config: any;
    messageCallback: ((message: Message) => void) | null;

    constructor(config: any) {
        this.config = config;
        this.messageCallback = null;
    }

    /**
   * Connect and start listening for messages
   */
    async start(): Promise<void> {
        throw new Error('start() must be implemented by subclass');
    }

    /**
   * Disconnect and stop listening
   */
    async stop(): Promise<void> {
        throw new Error('stop() must be implemented by subclass');
    }

    /**
   * Send a message to a chat
   * @param chatId - The chat identifier
   * @param text - The message text to send
   */
    async sendMessage(_chatId: string, _text: string): Promise<void> {
        throw new Error('sendMessage() must be implemented by subclass');
    }

    /**
   * Register a callback for incoming messages
   * @param callback - Called with message object
   */
    onMessage(callback: (message: Message) => void): void {
        this.messageCallback = callback;
    }

    /**
   * Emit a message to the registered callback
   */
    emitMessage(message: Message): void {
        if (this.messageCallback) {
            this.messageCallback(message);
        }
    }

    /**
   * Check if we should respond to a message based on allowlists and mention gating
   * @param message - The message object
   * @param config - Platform-specific config (whatsapp or imessage)
   * @returns boolean
   */
    shouldRespond(message: any, config: any): boolean {
        const { chatId, isGroup, sender, mentions } = message;

        if (isGroup) {
            if (config.allowedGroups.length === 0) {
                console.log(`[Security] Blocked group message from ${chatId} (no groups allowed)`);
                return false;
            }
            if (!config.allowedGroups.includes('*') && !config.allowedGroups.includes(chatId)) {
                console.log(`[Security] Blocked group message from ${chatId} (not in allowlist)`);
                return false;
            }
            if (config.respondToMentionsOnly && mentions && !mentions.includes('self')) {
                return false;
            }
        } else {
            if (config.allowedDMs.length === 0) {
                console.log(`[Security] Blocked DM from ${sender || chatId} (no DMs allowed — set allowedDMs in .env)`);
                return false;
            }
            if (!config.allowedDMs.includes('*') && !config.allowedDMs.includes(chatId)) {
                console.log(`[Security] Blocked DM from ${sender || chatId} (not in allowlist)`);
                return false;
            }
        }

        return true;
    }

    /**
   * Generate a session key for this message
   * @param agentId - The agent identifier
   * @param platform - Platform name (whatsapp, imessage)
   * @param message - The message object
   * @returns session key
   */
    generateSessionKey(agentId: string, platform: string, message: any): string {
        const type = message.isGroup ? 'group' : 'dm';
        return `agent:${agentId}:${platform}:${type}:${message.chatId}`;
    }
}
