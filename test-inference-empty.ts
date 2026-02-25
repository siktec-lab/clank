import { tool } from 'ai';
import { z } from 'zod';

const scheduler = { list: () => [] };

export const t = tool({
    description: 'List all scheduled jobs (reminders, recurring messages, cron jobs).',
    parameters: z.object({}),
    execute: async () => {
        const jobs = scheduler.list()
        return jobs.length > 0
            ? `Scheduled jobs:\n${JSON.stringify(jobs, null, 2)}`
            : 'No scheduled jobs'
    }
});
