import 'dotenv/config';
import { fileURLToPath } from 'url';
import path from 'path';

/**
 * A collection of utility functions:
*/
class Utils {
    constructor() {

    }
    get __dirname() {
        return path.dirname(fileURLToPath(import.meta.url));
    }
    get isDist() {
        return this.__dirname.endsWith('dist');
    }
    get CONFIG_PATH() {
        return path.join(this.__dirname, this.isDist ? 'config.js' : 'config.ts');
    }

    sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export default new Utils();