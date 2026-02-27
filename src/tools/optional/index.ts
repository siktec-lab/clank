import { getWeatherTool } from './weather.js';
import { getPolymarketTools } from './polymarket.js';
import { Config } from '../../types/index.js';

/**
 * Loads configured optional tools based on config.ts or identity config
 */
export function getOptionalTools(optionalConfig?: Config['optionalTools'] | any) {
    const tools: any = {};

    if (!optionalConfig) return tools;

    if (optionalConfig.weather?.enabled) {
        Object.assign(tools, getWeatherTool());
    }

    if (optionalConfig.polymarket?.enabled) {
        Object.assign(tools, getPolymarketTools({
            privateKey: optionalConfig.polymarket.privateKey || ''
        }));
    }

    return tools;
}
