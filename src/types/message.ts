export interface Message {
    id: string
    chatId: string
    sender: string
    isGroup: boolean
    text: string
    mentions?: string[]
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
