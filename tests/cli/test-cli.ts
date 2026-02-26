/**
 * CLI Smoke Test
 * 
 * Tests that the CLI module loads correctly and the AIAgent
 * can be instantiated from the CLI context.
 */
import 'dotenv/config';
import AIAgent from '../../src/agent/ai-agent.js';

console.log('=== CLI Smoke Test ===\n');

try {
    // Test 1: Agent instantiation (core of CLI functionality)
    const agent = new AIAgent({
        provider: 'openai',
        allowedTools: ['Read', 'Write', 'Edit', 'Bash', 'Glob', 'Grep'],
        maxTurns: 5
    });
    console.log('✅ Agent instantiated with CLI tools:', agent.providerName);
    console.log('   Allowed tools:', ['Read', 'Write', 'Edit', 'Bash', 'Glob', 'Grep'].join(', '));

    // Test 2: Verify provider is accessible
    if (agent.providerName) {
        console.log('✅ Provider configured:', agent.providerName);
    } else {
        console.error('❌ Provider not configured');
        process.exit(1);
    }

    console.log('\n✅ CLI smoke test passed');
} catch (e) {
    console.error('❌ CLI smoke test failed:', e);
    process.exit(1);
}
