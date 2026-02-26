import { getPolymarketTools } from '../../src/tools/optional/polymarket.js'

async function run() {
    console.log('Testing Polymarket Tools (Read Only)...')
    const config = { privateKey: '' } // no PK means read-only
    const tools = getPolymarketTools(config)
    
    // Fetch an orderbook for a known active market (like Bitcoin year-end) or just test the tool exists
    console.log('Tools available:', Object.keys(tools))
    
    // Using a known, stable token ID or just expecting an error if the token doesn't exist
    // We mainly want to see that the client initialized correctly and doesn't crash on load.
    const resultJson = await tools.poly_get_markets.execute({ }, {} as any)
    const result = JSON.parse(resultJson)
    
    if (result.success) {
        console.log(`✅ Polymarket tool works! Found ${result.count} markets.`)
    } else {
        console.log('❌ Polymarket tool failed:', result.error)
    }
}

run().catch(console.error)
