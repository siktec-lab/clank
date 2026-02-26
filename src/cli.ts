#!/usr/bin/env node

import 'dotenv/config'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'
import { execSync } from 'child_process'
import * as p from '@clack/prompts'
import pc from 'picocolors'
import * as http from 'http'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const isDist = __dirname.endsWith('dist')
const CONFIG_PATH = path.join(__dirname, isDist ? 'config.js' : 'config.ts')

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function animateLines(text: string, delayMs = 40): Promise<void> {
    const lines = text.split('\n')
    for (const line of lines) {
        console.log(line)
        await sleep(delayMs)
    }
}

async function printHeader(): Promise<void> {
    console.log('')
    try {
        let logo = execSync('npx oh-my-logo "CLANK" --filled --color --palette-colors "#FF0000,#000000"', {
            encoding: 'utf-8',
            stdio: ['pipe', 'pipe', 'pipe']
        })
        logo = logo.replace(/\x1b\[0m\x1b\[\?25h\x1b\[K[\s\n]*/g, '\n').trimEnd()
        await animateLines(logo, 60)
    } catch (err) {
        p.intro(pc.bgRed(pc.white(' CLANK CLI ')))
    }
    await sleep(60)
    console.log(pc.red('  Built with Composio and @clack/prompts\n'))
}

async function getConfiguredProvider(): Promise<string> {
    try {
        const content = readFileSync(CONFIG_PATH, 'utf-8')
        const match = content.match(/provider:\s*'([^']*)'/)
        return match ? match[1] : 'claude'
    } catch {
        return 'claude'
    }
}

async function updateConfig(platform: string, updates: Record<string, any>): Promise<void> {
    try {
        let content = readFileSync(CONFIG_PATH, 'utf-8')
        for (const [key, value] of Object.entries(updates)) {
            const valueStr = typeof value === 'string' ? `'${value}'` : value
            const platformRegex = new RegExp(`(${platform}:\\s*\\{[^}]*${key}:\\s*)([^,\\n}]+)`, 's')
            if (platformRegex.test(content)) {
                content = content.replace(platformRegex, `$1${valueStr}`)
            }
        }
        writeFileSync(CONFIG_PATH, content)
    } catch (err: any) {
        p.log.error('Failed to update config: ' + err.message)
    }
}

async function updateConfigFull(platform: string, updates: Record<string, any>): Promise<void> {
    try {
        let content = readFileSync(CONFIG_PATH, 'utf-8')
        for (const [key, value] of Object.entries(updates)) {
            let valueStr
            if (Array.isArray(value)) {
                valueStr = JSON.stringify(value).replace(/"/g, "'")
            } else if (typeof value === 'string') {
                valueStr = `'${value}'`
            } else {
                valueStr = value
            }
            const platformRegex = new RegExp(`(${platform}:\\s*\\{[^}]*${key}:\\s*)(\\[[^\\]]*\\]|[^,\\n}]+)`, 's')
            if (platformRegex.test(content)) {
                content = content.replace(platformRegex, `$1${valueStr}`)
            }
        }
        writeFileSync(CONFIG_PATH, content)
    } catch (err: any) {
        p.log.error('Failed to update config: ' + err.message)
    }
}

async function mainMenu(): Promise<void> {
    await printHeader()

    const defaultProvider = await getConfiguredProvider()
    p.note(`Current Provider: ${defaultProvider}`, 'Settings')

    const choice = await p.select({
        message: 'What would you like to do?',
        options: [
            { value: 'chat', label: '1) Terminal chat', hint: 'talk to the assistant (uses Gateway if running)' },
            { value: 'gateway', label: '2) Start Server (Foreground)', hint: 'run the main daemon explicitly here' },
            { value: 'gateway-bg', label: '3) Start Server (Background)', hint: 'spawn the daemon in the background' },
            { value: 'stop', label: '4) Stop Server', hint: 'kill the active daemon' },
            { value: 'setup', label: '5) Setup adapters', hint: 'configure messaging platforms' },
            { value: 'config', label: '6) Show current config' },
            { value: 'test', label: '7) Test connection' },
            { value: 'provider', label: '8) Change provider' },
            { value: 'exit', label: '9) Exit' }
        ]
    })

    if (p.isCancel(choice)) {
        p.outro('Goodbye!')
        process.exit(0)
    }

    switch (choice) {
        case 'chat': return terminalChat()
        case 'gateway': return startGateway()
        case 'gateway-bg': return startGatewayBackground()
        case 'stop': return stopGateway()
        case 'setup': return setupWizard()
        case 'config': 
            showConfig()
            await p.text({ message: 'Press Enter to continue', initialValue: '' })
            return mainMenu()
        case 'test': return testConnection()
        case 'provider': return changeProvider()
        case 'exit':
            p.outro('Goodbye!')
            process.exit(0)
    }
}

async function isGatewayRunning(): Promise<boolean> {
    return new Promise(resolve => {
        const req = http.get('http://localhost:4096/api/status', res => {
            resolve(res.statusCode === 200)
        })
        // Add a tight timeout so we don't hang if the server is dead
        req.setTimeout(1000, () => {
            req.destroy()
            resolve(false)
        })
        req.on('error', () => resolve(false))
        req.end()
    })
}

async function startGateway(): Promise<void> {
    if (await isGatewayRunning()) {
        p.log.error('Gateway is already running on port 4096! Stop it first to run in foreground.')
        return
    }
    p.log.success(pc.green('Starting Clank Gateway...'))
    await import('./gateway.js')
}

async function startGatewayBackground(): Promise<void> {
    if (await isGatewayRunning()) {
        p.log.error('Gateway is already running on port 4096! (Background)')
        return
    }
    p.log.success(pc.green('Spawning Clank Gateway in background...'))
    const { spawn } = await import('child_process')
    const fs = await import('fs')
    const out = fs.openSync(path.join(process.cwd(), 'gateway.log'), 'a')
    const err = fs.openSync(path.join(process.cwd(), 'gateway.log'), 'a')

    // Spawn the compiled JS directly using node so it daemonizes properly across platforms
    const child = spawn('node', ['dist/cli.js', 'start'], {
        detached: true,
        stdio: ['ignore', out, err],
        cwd: path.join(__dirname, '..'), // run from root of project
    })
    child.unref()
    p.log.message('Gateway is now running in the background. (See gateway.log for output)')
}

async function stopGateway(): Promise<void> {
    const s = p.spinner()
    s.start('Checking for active Gateway...')
    if (!(await isGatewayRunning())) {
        s.stop(pc.yellow('No active Gateway found on port 4096.'))
        return
    }
    s.message('Sending stop signal to Gateway...')
    try {
        await new Promise<void>((resolve, reject) => {
            const req = http.request('http://localhost:4096/api/stop', { method: 'POST' }, res => {
                res.on('data', () => {})
                res.on('end', resolve)
            })
            req.on('error', reject)
            req.end()
        })
        s.stop(pc.green('Gateway shut down successfully.'))
    } catch (err: any) {
        s.stop(pc.red('Failed to stop Gateway: ' + err.message))
    }
}

// ── Setup Wizards ────────────────────────────────────────────────────────
async function setupWizard(): Promise<void> {
    const choice = await p.select({
        message: 'Which adapter would you like to configure?',
        options: [
            { value: 'whatsapp', label: '1) WhatsApp (scan QR code)' },
            { value: 'telegram', label: '2) Telegram (bot token)' },
            { value: 'signal', label: '3) Signal (signal-cli)' },
            { value: 'imessage', label: '4) iMessage (macOS only)' },
            { value: 'back', label: '5) Back to main menu' }
        ]
    })

    if (p.isCancel(choice) || choice === 'back') return mainMenu()

    switch (choice) {
        case 'whatsapp': await setupWhatsApp(); break;
        case 'telegram': await setupTelegram(); break;
        case 'signal': await setupSignal(); break;
        case 'imessage': await setupiMessage(); break;
    }
    await setupWizard()
}

async function setupWhatsApp(): Promise<void> {
    p.log.info(pc.cyan('📱 WhatsApp Setup'))
    const waAuthPath = path.join(__dirname, 'auth_whatsapp')
    
    if (existsSync(waAuthPath)) {
        p.log.success('WhatsApp is already authenticated!')
        const reauth = await p.confirm({ message: 'Re-authenticate (scan new QR)?' })
        if (reauth) {
            const fs = await import('fs')
            fs.rmSync(waAuthPath, { recursive: true, force: true })
        } else {
            await updateConfig('whatsapp', { enabled: true })
            p.log.success('WhatsApp enabled!')
            return
        }
    }

    const enable = await p.confirm({ message: 'Enable and authenticate WhatsApp now?' })
    if (!enable) {
        await updateConfig('whatsapp', { enabled: false })
        p.log.info('WhatsApp disabled.')
        return
    }

    p.log.info('Starting WhatsApp authentication. A QR code will appear below.')
    const s = p.spinner()
    s.start('Connecting...')
    
    try {
        const { default: WhatsAppAdapter } = await import('./adapters/whatsapp.js')
        const adapter = new WhatsAppAdapter({ enabled: true, allowedDMs: ['*'], allowedGroups: [], respondToMentionsOnly: true })

        await new Promise<void>((resolve, reject) => {
            let connected = false
            let timeout: NodeJS.Timeout | null = null
            const checkConnection = setInterval(() => {
                if (adapter.sock?.user?.id) {
                    connected = true
                    clearInterval(checkConnection)
                    if (timeout) clearTimeout(timeout)
                    resolve()
                }
            }, 1000)
            adapter.start().catch(reject)
            timeout = setTimeout(() => {
                clearInterval(checkConnection)
                if (!connected) {
                    adapter.stop().catch(() => {})
                    reject(new Error('Authentication timed out. Please try again.'))
                }
            }, 120000)
        })

        s.stop('WhatsApp authenticated successfully!')
        await adapter.stop()

        const groupChoice = await p.select({
            message: 'Group Message Settings:',
            options: [
                { value: 'all', label: '1) Respond in all groups (when @mentioned)' },
                { value: 'dms', label: '2) DMs only (ignore all groups)' },
                { value: 'specific', label: '3) Specific groups only' }
            ]
        })

        let allowedGroups: string[] = []
        if (groupChoice === 'all') {
            allowedGroups = ['*']
            p.log.success('Will respond in all groups when @mentioned')
        } else if (groupChoice === 'specific') {
            const groups = await p.text({ message: 'Enter group JIDs (comma-separated):' })
            if (!p.isCancel(groups)) {
                allowedGroups = groups.split(',').map(g => g.trim()).filter(Boolean)
            }
            p.log.success(`Will respond in ${allowedGroups.length} specific group(s)`)
        } else {
            p.log.success('DMs only - groups disabled')
        }
        await updateConfigFull('whatsapp', { enabled: true, allowedGroups })
    } catch (err: any) {
        s.stop('Authentication failed: ' + err.message)
    }
}

async function setupTelegram(): Promise<void> {
    p.log.info(pc.blue('🤖 Telegram Setup'))
    const enable = await p.confirm({ message: 'Enable Telegram adapter?' })
    if (enable) {
        const token = await p.text({ message: 'Enter your bot token:' })
        if (!p.isCancel(token) && token.trim()) {
            await updateConfig('telegram', { enabled: true, token: token.trim() })
            p.log.success('Telegram configured!')
        } else {
            p.log.warn('No token provided, Telegram not enabled.')
        }
    } else {
        await updateConfig('telegram', { enabled: false })
        p.log.info('Telegram disabled.')
    }
}

async function setupSignal(): Promise<void> {
    p.log.info(pc.cyan('🔒 Signal Setup'))
    const enable = await p.confirm({ message: 'Enable Signal adapter?' })
    if (enable) {
        const phone = await p.text({ message: 'Enter your Signal phone number (e.g., +1234567890):' })
        const cliPath = await p.text({ message: 'Path to signal-cli (press Enter for default):', initialValue: 'signal-cli' })
        if (!p.isCancel(phone) && phone.trim()) {
            await updateConfig('signal', {
                enabled: true,
                phoneNumber: phone.trim(),
                signalCliPath: p.isCancel(cliPath) || !cliPath.trim() ? 'signal-cli' : cliPath.trim()
            })
            p.log.success('Signal configured!')
        }
    } else {
        await updateConfig('signal', { enabled: false })
    }
}

async function setupiMessage(): Promise<void> {
    p.log.info(pc.yellow('💬 iMessage Setup (macOS only)'))
    const enable = await p.confirm({ message: 'Enable iMessage adapter?' })
    if (enable) {
        await updateConfig('imessage', { enabled: true })
        p.log.success('iMessage enabled!')
    } else {
        await updateConfig('imessage', { enabled: false })
    }
}

async function changeProvider(): Promise<void> {
    const currentProvider = await getConfiguredProvider()
    const newProvider = await p.select({
        message: `Change Provider (Current: ${currentProvider})`,
        options: [
            { value: 'openai', label: '1) OpenAI (GPT-4o)' },
            { value: 'anthropic', label: '2) Anthropic (Claude)' }
        ]
    })
    if (p.isCancel(newProvider)) return mainMenu()

    if (newProvider !== currentProvider) {
        try {
            let content = readFileSync(CONFIG_PATH, 'utf-8')
            content = content.replace(/provider:\s*'[^']*'/, `provider: '${newProvider}'`)
            writeFileSync(CONFIG_PATH, content)
            p.log.success(`Provider changed to: ${newProvider}`)
        } catch (err: any) {
            p.log.error('Failed to update config: ' + err.message)
        }
    }
    await mainMenu()
}

function showConfig(): void {
    p.log.info(pc.yellow('📋 Current Configuration:'))
    try {
        const configContent = readFileSync(CONFIG_PATH, 'utf-8')
        const lines = configContent.split('\n')
        const getPlatform = (idx: number) => {
            for (let i = idx; i >= 0; i--) {
                if (lines[i].includes('whatsapp:')) return 'WhatsApp'
                if (lines[i].includes('telegram:')) return 'Telegram'
                if (lines[i].includes('signal:')) return 'Signal'
                if (lines[i].includes('imessage:')) return 'iMessage'
            }
            return 'Unknown'
        }
        for (const line of lines) {
            if (line.includes('enabled:')) {
                const enabled = line.includes('true')
                const platform = getPlatform(lines.indexOf(line))
                p.log.message(`  ${platform}: ${enabled ? pc.green('✅ Enabled') : pc.dim('❌ Disabled')}`)
            }
        }
    } catch (err: any) {
        p.log.error('Could not read config: ' + err.message)
    }
}

async function testConnection(): Promise<void> {
    p.log.info(pc.cyan('🔍 Testing Connections...'))
    const waAuthPath = path.join(__dirname, 'auth_whatsapp')
    p.log.step(`WhatsApp: ${existsSync(waAuthPath) ? pc.green('✅ Auth folder exists') : pc.yellow('⚠️ Not authenticated yet')}`)
    try {
        const config = await import('./config.js')
        p.log.step(`Telegram: ${config.default.telegram?.token ? pc.green('✅ Token configured') : pc.yellow('⚠️ No token configured')}`)
        p.log.step(`Signal: ${config.default.signal?.phoneNumber ? pc.green('✅ Phone configured') : pc.yellow('⚠️ No phone configured')}`)
    } catch (err: any) {
        p.log.error('Could not load config: ' + err.message)
    }
    await p.text({ message: 'Press Enter to continue', initialValue: '' })
    await mainMenu()
}

// ── Terminal Chat ────────────────────────────────────────────────────────────
async function terminalChat(): Promise<void> {
    const isRunning = await isGatewayRunning()
    if (isRunning) {
        return thinClientChat()
    }

    p.intro(pc.red('Starting Local Isolated Terminal Chat...'))
    const selectedProvider = await getConfiguredProvider()
    p.log.info(`Using provider: ${selectedProvider}`)

    const s = p.spinner()
    s.start('Initializing agent with all MCP servers...')

    try {
        const { default: AIAgent } = await import('./agent/ai-agent.js')
        const { default: config } = await import('./config.js')
        const { Composio } = await import('@composio/core').catch(() => ({ Composio: null }))

        const mcpServers: any = {}
        if (Composio) {
            try {
                const composio = new Composio()
                const session = await composio.create(config.agentId || 'clank-terminal')
                mcpServers.composio = { type: 'http', url: session.mcp.url, headers: session.mcp.headers }
                p.log.success('Composio ready')
            } catch (err: any) {
                p.log.warn('Composio warning: ' + err.message)
            }
        }

        const agent = new AIAgent({
            maxTurns: config.agent?.maxTurns || 50,
            provider: selectedProvider,
            workspace: config.agent?.workspace || '~/clank',
            identity: config.agent?.identity || 'clank28',
        })

        if (agent.provider.initialize) {
            try {
                await agent.provider.initialize()
            } catch (err: any) {
                p.log.warn('Provider Init warning: ' + err.message)
            }
        }

        const sessionKey = `terminal:${Date.now()}`
        s.stop('Agent initialized')

        agent.cronScheduler.on('execute', async ({ jobId, message, invokeAgent }: any) => {
            p.note(`${message} (job: ${jobId})`, '⏰ Scheduled Cron')
            try {
                execSync('afplay /System/Library/Sounds/Glass.aiff &', { stdio: 'ignore' })
            } catch (e) {
                process.stdout.write('\x07')
            }

            if (invokeAgent) {
                try {
                    let fullReply = ''
                    for await (const chunk of agent.run({ message, sessionKey, platform: 'terminal', mcpServers })) {
                        if (chunk.type === 'text' && chunk.content) fullReply += chunk.content
                    }
                    if (fullReply) p.log.message(pc.cyan('Clank (Cron): ') + fullReply.trim())
                } catch (err: any) {
                    p.log.error('Cron Error: ' + err.message)
                }
            }
        })

        const canUseTool = async (toolName: string, input: any, options: any) => {
            if (toolName === 'AskUserQuestion') {
                const questions = input.questions || []
                for (const q of questions) {
                    if (q.options) {
                        const answer = await p.select({
                            message: `[Question]: ${q.question}`,
                            options: q.options.map((opt: any) => ({ value: opt.label, label: `${opt.label} - ${opt.description || ''}` }))
                        })
                        input.questions[0].answer = answer
                        return { behavior: 'allow', updatedInput: input }
                    } else {
                        const answer = await p.text({ message: `[Question]: ${q.question}` })
                        input.questions[0].answer = answer
                        return { behavior: 'allow', updatedInput: input }
                    }
                }
            }

            p.log.warn(`Tool approval needed: ${toolName}`)
            p.log.message(JSON.stringify(input, null, 2))
            const allow = await p.confirm({ message: 'Allow tool execution?' })
            if (allow) return { behavior: 'allow', updatedInput: input }
            return { behavior: 'deny', message: 'User denied the action.' }
        }

        p.log.info('Chat started! Type "exit" to end, "/model" to switch models.')

        while (true) {
            let text = await p.text({ message: 'You:' })
            if (p.isCancel(text)) break
            text = (text as string).trim()

            if (!text) continue
            if (['exit', 'quit', '/exit', '/quit'].includes(text.toLowerCase())) break

            if (text.toLowerCase() === '/model') {
                const models = agent.provider.getAvailableModels()
                const newModel = await p.select({
                    message: 'Select Model:',
                    options: models.map(m => ({ value: m.id, label: m.label }))
                })
                if (!p.isCancel(newModel)) {
                    agent.provider.setModel(newModel as string)
                    p.log.success(`Model set to: ${newModel}`)
                }
                continue
            }

            s.start('Thinking...')
            try {
                let firstText = true
                for await (const chunk of agent.run({ message: text, sessionKey, platform: 'terminal', mcpServers, canUseTool })) {
                    if (chunk.type === 'tool_use') {
                        s.message(`Running tool: ${chunk.name}...`)
                    } else if (chunk.type === 'text' && chunk.content && !chunk.isReasoning) {
                        if (firstText) {
                            s.stop()
                            process.stdout.write(pc.cyan('Clank:\n  '))
                            firstText = false
                        }
                        process.stdout.write(chunk.content)
                    }
                }
                if (firstText) s.stop()
                console.log('\n')
            } catch (err: any) {
                s.stop('Error: ' + err.message)
            }
        }

        agent.stopCron()
        p.outro('Goodbye!')
        process.exit(0)
    } catch (err: any) {
        p.log.error('Failed to start chat: ' + err.message)
        process.exit(1)
    }
}

async function thinClientChat(sessionKey: string = `cli:${Date.now()}`): Promise<void> {
    p.intro(pc.green('Connected to Active Gateway (Thin Client)'))
    p.log.info('Type "exit" to end chat.')

    while (true) {
        let text = await p.text({ message: 'You:' })
        if (p.isCancel(text)) break
        text = (text as string).trim()

        if (!text) continue
        if (['exit', 'quit', '/exit', '/quit'].includes(text.toLowerCase())) break

        const s = p.spinner()
        s.start('Thinking...')

        try {
            await new Promise<void>((resolve, reject) => {
                const req = http.request('http://localhost:4096/api/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                }, res => {
                    let firstText = true
                    res.on('data', chunk => {
                        const lines = chunk.toString().split('\n').filter(Boolean)
                        for (const line of lines) {
                            if (line.startsWith('data: ')) {
                                const data = line.slice(6)
                                if (data === '[DONE]') {
                                    if (firstText) s.stop()
                                    console.log('\n')
                                    resolve()
                                    return
                                }
                                try {
                                    const parsed = JSON.parse(data)
                                    if (parsed.type === 'tool_use') {
                                        s.message(`Running tool: ${parsed.name}...`)
                                    } else if (parsed.type === 'text' && parsed.content && !parsed.isReasoning) {
                                        if (firstText) {
                                            s.stop()
                                            process.stdout.write(pc.cyan('Clank:\n  '))
                                            firstText = false
                                        }
                                        process.stdout.write(parsed.content)
                                    } else if (parsed.type === 'error') {
                                        s.stop('Error: ' + parsed.error)
                                        resolve()
                                    }
                                } catch (e) {
                                    // Ignore parse chunks issue
                                }
                            }
                        }
                    })
                    res.on('end', resolve)
                    res.on('error', reject)
                })
                
                req.on('error', reject)
                req.write(JSON.stringify({ message: text, sessionKey }))
                req.end()
            })
        } catch (err: any) {
            s.stop('Error: ' + err.message)
        }
    }
    
    p.outro('Goodbye!')
    process.exit(0)
}

// ── Entry Point ──────────────────────────────────────────────────────────────
const args = process.argv.slice(2)
if (args.length === 0) {
    mainMenu().catch(err => {
        console.error('Error:', err)
        process.exit(1)
    })
} else {
    const command = args[0]
    switch (command) {
        case 'chat': terminalChat(); break;
        case 'start': startGateway(); break;
        case 'gateway-bg': startGatewayBackground(); break;
        case 'stop': stopGateway().then(() => process.exit(0)); break;
        case 'setup': setupWizard().then(() => process.exit(0)); break;
        case 'config': showConfig(); break;
        case 'help':
        case '--help':
        case '-h':
            printHeader()
            console.log('Commands:\n  chat, start, setup, config, help\nRun without arguments for interactive UI.')
            break
        default:
            console.log(`Unknown command: ${command}\nRun "clank help" for usage.`)
            process.exit(1)
    }
}
