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
