import { getWeatherTool } from '../../src/tools/optional/weather.js';

async function run() {
    console.log('Testing Weather Tool...');
    const tools = getWeatherTool();

    const resultJson = await tools.get_weather.execute({ location: 'London' }, {} as any);
    const result = JSON.parse(resultJson);

    console.log('Result:', result);
    if (result.success && result.weather.includes('London')) {
        console.log('✅ Weather tool works perfectly!');
    } else {
        console.log('❌ Weather tool failed or returned unexpected format.');
    }
}

run().catch(console.error);
