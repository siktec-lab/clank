import 'dotenv/config';
import AIAgent from '../../dist/agent/ai-agent.js';

console.log('=== Dist Build Validation Test ===\n');
console.log('Testing AIAgent instantiation from dist/ ...');
try {
    const agent = new AIAgent({
        provider: 'openai',
        allowedTools: ['Read', 'Write'],
        maxTurns: 3
    });
    console.log('✅ Agent instantiated from dist/ successfully:', agent.providerName);
    
    const mockMessage = "Hello, what tools do you have?";
    console.log('Running test query from dist build...');
    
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
    console.error('❌ Failed to instantiate agent from dist/:', e);
    process.exit(1);
}
