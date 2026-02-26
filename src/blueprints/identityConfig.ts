import { readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

/**
 * Resolves environment variables for any string value that starts with $.
 * For example, "$POLYMARKET_PK" -> process.env.POLYMARKET_PK.
 */
function resolveEnvVars(obj: any): any {
    if (typeof obj === 'string') {
        if (obj.startsWith('$')) {
            const envVar = obj.slice(1)
            return process.env[envVar] || ''
        }
        return obj
    }
    
    if (Array.isArray(obj)) {
        return obj.map(item => resolveEnvVars(item))
    }
    
    if (typeof obj === 'object' && obj !== null) {
        const resolved: any = {}
        for (const key in obj) {
            resolved[key] = resolveEnvVars(obj[key])
        }
        return resolved
    }
    
    return obj
}

/**
 * Loads the config.json for a given identity, if it exists.
 * Values starting with $ are resolved from environment variables.
 */
export function loadIdentityConfig(identity: string): any {
    const configPath = join(__dirname, '../../data/identities', identity, 'config.json')
    
    if (!existsSync(configPath)) {
        return {}
    }
    
    try {
        const fileContent = readFileSync(configPath, 'utf-8')
        const parsedJson = JSON.parse(fileContent)
        return resolveEnvVars(parsedJson)
    } catch (e: any) {
        console.error(`[IdentityConfig] Error loading config.json for identity '${identity}':`, e.message)
        return {}
    }
}
