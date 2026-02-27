import { AgentProvider } from '../types/index.js';

/**
 * Base provider interface for AI agent providers.
 * All providers must implement these methods.
 */
export class BaseProvider implements AgentProvider {
    config: any;
    sessions: Map<string, string>;
    currentModel: string | null;

    constructor(config: any = {}) {
        this.config = config;
        this.sessions = new Map();
        this.currentModel = config.model || null;
    }

    /**
   * Set the model to use for subsequent queries
   * @param model
   */
    setModel(model: string): void {
        this.currentModel = model;
    }

    /**
   * Get the current model
   * @returns current model
   */
    getModel(): string | undefined {
        return this.currentModel || undefined;
    }

    /**
   * Get available models for this provider
   * @returns Array of models
   */
    getAvailableModels(): { id: string, label: string }[] {
        return [];
    }

    /**
   * Get the provider name
   * @returns provider name
   */
    get name(): string {
        throw new Error('Provider must implement name getter');
    }

    /**
   * Initialize the provider
   * @returns promise
   */
    async initialize(): Promise<void> {
    // Override in subclass if needed
    }

    /**
   * Execute a query/prompt and yield streaming responses
   * @param params
   * @yields Streaming response chunks
   */
    async *query(_params: any): AsyncGenerator<any, void, unknown> {
        throw new Error('Provider must implement query method');
        yield null; // to satisfy typings
    }

    /**
   * Get or create a session for a chat
   * @param chatId
   * @returns Session ID if exists
   */
    getSession(chatId: string): string | null {
        return this.sessions.get(chatId) || null;
    }

    /**
   * Store a session ID for a chat
   * @param chatId
   * @param sessionId
   */
    setSession(chatId: string, sessionId: string): void {
        this.sessions.set(chatId, sessionId);
    }

    /**
   * Abort an active query for a given chatId
   * @param chatId
   * @returns True if aborted, false if no active query
   */
    abort(_chatId: string): boolean {
    // Override in subclass to implement abort functionality
        return false;
    }

    /**
   * Cleanup resources
   * @returns promise
   */
    async cleanup(): Promise<void> {
        this.sessions.clear();
    }
}
