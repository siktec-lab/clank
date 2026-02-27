export const EXIT_ALIASES = ['exit', 'quit', '/exit', '/quit'] as const;

export function isExitCommand(input: string): boolean {
    return EXIT_ALIASES.includes(input.toLowerCase() as (typeof EXIT_ALIASES)[number]);
}
