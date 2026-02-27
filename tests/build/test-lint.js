import { ESLint } from 'eslint';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('=== ESLint Validation Test ===\n');

async function runLint() {
    const eslint = new ESLint({
        cwd: path.resolve(__dirname, '..', '..')
    });
    const results = await eslint.lintFiles(['src/**/*.ts']);
    const formatter = await eslint.loadFormatter('stylish');
    const resultText = formatter.format(results);

    const errorCount = results.reduce((sum, r) => sum + r.errorCount, 0);
    const warnCount = results.reduce((sum, r) => sum + r.warningCount, 0);

    if (resultText.trim()) {
        console.log(resultText);
    }

    console.log(`\nResults: ${errorCount} errors, ${warnCount} warnings`);
    
    if (errorCount > 0) {
        console.error('❌ Lint check failed');
        process.exit(1);
    } else {
        console.log('✅ Lint check passed');
    }
}

runLint().catch((err) => {
    console.error('❌ Lint execution error:', err);
    process.exit(1);
});
