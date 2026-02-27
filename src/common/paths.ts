import path from 'path'
import os from 'os'
import { fileURLToPath } from 'url'
import { envString } from './env.js'

export function dirnameFromMetaUrl(metaUrl: string): string {
    return path.dirname(fileURLToPath(metaUrl))
}

/**
 * Resolve workspace directory with env override fallback
 * Priority: CLANK_WORKSPACE env var > fallback to ~/clank
 */
export function getWorkspacePath(): string {
    const envPath = envString(process.env.CLANK_WORKSPACE, '')
    if (envPath) {
        if (envPath.startsWith('~')) {
            return path.join(os.homedir(), envPath.slice(1))
        }
        return path.resolve(envPath)
    }
    return path.join(os.homedir(), 'clank')
}

/**
 * Data directory: WORKSPACE/data
 */
export function getDataDir(): string {
    return path.join(getWorkspacePath(), 'data')
}

/**
 * Identities directory: WORKSPACE/data/identities
 */
export function getIdentitiesDir(): string {
    return path.join(getDataDir(), 'identities')
}

/**
 * Identity config path: WORKSPACE/data/identities/IDENTITY_NAME/config.json
 */
export function getIdentityConfigPath(identity: string): string {
    return path.join(getIdentitiesDir(), identity, 'config.json')
}

/**
 * Transcripts directory: WORKSPACE/data/transcripts
 */
export function getTranscriptsDir(): string {
    return path.join(getDataDir(), 'transcripts')
}

/**
 * Runtime config directory: WORKSPACE/data/runtime
 */
export function getRuntimeDir(): string {
    return path.join(getDataDir(), 'runtime')
}

/**
 * Runtime config file: WORKSPACE/data/runtime/config.runtime.json
 */
export function getRuntimeConfigPath(): string {
    return path.join(getRuntimeDir(), 'config.runtime.json')
}

/**
 * WhatsApp session auth directory
 * For CLI setup flow: appDir/auth_whatsapp
 * For runtime: WORKSPACE/auth_whatsapp
 */
export function getWhatsAppAuthDir(appDir?: string): string {
    if (appDir) {
        return path.join(appDir, 'auth_whatsapp')
    }
    return path.join(getWorkspacePath(), 'auth_whatsapp')
}

/**
 * Cron jobs file in home directory
 */
export function getCronJobsPath(): string {
    return path.join(os.homedir(), '.clank', 'cron-jobs.json')
}

/**
 * imsg tool path with fallback
 */
export function getImsgToolPath(): string {
    const envPath = process.env.IMSG_PATH
    if (envPath) {
        return envPath
    }
    return path.join(os.homedir(), 'bin', 'imsg')
}

/**
 * Memory manager directory
 */
export function getMemoryDir(): string {
    return path.join(getWorkspacePath(), 'memory')
}
