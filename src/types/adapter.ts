import type { Message } from './message.js';

export interface ChatAdapter {
    platform: string
    sendMessage(chatId: string, text: string): Promise<any>
    sendTyping?(chatId: string): Promise<void>
    stopTyping?(chatId: string): Promise<void>
    react?(chatId: string, messageId: string, emoji: string): Promise<void>
    start(): Promise<void>
    stop(): Promise<void>
    onMessage(callback: (msg: Message) => Promise<void>): void
    generateSessionKey(agentId: string, platform: string, message: Message): string
}
