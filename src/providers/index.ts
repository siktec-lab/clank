import { AIProvider } from './ai-provider.js';

// Provider instance cache
const providerInstances = new Map<string, any>();

/**
 * Get a provider instance by name
 * Instances are cached and reused
 *
 * @param providerName - 'openai', 'anthropic'
 * @param config - Provider configuration
 * @returns Provider instance
 */
export function getProvider(providerName: string, config: any = {}): any {
    const name = providerName?.toLowerCase() || 'openai';

    // Check cache
    const cacheKey = `${name}:${JSON.stringify(config)}`;
    if (providerInstances.has(cacheKey)) {
        return providerInstances.get(cacheKey);
    }

    // Create new unified AI instance
    // Since AIProvider is our generic Vercel AI SDK wrapper, all providers
    // map to it now!
    const instance = new AIProvider(config);
    providerInstances.set(cacheKey, instance);

    return instance;
}

/**
 * Get list of available provider names
 * @returns Array of provider names
 */
export function getAvailableProviders(): string[] {
    return ['openai', 'anthropic'];
}

/**
 * Clear provider instance cache
 */
export async function clearProviderCache(): Promise<void> {
    for (const instance of providerInstances.values()) {
        if (instance.cleanup) {
            await instance.cleanup();
        }
    }
    providerInstances.clear();
}

export { AIProvider } from './ai-provider.js';
