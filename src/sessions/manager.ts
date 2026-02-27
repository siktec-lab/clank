import fs from 'fs'
import path from 'path'
import { dirnameFromMetaUrl } from '../common/paths.js'

const __dirname = dirnameFromMetaUrl(import.meta.url)
const TRANSCRIPTS_DIR = path.join(__dirname, '..', '..', 'data', 'transcripts')

interface TranscriptEntry {
    role: string
    content: any
    timestamp: number
    [key: string]: any
}

interface InternalSession {
    key: string
    lastRunId: string | null
    lastActivity: number
    transcript: TranscriptEntry[]
}

/**
 * Session manager with JSONL transcript storage
 */
export default class SessionManager {
    sessions: Map<string, InternalSession>

    constructor() {
        this.sessions = new Map()
        this.ensureTranscriptsDir()
    }

    ensureTranscriptsDir() {
        if (!fs.existsSync(TRANSCRIPTS_DIR)) {
            fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true })
        }
    }

    /**
   * Get or create a session by key
   * @param key - Session key
   * @returns Session state
   */
    getSession(key: string): InternalSession {
        if (!this.sessions.has(key)) {
            this.sessions.set(key, {
                key,
                lastRunId: null,
                lastActivity: Date.now(),
                transcript: []
            })
        }
        const session = this.sessions.get(key)!
        session.lastActivity = Date.now()
        return session
    }

    /**
   * Generate filename for a session's transcript
   * @param key - Session key
   * @returns Filename
   */
    getTranscriptFilename(key: string): string {
    // Sanitize key for filesystem
        const sanitized = key.replace(/[^a-zA-Z0-9_-]/g, '_')
        return path.join(TRANSCRIPTS_DIR, `${sanitized}.jsonl`)
    }

    /**
   * Append an entry to the session transcript
   * @param key - Session key
   * @param entry - Entry to append (role, content, timestamp)
   */
    appendTranscript(key: string, entry: Partial<TranscriptEntry>): void {
        const session = this.getSession(key)
        const timestampedEntry: TranscriptEntry = {
            role: entry.role || 'system',
            content: entry.content || '',
            ...entry,
            timestamp: entry.timestamp || Date.now()
        }

        // Add to in-memory transcript
        session.transcript.push(timestampedEntry)

        // Append to JSONL file
        const filename = this.getTranscriptFilename(key)
        const line = JSON.stringify(timestampedEntry) + '\n'
        fs.appendFileSync(filename, line, 'utf-8')
    }

    /**
   * Get recent transcript entries for context
   * @param key - Session key
   * @param limit - Max entries to return (default 50)
   * @returns Recent transcript entries
   */
    getTranscript(key: string, limit: number = 50): TranscriptEntry[] {
        const session = this.getSession(key)

        // If in-memory transcript is empty, try loading from file
        if (session.transcript.length === 0) {
            const filename = this.getTranscriptFilename(key)
            if (fs.existsSync(filename)) {
                try {
                    const content = fs.readFileSync(filename, 'utf-8')
                    const lines = content.trim().split('\n').filter(Boolean)
                    session.transcript = lines.map(line => JSON.parse(line))
                } catch (err) {
                    console.error(`Error loading transcript for ${key}:`, err)
                }
            }
        }

        // Return last N entries
        return session.transcript.slice(-limit)
    }

    /**
   * Set the last run ID for a session
   * @param key - Session key
   * @param runId - Run ID
   */
    setLastRunId(key: string, runId: string): void {
        const session = this.getSession(key)
        session.lastRunId = runId
    }

    /**
   * Get the last run ID for a session
   * @param key - Session key
   * @returns Last run ID
   */
    getLastRunId(key: string): string | null {
        const session = this.getSession(key)
        return session.lastRunId
    }
}
