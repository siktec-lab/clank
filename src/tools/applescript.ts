import { tool } from 'ai';
import { z } from 'zod';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Run an AppleScript snippet via osascript
 */
async function runOsascript(script: string) {
    try {
        const { stdout, stderr } = await execFileAsync('osascript', ['-e', script], {
            timeout: 30000
        });
        return { success: true, output: stdout.trim(), stderr: stderr.trim() || undefined };
    } catch (err: any) {
        return { success: false, error: err.message, stderr: err.stderr?.trim() };
    }
}

/**
 * Create the AppleScript MCP Server with macOS automation tools
 */
export function getAppleScriptTools() {
    if (process.platform !== 'darwin') {
        console.log('[AppleScript] Not on macOS, skipping AppleScript tools');
        return {};
    }

    console.log('[AppleScript] Tools available');

    return {
        applescript_run_script: tool({
            description: 'Execute arbitrary AppleScript code via osascript. Returns stdout/stderr. Use for macOS automation — controlling apps, system actions, UI scripting, etc.',
            inputSchema: z.object({
                script: z.string().describe('The AppleScript code to execute')
            }),
            execute: async ({ script }: { script: string }) => {
                const result = await runOsascript(script);
                return JSON.stringify(result, null, 2);
            }
        }),

        applescript_list_apps: tool({
            description: 'List currently running (foreground) applications on macOS.',
            inputSchema: z.object({}),
            execute: async () => {
                const result = await runOsascript(
                    'tell application "System Events" to get name of every process whose background only is false'
                );
                return result.success
                    ? `Running apps: ${result.output}`
                    : `Error: ${result.error}`;
            }
        }),

        applescript_activate_app: tool({
            description: 'Bring a macOS application to the foreground.',
            inputSchema: z.object({
                app_name: z.string().describe('Name of the application to activate (e.g. "Safari", "Finder")')
            }),
            execute: async ({ app_name }: { app_name: string }) => {
                const result = await runOsascript(
                    `tell application "${app_name}" to activate`
                );
                return result.success
                    ? `Activated ${app_name}`
                    : `Error: ${result.error}`;
            }
        }),

        applescript_display_notification: tool({
            description: 'Show a macOS notification banner.',
            inputSchema: z.object({
                message: z.string().describe('Notification body text'),
                title: z.string().optional().describe('Notification title')
            }),
            execute: async ({ message, title }: { message: string; title?: string }) => {
                const titlePart = title
                    ? ` with title "${title}"`
                    : '';
                const result = await runOsascript(
                    `display notification "${message}"${titlePart}`
                );
                return result.success
                    ? 'Notification displayed'
                    : `Error: ${result.error}`;
            }
        })
    };
}

export default { getAppleScriptTools };
