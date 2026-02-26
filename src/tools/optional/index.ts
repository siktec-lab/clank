import { getWeatherTool } from './weather.js'
import { getPolymarketTools } from './polymarket.js'
import { Config } from '../../types/index.js'

/**
 * Loads configured optional tools based on config.ts
 */
export function getOptionalTools(optionalConfig?: Config['optionalTools']) {
    const tools: any = {}

    if (!optionalConfig) return tools

    if (optionalConfig.weather?.enabled) {
        console.log('[Tools] 🌤️ Enabling Weather tool')
        Object.assign(tools, getWeatherTool())
    }

    if (optionalConfig.polymarket?.enabled) {
        if (!optionalConfig.polymarket.privateKey) {
            console.warn('[Tools] ⚠️ Polymarket tool enabled but no private key provided. Some features will fail.')
        } else {
            console.log('[Tools] 📈 Enabling Polymarket tools')
        }
        Object.assign(tools, getPolymarketTools({
            privateKey: optionalConfig.polymarket.privateKey || ''
        }))
    }

    return tools
}
