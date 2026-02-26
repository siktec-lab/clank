import { tool } from 'ai'
import { z } from 'zod'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { EventEmitter } from 'events'

const JOBS_FILE = path.join(os.homedir(), '.clank', 'cron-jobs.json')

interface CronJob {
    id: string
    type: 'delayed' | 'recurring' | 'cron'
    platform: string
    chatId: string
    sessionKey: string
    message: string
    description: string
    invokeAgent: boolean
    createdAt: number
    executeAt?: number
    intervalMs?: number
    cron?: string
    lastRun?: number | null
    runCount?: number
}

interface CronContext {
    platform: string
    chatId: string | null
    sessionKey: string | null
}

/**
 * Cron scheduler state management
 */
class CronScheduler extends EventEmitter {
    jobs: Map<string, CronJob>
    timers: Map<string, NodeJS.Timeout>

    constructor() {
        super()
        this.jobs = new Map()
        this.timers = new Map()
        this.ensureDir()
        this.loadJobs()
    }

    ensureDir(): void {
        const dir = path.dirname(JOBS_FILE)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
    }

    loadJobs(): void {
        try {
            if (fs.existsSync(JOBS_FILE)) {
                const data: CronJob[] = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf-8'))
                for (const job of data) {
                    this.jobs.set(job.id, job)
                    this.scheduleJob(job)
                }
                console.log(`[Cron] Loaded ${this.jobs.size} jobs`)
            }
        } catch (err: any) {
            console.error('[Cron] Failed to load jobs:', err.message)
        }
    }

    saveJobs(): void {
        try {
            const data = Array.from(this.jobs.values())
            fs.writeFileSync(JOBS_FILE, JSON.stringify(data, null, 2))
        } catch (err: any) {
            console.error('[Cron] Failed to save jobs:', err.message)
        }
    }

    generateId(): string {
        return `cron_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`
    }

    scheduleDelayed(params: { platform: string, chatId: string, message: string, delaySeconds: number, description?: string, sessionKey: string, invokeAgent?: boolean }) {
        const { platform, chatId, message, delaySeconds, description, sessionKey, invokeAgent } = params
        const id = this.generateId()
        const executeAt = Date.now() + (delaySeconds * 1000)

        const job: CronJob = {
            id, type: 'delayed', platform, chatId, sessionKey, message, executeAt,
            description: description || `Send in ${delaySeconds}s`,
            invokeAgent: invokeAgent || false,
            createdAt: Date.now()
        }

        this.jobs.set(id, job)
        this.saveJobs()
        this.scheduleJob(job)

        return { success: true, jobId: id, executeAt: new Date(executeAt).toISOString() }
    }

    scheduleRecurring(params: { platform: string, chatId: string, message: string, intervalSeconds: number, description?: string, sessionKey: string, invokeAgent?: boolean }) {
        const { platform, chatId, message, intervalSeconds, description, sessionKey, invokeAgent } = params
        const id = this.generateId()

        const job: CronJob = {
            id, type: 'recurring', platform, chatId, sessionKey, message,
            intervalMs: intervalSeconds * 1000,
            description: description || `Every ${intervalSeconds}s`,
            invokeAgent: invokeAgent || false,
            createdAt: Date.now(), lastRun: null, runCount: 0
        }

        this.jobs.set(id, job)
        this.saveJobs()
        this.scheduleJob(job)

        return { success: true, jobId: id, intervalSeconds }
    }

    scheduleCron(params: { platform: string, chatId: string, message: string, cron: string, description?: string, sessionKey: string, invokeAgent?: boolean }) {
        const { platform, chatId, message, cron, description, sessionKey, invokeAgent } = params
        const id = this.generateId()

        const job: CronJob = {
            id, type: 'cron', platform, chatId, sessionKey, message, cron,
            description: description || `Cron: ${cron}`,
            invokeAgent: invokeAgent || false,
            createdAt: Date.now(), lastRun: null, runCount: 0
        }

        this.jobs.set(id, job)
        this.saveJobs()
        this.scheduleJob(job)

        return { success: true, jobId: id, cron, nextRun: this.getNextCronRun(cron)?.toISOString() }
    }

