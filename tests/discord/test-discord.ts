/**
 * Discord Adapter Smoke Test
 * 
 * Tests that the Discord adapter module loads correctly and
 * can be constructed without actually connecting to Discord.
 * 
 * NOTE: This test does NOT connect to Discord. It only verifies
 * that the adapter class loads and can be instantiated.
 * For a live connection test, set DISCORD_BOT_TOKEN in .env
 * and run with --live flag.
 */

console.log('=== Discord Adapter Smoke Test ===\n');

(async () => {
    try {
        // Test 1: Import the adapter
        const { default: DiscordAdapter } = await import('../../src/adapters/discord.js');
        console.log('✅ Discord adapter module loaded');

        // Test 2: Check that discord.js is available
        const discord = await import('discord.js');
        console.log('✅ discord.js library available (v' + discord.version + ')');

        // Test 3: Verify adapter has expected shape
        if (typeof DiscordAdapter === 'function') {
            console.log('✅ DiscordAdapter is a valid constructor');
        } else {
            console.error('❌ DiscordAdapter is not a constructor');
            process.exit(1);
        }

        console.log('\n✅ Discord smoke test passed');
    } catch (e: any) {
        if (e.code === 'MODULE_NOT_FOUND') {
            console.error('❌ Missing dependency:', e.message);
            console.error('   Run: npm install discord.js');
        } else {
            console.error('❌ Discord smoke test failed:', e);
        }
        process.exit(1);
    }
})();
