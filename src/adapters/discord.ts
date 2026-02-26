import { Client, GatewayIntentBits, Partials, Message as DiscordMessage } from 'discord.js'
import BaseAdapter from './base.js'
import { Message } from '../types/index.js'

/**
 * Discord adapter using discord.js
 * Supports text and image messages
 */
export default class DiscordAdapter extends BaseAdapter {
    platform = 'discord'
    client: Client | null

    constructor(config: any) {
        super(config)
        this.client = null
    }

    async start(): Promise<void> {
        if (!this.config.token) {
            throw new Error('Discord bot token is required. Get one from the Discord Developer Portal')
        }

        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.DirectMessages
            ],
            partials: [Partials.Channel, Partials.Message]
        })

        // Handle incoming messages
        this.client.on('messageCreate', async (msg: DiscordMessage) => {
            await this.handleMessage(msg)
        })

        // Handle errors
        this.client.on('error', (err: any) => {
            console.error('[Discord] Error:', err.message)
        })

        this.client.once('clientReady', async () => {
            let p: any
            try { p = await import('@clack/prompts') } catch (e) { p = { log: { success: console.log } } }
            p.log.success(`[Discord] Connected as ${this.client?.user?.tag}`)
            p.log.success('[Discord] Adapter started')
        })

        await this.client.login(this.config.token)
    }

    async stop(): Promise<void> {
        if (this.client) {
            this.client.destroy()
            this.client = null
        }
        console.log('[Discord] Adapter stopped')
    }

    async sendMessage(chatId: string, text: string): Promise<void> {
        if (!this.client) {
            throw new Error('Discord not connected')
        }

        const channel = await this.client.channels.fetch(chatId)
        if (!channel || !channel.isSendable()) {
             throw new Error(`Invalid or non-sendable channel ID: ${chatId}`)
        }

        // Discord has a 2000 character limit per message
        if (text.length > 2000) {
            const chunks = this.splitMessage(text, 2000)
            for (const chunk of chunks) {
                await channel.send(chunk)
            }
        } else {
            await channel.send(text)
        }
    }

    splitMessage(text: string, maxLength: number): string[] {
        const chunks = []
        let remaining = text
        while (remaining.length > 0) {
            if (remaining.length <= maxLength) {
                chunks.push(remaining)
                break
            }
            // Find a good break point
            let breakPoint = remaining.lastIndexOf('\n', maxLength)
            if (breakPoint === -1 || breakPoint < maxLength / 2) {
                breakPoint = remaining.lastIndexOf(' ', maxLength)
            }
            if (breakPoint === -1 || breakPoint < maxLength / 2) {
                breakPoint = maxLength
            }
            chunks.push(remaining.substring(0, breakPoint))
            remaining = remaining.substring(breakPoint).trim()
        }
        return chunks
    }

    async sendTyping(chatId: string): Promise<void> {
        if (!this.client) return
        try {
            const channel = await this.client.channels.fetch(chatId)
            if (channel && channel.isSendable()) {
                await channel.sendTyping()
            }
        } catch (err) {
            // Ignore
        }
    }

    async handleMessage(msg: DiscordMessage): Promise<void> {
        // Ignore bot messages
        if (msg.author.bot) return

        const chatId = msg.channelId
        const isGroup = msg.guild !== null
        const sender = msg.author.id

        // Extract text
        let text = msg.content || ''

        // Check for image attachments
        let image = null
        if (msg.attachments.size > 0) {
            const attachment = msg.attachments.first()
            if (attachment && attachment.contentType && attachment.contentType.startsWith('image/')) {
                try {
                    const response = await fetch(attachment.url)
                    const buffer = Buffer.from(await response.arrayBuffer())
                    image = {
                        data: buffer.toString('base64'),
                        mediaType: attachment.contentType
                    }
                    console.log(`[Discord] Image downloaded, size: ${buffer.length}`)
                    if (!text) {
                        text = '[Image]'
                    }
                } catch (err: any) {
                    console.error('[Discord] Failed to download image:', err.message)
                }
            }
        }

        if (!text && !image) return

        // Check for bot mention
        const botId = this.client?.user?.id
        const botMentioned = botId && msg.mentions.has(botId)

        // Remove bot mention from text
        if (botMentioned && botId) {
            // Regex to match <@ID> or <@!ID>
            const mentionRegex = new RegExp(`<@!?${botId}>`, 'g')
            text = text.replace(mentionRegex, '').trim()
        }

        const message: Message = {
            id: msg.id,
            chatId,
            text,
            isGroup,
            sender,
            mentions: botMentioned ? ['self'] : [],
            image: image ? image : undefined,
            raw: msg
        }

        if (!this.shouldRespond(message, this.config)) {
            return
        }

        this.emitMessage(message)
    }
}
