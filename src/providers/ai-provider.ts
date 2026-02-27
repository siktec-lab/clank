import { streamText, tool } from 'ai'
import { openai } from '@ai-sdk/openai'
import { anthropic } from '@ai-sdk/anthropic'
import { BaseProvider } from './base-provider.js'

export class AIProvider extends BaseProvider {
    constructor(config: any = {}) {
        super(config)
    }

    get name(): string {
        return 'ai'
    }

    getAvailableModels(): { id: string, label: string }[] {
        return [
            { id: 'gpt-4o', label: 'GPT-4o' },
            { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
            { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet' }
        ]
    }

    abort(chatId: string): boolean {
        // Implement abort logic if needed, Vercel handle abortSignal inherently
        return false
    }

    async *query(params: any): AsyncGenerator<any, void, unknown> {
        const {
            prompt,
            chatId,
            mcpServers = {},
            allowedTools = [],
            maxTurns = 50,
            systemPrompt = null
        } = params

        // Resolve model instance
        let model: any
        const modelId = this.currentModel || 'gpt-4o'
        if (modelId.startsWith('claude')) {
            model = anthropic(modelId)
        } else {
            model = openai(modelId)
        }

        // Convert prompt to CoreMessage array
        const messages: any[] = []
        for await (const msg of prompt) {
            messages.push({
                role: msg.message.role,
                content: msg.message.content
            })
        }

        // Build tool mapping from provided tools
        const activeTools: Record<string, any> = {}
        if (allowedTools && typeof allowedTools === 'object' && !Array.isArray(allowedTools)) {
             Object.assign(activeTools, allowedTools)
        }

        try {
            const result = streamText({
                model,
                messages,
                system: systemPrompt || undefined,
                tools: activeTools,
                maxSteps: maxTurns
            } as any)

            console.log('[DEBUG] Tools passed to streamText:', Object.keys(activeTools))
            for await (const part of result.fullStream) {
                console.log('[DEBUG] Stream part:', part.type, JSON.stringify(part).substring(0, 200))
                if (part.type === 'text-delta') {
                    yield {
                        type: 'stream_event',
                        event: { type: 'content_block_delta', delta: { type: 'text_delta', text: (part as any).textDelta || (part as any).text } }
                    }
                } else if (part.type === 'tool-call') {
                    console.log('[DEBUG] Tool call:', part.toolName, (part as any).args || (part as any).input)
                    yield {
                        type: 'stream_event',
                        event: { type: 'content_block_start', content_block: { type: 'tool_use', name: part.toolName, id: part.toolCallId, input: (part as any).input || (part as any).args } }
                    }
                } else if (part.type === 'tool-result') {
                    console.log('[DEBUG] Tool result:', JSON.stringify(part).substring(0, 300))
                    yield { type: 'tool_result', result: (part as any).output || (part as any).result }
                } else if (part.type === 'error') {
                    console.log('[DEBUG] Error:', part.error)
                    yield { type: 'error', error: part.error }
                }
            }

            yield { type: 'done' }
        } catch (error: any) {
            if (error.name === 'AbortError') {
                yield { type: 'aborted' }
            } else {
                throw error
            }
        }
    }
}
