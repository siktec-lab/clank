import * as p from '@clack/prompts';

type MenuHandlers = {
    chat: () => Promise<void>
    gateway: () => Promise<void>
    gatewayBackground: () => Promise<void>
    stop: () => Promise<void>
    setup: () => Promise<void>
    showConfig: () => Promise<void>
    test: () => Promise<void>
    provider: () => Promise<void>
}

type MenuContext = {
    printHeader: () => Promise<void>
    getProvider: () => Promise<string>
}

class Menu {
    handlers: MenuHandlers;
    context: MenuContext;

    constructor(handlers: MenuHandlers, context: MenuContext) {
        this.handlers = handlers;
        this.context = context;
    }

    async show(): Promise<void> {
        await this.context.printHeader();

        const defaultProvider = await this.context.getProvider();
        p.note(`Current Provider: ${defaultProvider}`, 'Settings');

        const choice = await p.select({
            message: 'What would you like to do?',
            options: [
                { value: 'chat', label: '1) Terminal chat', hint: 'talk to the assistant (uses Gateway if running)' },
                { value: 'gateway', label: '2) Start Server (Foreground)', hint: 'run the main daemon explicitly here' },
                { value: 'gateway-bg', label: '3) Start Server (Background)', hint: 'spawn the daemon in the background' },
                { value: 'stop', label: '4) Stop Server', hint: 'kill the active daemon' },
                { value: 'setup', label: '5) Setup adapters', hint: 'configure messaging platforms' },
                { value: 'config', label: '6) Show current config' },
                { value: 'test', label: '7) Test connection' },
                { value: 'provider', label: '8) Change provider' },
                { value: 'exit', label: '9) Exit' }
            ]
        });

        if (p.isCancel(choice) || choice === 'exit') {
            p.outro('Goodbye!');
            process.exit(0);
        }

        switch (choice) {
            case 'chat':
                return this.handlers.chat();
            case 'gateway':
                return this.handlers.gateway();
            case 'gateway-bg':
                return this.handlers.gatewayBackground();
            case 'stop':
                return this.handlers.stop();
            case 'setup':
                return this.handlers.setup();
            case 'config':
                await this.handlers.showConfig();
                await p.text({ message: 'Press Enter to continue', initialValue: '' });
                return this.show();
            case 'test':
                return this.handlers.test();
            case 'provider':
                return this.handlers.provider();
            default:
                return this.show();
        }
    }

}

export default Menu;

