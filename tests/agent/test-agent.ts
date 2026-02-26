import 'dotenv/config';
import AIAgent from '../../src/agent/ai-agent.js';

console.log('=== Agent Connectivity Test ===\n');
console.log('Testing AIAgent instantiation...');
try {
    const agent = new AIAgent({
        provider: 'openai',
        allowedTools: ['Read', 'Write'],
        maxTurns: 3
    });
    console.log('✅ Agent instantiated successfully:', agent.providerName);
    
    // Test a basic run query to see if the provider initializes and streamText is accessible
    const mockMessage = "Hello, what tools do you have?";
    console.log('Running test query...');
    
    (async () => {
        try {
            const response = await agent.runAndCollect({
                message: mockMessage,
                sessionKey: 'test-session',
                platform: 'terminal'
            });
            console.log('✅ Agent Response:\n', response);
        } catch (runErr) {
            console.error('❌ Agent run failed:', runErr);
            process.exit(1);
        }
    })();
} catch (e) {
    console.error('❌ Failed to instantiate agent:', e);
    process.exit(1);
}
