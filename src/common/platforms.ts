/**
 * Platform configuration and constants
 * Centralizes platform names, environment variable mappings, and platform-specific configs
 */

export const PLATFORM_NAMES = ['whatsapp', 'discord', 'telegram', 'signal', 'imessage'] as const;

export type Platform = typeof PLATFORM_NAMES[number]

/**
 * Platforms supported by tools (excludes discord which uses message events)
 */
export const PLATFORMS_FOR_TOOLS = ['whatsapp', 'imessage', 'telegram', 'signal'] as const;

/**
 * Environment variable names for each platform
 * Maps platform to its allowed DMs and groups configuration env vars
 */
export const PLATFORM_ENV_VARS: Record<Platform, { allowedDms: string; allowedGroups: string }> = {
    whatsapp: {
        allowedDms: 'WHATSAPP_ALLOWED_DMS',
        allowedGroups: 'WHATSAPP_ALLOWED_GROUPS',
    },
    discord: {
        allowedDms: 'DISCORD_ALLOWED_DMS',
        allowedGroups: 'DISCORD_ALLOWED_GROUPS',
    },
    telegram: {
        allowedDms: 'TELEGRAM_ALLOWED_DMS',
        allowedGroups: 'TELEGRAM_ALLOWED_GROUPS',
    },
    signal: {
        allowedDms: 'SIGNAL_ALLOWED_DMS',
        allowedGroups: 'SIGNAL_ALLOWED_GROUPS',
    },
    imessage: {
        allowedDms: 'IMESSAGE_ALLOWED_DMS',
        allowedGroups: 'IMESSAGE_ALLOWED_GROUPS',
    },
};

/**
 * Bot token environment variable names
 */
export const PLATFORM_TOKEN_ENV_VARS: Partial<Record<Platform, string>> = {
    telegram: 'TELEGRAM_BOT_TOKEN',
    discord: 'DISCORD_BOT_TOKEN',
};

/**
 * Platform-specific phone number env var
 */
export const SIGNAL_PHONE_NUMBER_ENV = 'SIGNAL_PHONE_NUMBER';

/**
 * Check if platform is valid
 */
export function isPlatform(name: unknown): name is Platform {
    return typeof name === 'string' && PLATFORM_NAMES.includes(name as Platform);
}
