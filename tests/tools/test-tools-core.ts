import fs from 'fs';
import os from 'os';
import path from 'path';
import { getCliTools } from '../../src/tools/cli.js';
import { getCronTools, setContext } from '../../src/tools/cron.js';
import { getGatewayTools } from '../../src/tools/gateway.js';
import { getAppleScriptTools } from '../../src/tools/applescript.js';

async function run() {
    console.log('=== Core Tools Smoke Test ===\n');

    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'clank-tools-'));
    const cliTools = getCliTools(workspace);

    if (!cliTools.cli_write || !cliTools.cli_read || !cliTools.cli_edit || !cliTools.cli_glob || !cliTools.cli_grep) {
        throw new Error('CLI tools missing required tool functions');
    }

    const writeRes = JSON.parse(await cliTools.cli_write.execute({ file_path: 'notes/test.txt', content: 'hello tools' }, {} as any));
    if (!writeRes.success) {
        throw new Error(`cli_write failed: ${writeRes.error || 'unknown error'}`);
    }

    const readRes = JSON.parse(await cliTools.cli_read.execute({ file_path: 'notes/test.txt' }, {} as any));
    if (!readRes.success || readRes.content !== 'hello tools') {
        throw new Error('cli_read returned unexpected content');
    }

    const editRes = JSON.parse(await cliTools.cli_edit.execute({ file_path: 'notes/test.txt', find: 'hello', replace: 'hi' }, {} as any));
    if (!editRes.success || editRes.replacements < 1) {
        throw new Error('cli_edit did not replace expected text');
    }

    const globRes = JSON.parse(await cliTools.cli_glob.execute({ pattern: '*.txt' }, {} as any));
    if (!globRes.success) {
        throw new Error('cli_glob failed');
    }

    const grepRes = JSON.parse(await cliTools.cli_grep.execute({ pattern: 'hi', file_pattern: '*.txt' }, {} as any));
    if (!grepRes.success) {
        throw new Error('cli_grep failed');
    }

    setContext({ platform: 'cli', chatId: 'chat:test', sessionKey: 'session:test' });
    const cronTools = getCronTools();
    if (!cronTools.cron_schedule_delayed || !cronTools.cron_list_scheduled || !cronTools.cron_cancel_scheduled) {
        throw new Error('Cron tools missing required functions');
    }

    const scheduleRes = JSON.parse(await cronTools.cron_schedule_delayed.execute({
        message: 'test',
        delay_seconds: 60,
        description: 'core test cron'
    }, {} as any));

    if (!scheduleRes.success || !scheduleRes.jobId) {
        throw new Error('cron_schedule_delayed failed');
    }

    const cancelRes = JSON.parse(await cronTools.cron_cancel_scheduled.execute({ job_id: scheduleRes.jobId }, {} as any));
    if (!cancelRes.success) {
        throw new Error('cron_cancel_scheduled failed');
    }

    const gatewayTools = getGatewayTools();
    const sendResult = JSON.parse(await gatewayTools.gateway_send_message.execute({
        platform: 'telegram',
        chat_id: 'chat:test',
        message: 'hello'
    }, {} as any));
    if (sendResult.success !== false || !String(sendResult.error || '').includes('Gateway not available')) {
        throw new Error('gateway_send_message unexpected no-gateway behavior');
    }

    const appleTools = getAppleScriptTools();
    if (process.platform === 'darwin') {
        if (!appleTools.applescript_run_script) {
            throw new Error('AppleScript tools should be available on macOS');
        }
    } else {
        if (Object.keys(appleTools).length !== 0) {
            throw new Error('AppleScript tools should be empty on non-macOS');
        }
    }

    console.log('✅ Core tools smoke test passed');
}

run().catch((err) => {
    console.error('❌ Core tools smoke test failed:', err);
    process.exit(1);
});
