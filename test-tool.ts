import { tool } from 'ai'
import { z } from 'zod'

export const testTool = tool({
    description: 'Test',
    parameters: z.object({
        val: z.string().describe('Test val')
    }),
    execute: async ({ val }) => {
        return "123"
    }
})
