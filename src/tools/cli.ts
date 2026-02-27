import { tool } from 'ai';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import {
    globFilesInDirectory,
    resolveWorkspacePath,
    safePathInWorkspace,
} from '../common/paths.js';

/**
 * Get CLI tools for file operations and shell commands.
 * All operations are scoped to the workspace directory.
 */
export function getCliTools(workspace: string = '~/clank') {

    // Resolve the absolute path of the workspace:
    const root = resolveWorkspacePath(workspace);

    // Ensure workspace directory exists
    if (!fs.existsSync(root)) {
        fs.mkdirSync(root, { recursive: true });
    }

    // Define CLI tools:
    return {

        // Tool to read a file's content
        cli_read: tool({
            description: 'Read the contents of a file in the workspace. Returns the file text. Use relative paths from the workspace root.',
            inputSchema: z.object({
                file_path: z.string().describe('Path to the file to read (relative to workspace, e.g. "MEMORY.md" or "memory/2025-01-15.md")')
            }),
            execute: async ({ file_path }: { file_path: string }) => {
                try {
                    const absPath = safePathInWorkspace(workspace, file_path);

                    // If file doesn't exist, return an error message instead of throwing
                    if (!fs.existsSync(absPath)) {
                        return JSON.stringify({
                            success: false,
                            error: `File not found: ${file_path}`
                        });
                    }

                    // For safety, limit file size to 512KB
                    const stat = fs.statSync(absPath);
                    if (stat.size > 512 * 1024) {
                        return JSON.stringify({ success: false, error: `File too large (${Math.round(stat.size / 1024)}KB). Max 512KB.` });
                    }

                    // Read and return file content
                    const content = fs.readFileSync(absPath, 'utf-8');
                    return JSON.stringify({
                        success: true,
                        path: file_path,
                        size: stat.size,
                        content
                    });
                } catch (err: any) {
                    return JSON.stringify({
                        success: false,
                        error: err.message
                    });
                }
            }
        }),

        // Tool to write or append to a file:
        cli_write: (() => {
            const params = z.object({
                file_path: z.string().describe('Path to the file to write (relative to workspace). Parent directories are created automatically.'),
                content: z.string().describe('The full content to write to the file'),
                append: z.boolean().optional().describe('If true, append to the file instead of overwriting. Default: false')
            });
            return tool({
                description: 'Write or create a file in the workspace. Creates parent directories automatically. By default overwrites; set append=true to append.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    try {
                        // Ensure the file path is within the workspace and get absolute path
                        const absPath = safePathInWorkspace(workspace, args.file_path);
                        const dir = path.dirname(absPath);

                        // Ensure parent directory exists
                        if (!fs.existsSync(dir)) {
                            fs.mkdirSync(dir, { recursive: true });
                        }
                        if (args.append) {
                            fs.appendFileSync(absPath, args.content, 'utf-8');
                        } else {
                            fs.writeFileSync(absPath, args.content, 'utf-8');
                        }

                        // Return success with file info
                        const stat = fs.statSync(absPath);
                        return JSON.stringify({
                            success: true,
                            path: args.file_path,
                            size: stat.size,
                            action: args.append ? 'appended' : 'written'
                        });
                    } catch (err: any) {
                        return JSON.stringify({
                            success: false,
                            error: err.message
                        });
                    }
                }
            });
        })(),

        // Tool to edit a file by finding and replacing text
        cli_edit: (() => {
            const params = z.object({
                file_path: z.string().describe('Path to the file to edit (relative to workspace)'),
                find: z.string().describe('The exact text to find in the file'),
                replace: z.string().describe('The replacement text'),
                all: z.boolean().optional().describe('If true, replace all occurrences. Default: false (first only)')
            });
            return tool({
                description: 'Edit a file by finding and replacing text. The find string must match exactly. Use cli_read first to see the current content.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    try {
                        const absPath = safePathInWorkspace(workspace, args.file_path);

                        // Check if file exists
                        if (!fs.existsSync(absPath)) {
                            return JSON.stringify({
                                success: false,
                                error: `File not found: ${args.file_path}`
                            });
                        }

                        // Check if text to find exists in the file:
                        let content = fs.readFileSync(absPath, 'utf-8');
                        if (!content.includes(args.find)) {
                            return JSON.stringify({
                                success: false,
                                error: 'Find text not found in file'
                            });
                        }

                        let count = 0;
                        if (args.all) {
                            while (content.includes(args.find)) {
                                content = content.replace(args.find, args.replace);
                                count++;
                                if (count > 1000) break; // safety
                            }
                        } else {
                            content = content.replace(args.find, args.replace);
                            count = 1;
                        }

                        fs.writeFileSync(absPath, content, 'utf-8');
                        return JSON.stringify({
                            success: true,
                            path: args.file_path,
                            replacements: count
                        });
                    } catch (err: any) {
                        return JSON.stringify({
                            success: false,
                            error: err.message
                        });
                    }
                }
            });
        })(),

        cli_bash: (() => {
            const params = z.object({
                command: z.string().describe('The shell command to execute'),
                timeout_seconds: z.number().optional().describe('Timeout in seconds (default: 30, max: 120)')
            });
            return tool({
                description: 'Execute a shell command in the workspace directory. Returns stdout, stderr, and exit code. Use for running scripts, installing packages, git operations, etc.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    try {
                        const timeoutMs = Math.min((args.timeout_seconds || 30), 120) * 1000;
                        const maxOutput = 50 * 1024; // 50KB

                        const result = execSync(args.command, {
                            cwd: root,
                            timeout: timeoutMs,
                            maxBuffer: maxOutput,
                            encoding: 'utf-8',
                            stdio: ['pipe', 'pipe', 'pipe'],
                            shell: process.platform === 'win32' ? 'cmd.exe' : '/bin/bash'
                        });

                        const output = result || '';
                        return JSON.stringify({
                            success: true,
                            exit_code: 0,
                            stdout: output.length > maxOutput ? output.slice(0, maxOutput) + '\n... (truncated)' : output,
                            stderr: ''
                        });
                    } catch (err: any) {
                        return JSON.stringify({
                            success: err.status === 0,
                            exit_code: err.status ?? 1,
                            stdout: (err.stdout || '').slice(0, 50 * 1024),
                            stderr: (err.stderr || '').slice(0, 50 * 1024),
                            error: err.message?.includes('TIMEOUT') ? 'Command timed out' : undefined
                        });
                    }
                }
            });
        })(),

        cli_glob: (() => {
            const params = z.object({
                pattern: z.string().describe('Glob pattern to match files (e.g. "*.md", "*.ts", "memory/*")'),
                max_results: z.number().optional().describe('Maximum number of results to return (default: 100)')
            });
            return tool({
                description: 'Find files in the workspace matching a glob pattern. Returns a list of relative file paths. Automatically skips node_modules, .git, and dist directories.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    try {
                        const max = Math.min(args.max_results || 100, 500);
                        const files = globFilesInDirectory(root, args.pattern, max);
                        const relativePaths = files.map(f => path.relative(root, f));
                        return JSON.stringify({
                            success: true,
                            pattern: args.pattern,
                            count: relativePaths.length,
                            files: relativePaths,
                            truncated: relativePaths.length >= max
                        });
                    } catch (err: any) {
                        return JSON.stringify({
                            success: false,
                            error: err.message
                        });
                    }
                }
            });
        })(),

        cli_grep: (() => {
            const params = z.object({
                pattern: z.string().describe('Text pattern to search for (case-insensitive substring match)'),
                file_pattern: z.string().optional().describe('Optional glob pattern to filter which files to search (e.g. "*.md"). Default: all files.'),
                max_results: z.number().optional().describe('Maximum number of matches to return (default: 50)')
            });
            return tool({
                description: 'Search for a text pattern across files in the workspace. Returns matching lines with file paths and line numbers. Case-insensitive.',
                inputSchema: params,
                execute: async (args: z.infer<typeof params>) => {
                    try {
                        const max = Math.min(args.max_results || 50, 200);
                        const fileGlob = args.file_pattern || '*';
                        const files = globFilesInDirectory(root, fileGlob, 500);
                        const searchPattern = args.pattern.toLowerCase();

                        const matches: { file: string, line: number, content: string }[] = [];

                        for (const filePath of files) {
                            if (matches.length >= max) break;

                            try {
                                const stat = fs.statSync(filePath);
                                // Skip files larger than 1MB
                                if (stat.size > 1024 * 1024) continue;

                                const content = fs.readFileSync(filePath, 'utf-8');
                                const lines = content.split('\n');

                                for (let i = 0; i < lines.length; i++) {
                                    if (matches.length >= max) break;
                                    if (lines[i].toLowerCase().includes(searchPattern)) {
                                        matches.push({
                                            file: path.relative(root, filePath),
                                            line: i + 1,
                                            content: lines[i].trim().slice(0, 200)
                                        });
                                    }
                                }
                            } catch {
                                // Skip unreadable files
                            }
                        }

                        return JSON.stringify({
                            success: true,
                            pattern: args.pattern,
                            matches_count: matches.length,
                            matches,
                            truncated: matches.length >= max
                        });
                    } catch (err: any) {
                        return JSON.stringify({
                            success: false,
                            error: err.message
                        });
                    }
                }
            });
        })()
    };
}

export default { getCliTools };
