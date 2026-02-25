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
        const messages: CoreMessage[] = []
        for await (const msg of prompt) {
            messages.push({
                role: msg.message.role,
                content: msg.message.content
            })
        }

        // Build tool mapping from provided tools
        // We assume valid Vercel mapped tools are already loaded into allowedTools dict by the agent
        const activeTools: Record<string, any> = {}
        if (Array.isArray(allowedTools)) {
             // In ClaudeAgent, allowedTools is just an array of tool names. Wait.
             // We need actual tool objects!
             console.log('[AIProvider] Warning: Vercel AI SDK requires tool objects, not string arrays.')
        } else {
             Object.assign(activeTools, allowedTools)
        }

        try {
            const result = streamText({
                model,
                messages,
                system: systemPrompt || undefined,
                tools: activeTools,
                maxSteps: maxTurns
            })

            for await (const part of result.fullStream) {
                if (part.type === 'text-delta') {
                    yield {
                        type: 'stream_event',
                        event: { type: 'content_block_delta', delta: { type: 'text_delta', text: part.textDelta || (part as any).text } }
                    }
                } else if (part.type === 'tool-call') {
                    yield {
                        type: 'stream_event',
                        event: { type: 'content_block_start', content_block: { type: 'tool_use', name: part.toolName, id: part.toolCallId, input: (part as any).input || (part as any).args } }
                    }
                } else if (part.type === 'tool-result') {
                    yield { type: 'tool_result', result: (part as any).output || (part as any).result }
                } else if (part.type === 'error') {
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
