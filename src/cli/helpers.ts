import utils from '../common/utils.js';
import pc from 'picocolors';
import { execSync } from 'child_process';

class MenuHelpers {
    async animateLines(text: string, delayMs = 40): Promise<void> {
        const lines = text.split('\n');
        return lines.reduce(async (promise, line): Promise<void> => {
            await promise;
            console.log(line);
            if (delayMs > 0)
                return utils.sleep(delayMs) as Promise<void>;
            return await Promise.resolve();
        }, Promise.resolve());
    }

    async printHeader(
        logoGraphic = 'CLANK',
        logoText = ' CLANK CLI ',
        description = 'The Command Line Interface for CLANK'
    ): Promise<void> {
        console.log('');
        const logoTextStyled = `npx oh-my-logo "${logoGraphic}" --filled --color --palette-colors "#FF0000,#000000"`;
        try {
            let logo = execSync(logoTextStyled, {
                encoding: 'utf-8',
                stdio: ['pipe', 'pipe', 'pipe']
            });
            logo = logo.replace(/\x1b\[0m\x1b\[\?25h\x1b\[K[\s\n]*/g, '\n').trimEnd();
            await this.animateLines(logo, 0);
        } catch (_err) {
            console.log(pc.red(logoText));
        }
        await utils.sleep(60);
        console.log(pc.red(`  ${description}\n`));
    }
}

export default new MenuHelpers();
