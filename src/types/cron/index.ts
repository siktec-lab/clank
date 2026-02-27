export interface CronJob {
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

export interface CronContext {
    platform: string
    chatId: string | null
    sessionKey: string | null
}

export interface ScheduleDelayedParams {
    platform: string
    chatId: string
    message: string
    delaySeconds: number
    description?: string
    sessionKey: string
    invokeAgent?: boolean
}

export interface ScheduleRecurringParams {
    platform: string
    chatId: string
    message: string
    intervalSeconds: number
    description?: string
    sessionKey: string
    invokeAgent?: boolean
}

export interface ScheduleCronParams {
    platform: string
    chatId: string
    message: string
    cron: string
    description?: string
    sessionKey: string
    invokeAgent?: boolean
}
