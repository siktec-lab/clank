import { Config } from './types/index.js'
import { mergeRuntimeConfig } from './cli/runtime-config.js'
import { parseCsvList } from './common/text.js'

const baseConfig: Config = {
    agentId: 'clank',

    whatsapp: {
        enabled: false,
        allowedDMs: parseCsvList(process.env.WHATSAPP_ALLOWED_DMS),       // phone numbers, or '*' for all
        allowedGroups: parseCsvList(process.env.WHATSAPP_ALLOWED_GROUPS),  // group JIDs
        respondToMentionsOnly: true
    },

    imessage: {
        enabled: false,
        allowedDMs: parseCsvList(process.env.IMESSAGE_ALLOWED_DMS),       // chat IDs, or '*' for all
        allowedGroups: parseCsvList(process.env.IMESSAGE_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    telegram: {
        enabled: false,
        token: process.env.TELEGRAM_BOT_TOKEN || '',
        allowedDMs: parseCsvList(process.env.TELEGRAM_ALLOWED_DMS),       // user IDs, or '*' for all
        allowedGroups: parseCsvList(process.env.TELEGRAM_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    signal: {
        enabled: false,
        phoneNumber: process.env.SIGNAL_PHONE_NUMBER || '',
        signalCliPath: 'signal-cli',
        allowedDMs: parseCsvList(process.env.SIGNAL_ALLOWED_DMS),         // phone numbers, or '*' for all
        allowedGroups: parseCsvList(process.env.SIGNAL_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    discord: {
        enabled: true,
        token: process.env.DISCORD_BOT_TOKEN || '',
        allowedDMs: parseCsvList(process.env.DISCORD_ALLOWED_DMS),        // user IDs, or '*' for all
        allowedGroups: parseCsvList(process.env.DISCORD_ALLOWED_GROUPS),  // channel IDs, or '*' for all
        respondToMentionsOnly: true
    },

    // Agent configuration
    agent: {
        workspace: '~/clank',        // Agent workspace directory
        maxTurns: 100,                // Max tool-use turns per message
        provider: 'openai',          // 'openai', 'anthropic'
        identity: process.env.AGENT_IDENTITY || 'clank28',  // Identity persona to use (see data/identities/)
    },

    // Optional Tools configuration
    optionalTools: {
        weather: {
            enabled: process.env.ENABLE_WEATHER_TOOL === 'true',
        },
        polymarket: {
            enabled: process.env.ENABLE_POLYMARKET_TOOL === 'true',
            privateKey: process.env.POLYMARKET_PK || '',
        }
    }
}

const config = mergeRuntimeConfig(baseConfig)

export default config
