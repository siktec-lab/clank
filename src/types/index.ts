export interface Message {
    id: string
    chatId: string
    sender: string
    isGroup: boolean
    text: string
    mentions?: string[] // Optional array of mentioned JIDs
    image?: {
        mediaType: string
        data: string
    }
    raw?: any
}

export interface Session {
    sdkSessionId: string | null
    createdAt: number
    lastActivity: number
    messageCount: number
}

export interface AgentProvider {
    config: any
    initialize?(): Promise<void>
    getAvailableModels(): { id: string, label: string }[]
    getModel(): string | undefined
    setModel(modelId: string): void
    abort(sessionKey: string): boolean
    query(params: any): AsyncGenerator<any, void, unknown>
}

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

export interface Config {
    agentId: string
    whatsapp: {
        enabled: boolean
        allowedDMs: string[]
        allowedGroups: string[]
        respondToMentionsOnly: boolean
    }
    imessage: {
        enabled: boolean
        allowedDMs: string[]
        allowedGroups: string[]
        respondToMentionsOnly: boolean
    }
    telegram: {
        enabled: boolean
        token: string
        allowedDMs: string[]
        allowedGroups: string[]
        respondToMentionsOnly: boolean
    }
    signal: {
        enabled: boolean
        phoneNumber: string
        signalCliPath: string
        allowedDMs: string[]
        allowedGroups: string[]
        respondToMentionsOnly: boolean
    }
    discord: {
        enabled: boolean
        token: string
        allowedDMs: string[]
        allowedGroups: string[]
        respondToMentionsOnly: boolean
    }
    agent: {
        workspace: string
        maxTurns: number
        provider: string
        identity?: string
    }
    optionalTools?: {
        weather?: {
            enabled: boolean
        }
        polymarket?: {
            enabled: boolean
            privateKey?: string
        }
    }
}