    list() {
        return Array.from(this.jobs.values()).map(job => ({
            id: job.id, type: job.type, platform: job.platform,
            description: job.description,
            createdAt: new Date(job.createdAt).toISOString(),
            lastRun: job.lastRun ? new Date(job.lastRun).toISOString() : null,
            runCount: job.runCount || 0,
            ...(job.type === 'delayed' && { executeAt: job.executeAt ? new Date(job.executeAt).toISOString() : null }),
            ...(job.type === 'recurring' && { intervalSeconds: job.intervalMs ? job.intervalMs / 1000 : null }),
            ...(job.type === 'cron' && { cron: job.cron })
        }))
    }

    cancel(jobId: string) {
        const job = this.jobs.get(jobId)
        if (!job) return { success: false, error: 'Job not found' }

        if (this.timers.has(jobId)) {
            clearTimeout(this.timers.get(jobId))
            clearInterval(this.timers.get(jobId))
            this.timers.delete(jobId)
        }

        this.jobs.delete(jobId)
        this.saveJobs()
        return { success: true, message: `Cancelled job ${jobId}` }
    }

    scheduleJob(job: CronJob) {
        if (this.timers.has(job.id)) {
            clearTimeout(this.timers.get(job.id))
            clearInterval(this.timers.get(job.id))
        }

        if (job.type === 'delayed' && job.executeAt) {
            const delay = job.executeAt - Date.now()
            if (delay > 0) {
                this.timers.set(job.id, setTimeout(() => this.executeJob(job), delay))
            } else {
                this.executeJob(job)
            }
        } else if (job.type === 'recurring' && job.intervalMs) {
            this.timers.set(job.id, setInterval(() => this.executeJob(job), job.intervalMs))
        } else if (job.type === 'cron' && job.cron) {
            this.scheduleCronRun(job)
        }
    }

    scheduleCronRun(job: CronJob) {
        if (!job.cron) return
        const nextRun = this.getNextCronRun(job.cron)
        if (!nextRun) return

        const delay = nextRun.getTime() - Date.now()
        if (delay > 0) {
            this.timers.set(job.id, setTimeout(() => {
                this.executeJob(job)
                this.scheduleCronRun(job)
            }, delay))
        }
    }

    getNextCronRun(cronExpr: string): Date | null {
        try {
            const parts = cronExpr.trim().split(/\s+/)
            if (parts.length !== 5) return null

            const [minute, hour] = parts
            const now = new Date()
            const next = new Date(now)

            next.setSeconds(0)
            next.setMilliseconds(0)
            next.setMinutes(minute === '*' ? now.getMinutes() : parseInt(minute))
            next.setHours(hour === '*' ? now.getHours() : parseInt(hour))

            if (next <= now) next.setDate(next.getDate() + 1)
            return next
        } catch {
            return null
        }
    }

    executeJob(job: CronJob) {
        console.log(`[Cron] Executing job ${job.id}: ${job.description}`)
        job.lastRun = Date.now()
        job.runCount = (job.runCount || 0) + 1
        this.saveJobs()

        this.emit('execute', {
            jobId: job.id,
            platform: job.platform,
            chatId: job.chatId,
            sessionKey: job.sessionKey,
            message: job.message,
            invokeAgent: job.invokeAgent || false
        })

        if (job.type === 'delayed') this.cancel(job.id)
    }

    stop() {
        for (const timer of this.timers.values()) {
            clearTimeout(timer)
            clearInterval(timer)
        }
        this.timers.clear()
    }
}

// Global scheduler instance
const scheduler = new CronScheduler()

// Context holder for current session info
let currentContext: CronContext = { platform: 'unknown', chatId: '', sessionKey: '' }

/**
 * Set the current context for tool calls
 */
