export interface AgentProvider {
    config: any
    initialize?(): Promise<void>
    getAvailableModels(): { id: string, label: string }[]
    getModel(): string | undefined
    setModel(modelId: string): void
    abort(sessionKey: string): boolean
    query(params: any): AsyncGenerator<any, void, unknown>
}
