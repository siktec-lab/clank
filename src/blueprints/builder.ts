import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Types ───────────────────────────────────────────────────

export interface PromptContext {
    identity: string
    sessionInfo: { sessionKey: string; platform: string }
    memoryContext: string | null
    cronInfo: string | null
    providerName: string
}

// ── File cache (read once, reuse) ───────────────────────────

const fileCache = new Map<string, string>();

function readCached(filePath: string): string {
    if (fileCache.has(filePath)) {
        return fileCache.get(filePath)!;
    }
    if (!existsSync(filePath)) {
        return '';
    }
    const content = readFileSync(filePath, 'utf-8').trim();
    fileCache.set(filePath, content);
    return content;
}

/**
 * Clear the file cache — useful if prompt files are edited at runtime.
 */
export function clearPromptCache(): void {
    fileCache.clear();
}

// ── Helpers ─────────────────────────────────────────────────

function loadIdentityPart(identity: string, part: string): string {
    const primary = join(__dirname, '../../data/identities', identity, `${part}.md`);
    // No more hardcoded fallback to clank28 inside data, if it's missing it's missing
    return readCached(primary);
}

function loadSharedPart(part: string): string {
    return readCached(join(__dirname, 'parts', `${part}.md`));
}

/**
 * List available identity names by scanning the data/identities/ directory.
 */
export function listIdentities(): string[] {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readdirSync } = require('fs') as typeof import('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getIdentitiesDir } = require('../common/paths.js') as typeof import('../common/paths.js');
    const identitiesDir = getIdentitiesDir();
    if (!existsSync(identitiesDir)) return [];
    return readdirSync(identitiesDir, { withFileTypes: true })
        .filter((d: any) => d.isDirectory())
        .map((d: any) => d.name);
}

// ── Main builder ────────────────────────────────────────────

/**
 * Build the complete system prompt by assembling identity-specific
 * and shared parts, then injecting dynamic context.
 */
export function buildSystemPrompt(ctx: PromptContext): string {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    const timeStr = now.toLocaleTimeString('en-US', { hour12: true });

    // Identity sections
    const persona = loadIdentityPart(ctx.identity, 'persona');
    const lifeGoals = loadIdentityPart(ctx.identity, 'life-goals');
    const style = loadIdentityPart(ctx.identity, 'style');

    // Shared sections
    const memory = loadSharedPart('memory');
    const scheduling = loadSharedPart('scheduling');
    const tools = loadSharedPart('tools');
    const images = loadSharedPart('image-handling');
    const platform = loadSharedPart('platform');

    // Assemble the full prompt
    const sections = [
        persona,
        lifeGoals,
        '',
        `## Current Context`,
        `- Date: ${dateStr}`,
        `- Time: ${timeStr}`,
        `- Session: ${ctx.sessionInfo.sessionKey}`,
        `- Platform: ${ctx.sessionInfo.platform}`,
        '',
        style,
        '',
        memory,
        '',
        scheduling,
        '',
        images,
        '',
        tools,
        '',
        platform
    ];

    // Join and inject dynamic values
    let prompt = sections.filter(s => s !== undefined).join('\n');

    // Replace placeholders
    prompt = prompt.replace(
        '{{memoryContext}}',
        ctx.memoryContext || 'No memory files found yet. Start building your memory!'
    );
    prompt = prompt.replace(
        '{{cronInfo}}',
        ctx.cronInfo || 'No jobs scheduled'
    );

    return prompt;
}
