/// <reference types="node" />
const cp = require('child_process');
const path = require('path');

console.log('=== TypeScript Type-Check Test ===\n');

const projectRoot = path.resolve(__dirname, '..', '..');

try {
    let cmd = 'npx.cmd';
    if (process.platform !== 'win32') cmd = 'npx';

    const result = cp.spawnSync(cmd, ['tsc', '--noEmit'], {
        encoding: 'utf-8',
        shell: true,
        cwd: projectRoot
    });

    if (result.stdout && result.stdout.trim()) {
        console.log(result.stdout);
    }
    if (result.stderr && result.stderr.trim()) {
        console.error(result.stderr);
    }

    if (result.status === 0) {
        console.log('✅ TypeScript type-check passed');
    } else {
        console.error('❌ TypeScript type-check failed (exit code:', result.status, ')');
        process.exit(1);
    }
} catch (e) {
    console.error('❌ Error executing tsc:', e);
    process.exit(1);
}
