import { Config } from './types/index.js'

const parseList = (env?: string): string[] => env ? env.split(',').map(s => s.trim()).filter(Boolean) : []

export default {
    agentId: 'clank',

    whatsapp: {
        enabled: true,
        allowedDMs: parseList(process.env.WHATSAPP_ALLOWED_DMS),       // phone numbers, or '*' for all
        allowedGroups: parseList(process.env.WHATSAPP_ALLOWED_GROUPS),  // group JIDs
        respondToMentionsOnly: true
    },

    imessage: {
        enabled: false,
        allowedDMs: parseList(process.env.IMESSAGE_ALLOWED_DMS),       // chat IDs, or '*' for all
        allowedGroups: parseList(process.env.IMESSAGE_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    telegram: {
        enabled: true,
        token: process.env.TELEGRAM_BOT_TOKEN || '',
        allowedDMs: parseList(process.env.TELEGRAM_ALLOWED_DMS),       // user IDs, or '*' for all
        allowedGroups: parseList(process.env.TELEGRAM_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    signal: {
        enabled: false,
        phoneNumber: process.env.SIGNAL_PHONE_NUMBER || '',
        signalCliPath: 'signal-cli',
        allowedDMs: parseList(process.env.SIGNAL_ALLOWED_DMS),         // phone numbers, or '*' for all
        allowedGroups: parseList(process.env.SIGNAL_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    discord: {
        enabled: true,
        token: process.env.DISCORD_BOT_TOKEN || '',
        allowedDMs: parseList(process.env.DISCORD_ALLOWED_DMS),        // user IDs, or '*' for all
        allowedGroups: parseList(process.env.DISCORD_ALLOWED_GROUPS),  // channel IDs, or '*' for all
        respondToMentionsOnly: true
    },

    // Agent configuration
    agent: {
        workspace: '~/clank',        // Agent workspace directory
        maxTurns: 100,                // Max tool-use turns per message
        provider: 'openai',          // 'openai', 'anthropic'
        identity: process.env.AGENT_IDENTITY || 'clank',  // Identity persona to use (see src/prompts/identities/)
    }
}
