import { tool } from 'ai';
import { z } from 'zod';

const t = tool({
    description: 'test',
    parameters: z.object({ arg: z.string() }),
    execute: async ({ arg }) => arg
});
