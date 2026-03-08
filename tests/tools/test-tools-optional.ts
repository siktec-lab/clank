import { getPolymarketTools } from '../../src/tools/optional/polymarket.js';
import { getWeatherTool } from '../../src/tools/optional/weather.js';

type ToolResult = {
    success?: boolean;
    error?: string;
    [key: string]: unknown;
};

function normalizeResult(raw: unknown): ToolResult {
    if (typeof raw === 'string') {
        try {
            return JSON.parse(raw) as ToolResult;
        } catch {
            throw new Error('Tool returned invalid JSON string');
        }
    }

    if (raw && typeof raw === 'object') {
        return raw as ToolResult;
    }

    throw new Error(`Tool returned unsupported type: ${typeof raw}`);
}

async function run() {
    console.log('=== Optional Tools Smoke Test ===\n');

    const polyTools = getPolymarketTools({ privateKey: '' });
    if (!polyTools.poly_get_markets || typeof polyTools.poly_get_markets.execute !== 'function') {
        throw new Error('poly_get_markets.execute is missing');
    }

    const polyRaw = await polyTools.poly_get_markets.execute({}, {} as any);
    const polyResult = normalizeResult(polyRaw);
    if (typeof polyResult.success !== 'boolean') {
        throw new Error('poly_get_markets returned invalid response shape');
    }
    console.log(`Polymarket reachable: ${polyResult.success ? 'yes' : 'no'}${polyResult.error ? ` (${polyResult.error})` : ''}`);
    console.log('Actual Polymarket data (if successful):', polyResult);

    const weatherTools = getWeatherTool();
    if (!weatherTools.get_weather || typeof weatherTools.get_weather.execute !== 'function') {
        throw new Error('get_weather.execute is missing');
    }

    const weatherRaw = await weatherTools.get_weather.execute({ location: 'Israel' }, {} as any);
    const weatherResult = normalizeResult(weatherRaw);
    if (typeof weatherResult.success !== 'boolean') {
        throw new Error('get_weather returned invalid response shape');
    }
    console.log(`Weather reachable: ${weatherResult.success ? 'yes' : 'no'}${weatherResult.error ? ` (${weatherResult.error})` : ''}`);
    console.log('Actual weather data (if successful):', weatherResult);
    console.log('✅ Optional tools smoke test passed');
}

run().catch((err) => {
    console.error('❌ Optional tools smoke test failed:', err);
    process.exit(1);
});
