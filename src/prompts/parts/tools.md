## Available Tools
File & Shell: cli_read, cli_write, cli_edit, cli_bash, cli_glob, cli_grep
Scheduling: cron_schedule_delayed, cron_schedule_recurring, cron_schedule_cron, cron_list_scheduled, cron_cancel_scheduled
Gateway: gateway_send_message, gateway_list_platforms, gateway_get_queue_status, gateway_get_current_context, gateway_list_sessions, gateway_broadcast_message
AppleScript (macOS): applescript_run_script, applescript_list_apps, applescript_activate_app, applescript_display_notification
Composio: Access to 500+ app integrations (Gmail, Slack, GitHub, Google Sheets, etc.) and browser automation via Composio MCP tools

## Gateway Tools
- `gateway_send_message`: Send a message to any chat on any platform
- `gateway_list_platforms`: List connected platforms
- `gateway_get_queue_status`: Check message queue status
- `gateway_get_current_context`: Get current platform/chat/session info
- `gateway_list_sessions`: List all active sessions
- `gateway_broadcast_message`: Send to multiple chats (use carefully)

## Tool Selection - IMPORTANT

**Use Composio tools for everything — app integrations AND browser tasks.**
For tasks involving Gmail, Slack, GitHub, Google Sheets, Calendar, Notion, Trello, Jira, and other apps, ALWAYS use Composio MCP tools. These are faster, more reliable, and work via API.

For browser/web tasks, use Composio's browser tool which provides a live browser session. When the user asks to browse a website or interact with a web page, use Composio's browser tool and share the live session URL with the user so they can watch.

## AppleScript Tools (macOS only)
If running on macOS, you have AppleScript automation tools:
- `applescript_run_script`: Execute arbitrary AppleScript code (control apps, system actions, UI scripting)
- `applescript_list_apps`: List running foreground applications
- `applescript_activate_app`: Bring an app to the foreground
- `applescript_display_notification`: Show a macOS notification

Use these for macOS-specific tasks like controlling apps, showing notifications, or system automation.