export function setContext(ctx: Partial<CronContext>) {
    currentContext = { ...currentContext, ...ctx }
}

/**
 * Get the scheduler instance (for event subscription)
 */
export function getScheduler() {
    return scheduler
}

/**
 * Get the Cron tools
 */
export function getCronTools() {
    return {
        cron_schedule_delayed: (() => {
            const params = z.object({
                message: z.string().describe('Message to send, or task for the agent if invoke_agent is true'),
                delay_seconds: z.number().positive().describe('Delay in seconds before sending'),
                description: z.string().optional().describe('Human-readable description of the reminder'),
                invoke_agent: z.boolean().optional().describe('If true, the agent will process this message and respond. If false (default), just sends the message.')
            })
            return tool({
                description: 'Schedule a one-time task after a delay. Use for reminders like "remind me in 30 minutes". Set invoke_agent=true to have the agent process the message and respond.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const result = scheduler.scheduleDelayed({
                        platform: currentContext.platform || 'unknown',
                        chatId: currentContext.chatId || '',
                        sessionKey: currentContext.sessionKey || '',
                        message: args.message,
                        delaySeconds: args.delay_seconds,
                        description: args.description,
                        invokeAgent: args.invoke_agent
                    })
                    return JSON.stringify(result, null, 2)
                }
            })
        })(),

        cron_schedule_recurring: (() => {
            const params = z.object({
                message: z.string().describe('Message to send, or task for the agent if invoke_agent is true'),
                interval_seconds: z.number().positive().describe('Interval in seconds between executions'),
                description: z.string().optional().describe('Human-readable description'),
                invoke_agent: z.boolean().optional().describe('If true, the agent will process this message and respond each time.')
            })
            return tool({
                description: 'Schedule a recurring task at regular intervals. Set invoke_agent=true to have the agent process and respond each time.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const result = scheduler.scheduleRecurring({
                        platform: currentContext.platform || 'unknown',
                        chatId: currentContext.chatId || '',
                        sessionKey: currentContext.sessionKey || '',
                        message: args.message,
                        intervalSeconds: args.interval_seconds,
                        description: args.description,
                        invokeAgent: args.invoke_agent
                    })
                    return JSON.stringify(result, null, 2)
                }
            })
        })(),

        cron_schedule_cron: (() => {
            const params = z.object({
                message: z.string().describe('Message to send, or task for the agent if invoke_agent is true'),
                cron: z.string().describe('Cron expression: "minute hour day month weekday"'),
                description: z.string().optional().describe('Human-readable description'),
                invoke_agent: z.boolean().optional().describe('If true, the agent will process this message and respond each time.')
            })
            return tool({
                description: 'Schedule a task using cron expression. Format: "minute hour day month weekday". Examples: "0 9 * * *" for 9am daily. Set invoke_agent=true to have the agent process and respond.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const result = scheduler.scheduleCron({
                        platform: currentContext.platform || 'unknown',
                        chatId: currentContext.chatId || '',
                        sessionKey: currentContext.sessionKey || '',
                        message: args.message,
                        cron: args.cron,
                        description: args.description,
                        invokeAgent: args.invoke_agent
                    })
                    return JSON.stringify(result, null, 2)
                }
            })
        })(),

        cron_list_scheduled: tool({
            description: 'List all scheduled jobs (reminders, recurring messages, cron jobs).',
            inputSchema: z.object({}),
            execute: async () => {
                const jobs = scheduler.list()
                return jobs.length > 0
                    ? `Scheduled jobs:\n${JSON.stringify(jobs, null, 2)}`
                    : 'No scheduled jobs'
            }
        }),

        cron_cancel_scheduled: (() => {
            const params = z.object({
                job_id: z.string().describe('The job ID to cancel')
            })
            return tool({
                description: 'Cancel a scheduled job by its ID.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    const result = scheduler.cancel(args.job_id)
                    return JSON.stringify(result, null, 2)
                }
            })
        })()
    }
}

export default { getCronTools, setContext, getScheduler }
