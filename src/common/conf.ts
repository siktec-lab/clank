import path from 'path';
import { envNumber } from './env.js';
import { getRuntimeDir, getRuntimeConfigPath } from './paths.js';

export const GATEWAY_HOST = process.env.CLANK_GATEWAY_HOST || '127.0.0.1';
export const GATEWAY_PORT = envNumber(process.env.PORT, 4096);
export const GATEWAY_BASE_URL = `http://${GATEWAY_HOST}:${GATEWAY_PORT}`;

export { DEFAULT_PROVIDER as DEFAULT_AGENT_PROVIDER, AVAILABLE_PROVIDERS } from './providers.js';
export { PLATFORM_NAMES } from './platforms.js';

export const DEFAULT_AGENT_WORKSPACE = '~/clank';
export const DEFAULT_AGENT_IDENTITY = 'clank28';
export const DEFAULT_AGENT_MAX_TURNS = 100;

export const CLANK_RUNTIME_DIR = getRuntimeDir();
export const RUNTIME_CONFIG_PATH = getRuntimeConfigPath();

export const GATEWAY_LOG_PATH = path.join(CLANK_RUNTIME_DIR, 'gateway.log');
export const GATEWAY_PID_PATH = path.join(CLANK_RUNTIME_DIR, 'gateway.pid');

