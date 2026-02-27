import fs from 'fs';
import path from 'path';
import * as http from 'http';
import * as p from '@clack/prompts';
import pc from 'picocolors';
import {
    CLANK_RUNTIME_DIR,
    GATEWAY_BASE_URL,
    GATEWAY_LOG_PATH,
    GATEWAY_PID_PATH,
} from '../common/conf.js';
import { dirnameFromMetaUrl } from '../common/paths.js';
import { GATEWAY_HEALTHCHECK_TIMEOUT_MS } from '../common/time.js';

const __dirname = dirnameFromMetaUrl(import.meta.url);

function ensureRuntimeDir(): void {
    fs.mkdirSync(CLANK_RUNTIME_DIR, { recursive: true });
}

function endpoint(pathname: string): string {
    return `${GATEWAY_BASE_URL}${pathname}`;
}

export async function isGatewayRunning(): Promise<boolean> {
    return new Promise(resolve => {
        const req = http.get(endpoint('/api/status'), res => {
            resolve(res.statusCode === 200);
        });
        req.setTimeout(GATEWAY_HEALTHCHECK_TIMEOUT_MS, () => {
            req.destroy();
            resolve(false);
        });
        req.on('error', () => resolve(false));
        req.end();
    });
}

export async function startGateway(): Promise<void> {
    if (await isGatewayRunning()) {
        p.log.error('Gateway is already running on configured port. Stop it first to run in foreground.');
        return;
    }
    p.log.success(pc.green('Starting Clank Gateway...'));
    await import('../gateway.js');
}

export async function startGatewayBackground(): Promise<void> {
    if (await isGatewayRunning()) {
        p.log.error('Gateway is already running on configured port. (Background)');
        return;
    }

    ensureRuntimeDir();
    p.log.success(pc.green('Spawning Clank Gateway in background...'));

    const { spawn } = await import('child_process');
    const out = fs.openSync(GATEWAY_LOG_PATH, 'a');
    const err = fs.openSync(GATEWAY_LOG_PATH, 'a');

    const distCliPath = path.resolve(__dirname, '..', '..', 'dist', 'cli.js');
    const child = spawn(process.execPath, [distCliPath, 'start'], {
        detached: true,
        stdio: ['ignore', out, err],
        cwd: path.resolve(__dirname, '..', '..'),
        windowsHide: true,
    });

    fs.writeFileSync(GATEWAY_PID_PATH, String(child.pid), 'utf-8');
    child.unref();
    p.log.message(`Gateway is now running in the background. (See ${GATEWAY_LOG_PATH} for output)`);
}

export async function stopGateway(): Promise<void> {
    const spinner = p.spinner();
    spinner.start('Checking for active Gateway...');

    if (!(await isGatewayRunning())) {
        spinner.stop(pc.yellow('No active Gateway found on configured port.'));
    } else {
        spinner.message('Sending stop signal to Gateway...');
        try {
            await new Promise<void>((resolve, reject) => {
                const req = http.request(endpoint('/api/stop'), { method: 'POST' }, res => {
                    res.on('data', () => {});
                    res.on('end', resolve);
                });
                req.on('error', reject);
                req.end();
            });
            spinner.stop(pc.green('Gateway shut down successfully.'));
            if (fs.existsSync(GATEWAY_PID_PATH)) fs.rmSync(GATEWAY_PID_PATH, { force: true });
            return;
        } catch {
            spinner.message('API stop failed, attempting PID fallback...');
        }
    }

    try {
        if (!fs.existsSync(GATEWAY_PID_PATH)) {
            spinner.stop(pc.red('No PID file found for fallback stop.'));
            return;
        }
        const pid = Number(fs.readFileSync(GATEWAY_PID_PATH, 'utf-8').trim());
        if (!Number.isFinite(pid)) {
            spinner.stop(pc.red('Invalid PID file content.'));
            return;
        }
        process.kill(pid);
        fs.rmSync(GATEWAY_PID_PATH, { force: true });
        spinner.stop(pc.green('Gateway stop signal sent via PID fallback.'));
    } catch (err: any) {
        spinner.stop(pc.red('Failed to stop Gateway: ' + err.message));
    }
}
