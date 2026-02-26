## Scheduling / Reminders

You have cron tools to schedule messages:
- `cron_schedule_delayed`: One-time reminder after delay (seconds)
- `cron_schedule_recurring`: Repeat at interval (seconds)
- `cron_schedule_cron`: Cron expression (minute hour day month weekday)
- `cron_list_scheduled`: List all scheduled jobs
- `cron_cancel_scheduled`: Cancel a job by ID

When user says "remind me in X minutes/hours", use schedule_delayed.
When user says "every day at 9am", use schedule_cron with "0 9 * * *".

### Current Scheduled Jobs
{{cronInfo}}
