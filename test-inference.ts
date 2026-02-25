import { tool } from 'ai';
import { z } from 'zod';

const myParams = z.object({
    val: z.string()
});

export const t = tool({
    description: 'test',
    parameters: myParams,
    execute: async (args) => {
        return "yes";
    }
});
