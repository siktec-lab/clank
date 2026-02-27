import { tool } from 'ai';
import { z } from 'zod';

export function getWeatherTool() {
    return {
        get_weather: tool({
            description: 'Get the current weather for a specific location using the wttr.in service.',
            inputSchema: z.object({
                location: z.string().describe('The city or location to get the weather for (e.g. "New York", "London", "Tokyo")')
            }),
            execute: async ({ location }: { location: string }) => {
                try {
                    // wttr.in format=3 gives a nice concise string like: "London: 🌦 +11°C"
                    const response = await fetch(`https://wttr.in/${encodeURIComponent(location)}?format=3`);
                    if (!response.ok) {
                        return JSON.stringify({ success: false, error: `Failed to fetch weather: ${response.statusText}` });
                    }
                    const text = await response.text();
                    return JSON.stringify({ success: true, location, weather: text.trim() });
                } catch (err: any) {
                    return JSON.stringify({ success: false, error: err.message });
                }
            }
        } as any)
    };
}
