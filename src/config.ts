import { Config } from './types/index.js'
import { mergeRuntimeConfig } from './cli/runtime-config.js'
import { parseCsvList } from './common/text.js'
import { envBool, envString } from './common/env.js'
import {
    DEFAULT_AGENT_IDENTITY,
    DEFAULT_AGENT_MAX_TURNS,
    DEFAULT_AGENT_PROVIDER,
    DEFAULT_AGENT_WORKSPACE,
} from './common/conf.js'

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
        token: envString(process.env.TELEGRAM_BOT_TOKEN),
        allowedDMs: parseCsvList(process.env.TELEGRAM_ALLOWED_DMS),       // user IDs, or '*' for all
        allowedGroups: parseCsvList(process.env.TELEGRAM_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    signal: {
        enabled: false,
        phoneNumber: envString(process.env.SIGNAL_PHONE_NUMBER),
        signalCliPath: 'signal-cli',
        allowedDMs: parseCsvList(process.env.SIGNAL_ALLOWED_DMS),         // phone numbers, or '*' for all
        allowedGroups: parseCsvList(process.env.SIGNAL_ALLOWED_GROUPS),
        respondToMentionsOnly: true
    },

    discord: {
        enabled: true,
        token: envString(process.env.DISCORD_BOT_TOKEN),
        allowedDMs: parseCsvList(process.env.DISCORD_ALLOWED_DMS),        // user IDs, or '*' for all
        allowedGroups: parseCsvList(process.env.DISCORD_ALLOWED_GROUPS),  // channel IDs, or '*' for all
        respondToMentionsOnly: true
    },

    // Agent configuration
    agent: {
        workspace: DEFAULT_AGENT_WORKSPACE, // Agent workspace directory
        maxTurns: DEFAULT_AGENT_MAX_TURNS, // Max tool-use turns per message
        provider: DEFAULT_AGENT_PROVIDER, // 'openai', 'anthropic'
        identity: envString(process.env.AGENT_IDENTITY, DEFAULT_AGENT_IDENTITY), // Identity persona to use (see data/identities/)
    },

    // Optional Tools configuration
    optionalTools: {
        weather: {
            enabled: envBool(process.env.ENABLE_WEATHER_TOOL),
        },
        polymarket: {
            enabled: envBool(process.env.ENABLE_POLYMARKET_TOOL),
            privateKey: envString(process.env.POLYMARKET_PK),
        }
    }
}

const config = mergeRuntimeConfig(baseConfig)

export default config
