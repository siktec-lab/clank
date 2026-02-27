export function envString(value: string | undefined, fallback = ''): string {
    return value || fallback;
}

export function envBool(value: string | undefined, fallback = false): boolean {
    if (value === undefined) return fallback;
    return value.toLowerCase() === 'true';
}

export function envNumber(value: string | undefined, fallback: number): number {
    if (value === undefined) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}
