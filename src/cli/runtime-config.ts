import fs from 'fs';
import path from 'path';
import { Config } from '../types/index.js';
import { RUNTIME_CONFIG_PATH } from '../common/conf.js';

type PartialDeep<T> = {
    [P in keyof T]?: T[P] extends (infer U)[]
        ? U[]
        : T[P] extends object
            ? PartialDeep<T[P]>
            : T[P]
}

export type RuntimeConfig = PartialDeep<Config>

function ensureRuntimeDir(): void {
    const dir = path.dirname(RUNTIME_CONFIG_PATH);
    fs.mkdirSync(dir, { recursive: true });
}

function mergeConfig<T extends Record<string, any>>(base: T, patch: Record<string, any>): T {
    const merged = { ...base } as Record<string, any>;
    for (const [key, value] of Object.entries(patch || {})) {
        if (Array.isArray(value)) {
            merged[key] = [...value];
            continue;
        }
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            const current = merged[key];
            merged[key] = mergeConfig(
                current && typeof current === 'object' ? current : {},
                value as Record<string, any>
            );
            continue;
        }
        merged[key] = value;
    }
    return merged as T;
}

export function loadRuntimeConfig(): RuntimeConfig {
    try {
        if (!fs.existsSync(RUNTIME_CONFIG_PATH)) return {};
        const raw = fs.readFileSync(RUNTIME_CONFIG_PATH, 'utf-8').trim();
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

export function saveRuntimeConfig(config: RuntimeConfig): void {
    ensureRuntimeDir();
    fs.writeFileSync(RUNTIME_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
}

export function mergeRuntimeConfig(base: Config): Config {
    return mergeConfig(base, loadRuntimeConfig());
}

export function getConfiguredProvider(defaultProvider = 'openai'): string {
    const runtimeConfig = loadRuntimeConfig();
    return runtimeConfig.agent?.provider || defaultProvider;
}

export function updateRuntimeConfig(update: RuntimeConfig): RuntimeConfig {
    const current = loadRuntimeConfig();
    const next = mergeConfig(current as Record<string, any>, update as Record<string, any>);
    saveRuntimeConfig(next);
    return next;
}

export function updatePlatformConfig(platform: keyof Pick<Config, 'whatsapp' | 'telegram' | 'signal' | 'imessage' | 'discord'>, updates: Record<string, any>): RuntimeConfig {
    return updateRuntimeConfig({ [platform]: updates } as RuntimeConfig);
}
