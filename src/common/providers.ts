/**
 * Provider configuration and constants
 * Centralizes AI provider names, available models, and defaults
 */

export const DEFAULT_PROVIDER = 'openai';

export const AVAILABLE_PROVIDERS = ['openai', 'anthropic'] as const;

export type Provider = typeof AVAILABLE_PROVIDERS[number]

export const DEFAULT_MODELS: Record<Provider, string[]> = {
    openai: ['gpt-4o', 'gpt-4o-mini'],
    anthropic: ['claude-3-5-sonnet-latest'],
};

export const DEFAULT_MODEL: Record<Provider, string> = {
    openai: 'gpt-4o',
    anthropic: 'claude-3-5-sonnet-latest',
};

export function isClaudeModel(modelId: string): boolean {
    return modelId.startsWith('claude');
}

export function isOpenAIModel(modelId: string): boolean {
    return !isClaudeModel(modelId);
}
