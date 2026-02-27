import path from 'path'
import { fileURLToPath } from 'url'

export function dirnameFromMetaUrl(metaUrl: string): string {
    return path.dirname(fileURLToPath(metaUrl))
}
