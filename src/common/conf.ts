import path from 'path'

export const GATEWAY_HOST = process.env.CLANK_GATEWAY_HOST || '127.0.0.1'
export const GATEWAY_PORT = Number(process.env.PORT || 4096)
export const GATEWAY_BASE_URL = `http://${GATEWAY_HOST}:${GATEWAY_PORT}`

export const CLANK_RUNTIME_DIR = process.env.CLANK_RUNTIME_DIR
    ? path.resolve(process.env.CLANK_RUNTIME_DIR)
    : path.resolve(process.cwd(), 'data', 'runtime')

export const RUNTIME_CONFIG_PATH = process.env.CLANK_RUNTIME_CONFIG_PATH
    ? path.resolve(process.env.CLANK_RUNTIME_CONFIG_PATH)
    : path.join(CLANK_RUNTIME_DIR, 'config.runtime.json')

export const GATEWAY_LOG_PATH = path.join(CLANK_RUNTIME_DIR, 'gateway.log')
export const GATEWAY_PID_PATH = path.join(CLANK_RUNTIME_DIR, 'gateway.pid')

