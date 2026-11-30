/**
 * Small, dependency-free presentation helpers shared by admin screens and the
 * public portfolio. Keep this file framework-free so `npm test` can exercise
 * the mappings directly.
 */

export interface PackageOption {
    id: number;
    name: string;
}

/** Convert an Indonesian phone number into the international wa.me form. */
export function normalizeWhatsappNumber(value: string | null | undefined): string {
    const digits = String(value ?? '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('8')) return `62${digits}`;
    return digits;
}

/** Format an ISO timestamp as the value a datetime-local input expects (local time). */
export function formatLocalDateTimeInput(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Convert a datetime-local input value (local time) to the API's ISO instant. */
export function promoDateTimeInputToISO(value: string | null | undefined): string | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** A Select value like "none" or NaN must clear the package instead of producing NaN. */
export function packageIdForPromo(value: unknown): number | null {
    if (value === null || value === undefined || value === '' || value === 'none') return null;
    const id = typeof value === 'number' ? value : Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

/** Resolve a promo's packageId against the packages list returned by the API. */
export function packageNameForPromo(
    packageId: number | null | undefined,
    packages: readonly PackageOption[]
): string {
    if (packageId === null || packageId === undefined) return 'Text Only';
    return packages.find((pkg) => pkg.id === Number(packageId))?.name || `Package #${packageId}`;
}

/**
 * Prefer the API's completionDate, then the real created/updated years.
 */
export function projectDisplayYear(project: {
    completionDate?: string | Date | null;
    createdAt?: string | Date | null;
    updatedAt?: string | Date | null;
}): string {
    for (const raw of [project.completionDate, project.createdAt, project.updatedAt]) {
        if (!raw) continue;
        if (raw instanceof Date) {
            if (!Number.isNaN(raw.getTime())) return String(raw.getFullYear());
            continue;
        }
        const prefix = /^(\d{4})/.exec(raw);
        if (prefix) return prefix[1];
        const date = new Date(raw);
        if (!Number.isNaN(date.getTime())) return String(date.getFullYear());
    }
    return '';
}

/** Compare database categories (E_COMMERCE) with display labels (E-COMMERCE). */
export function categoryMatchesFilter(category: string | null | undefined, filter: string): boolean {
    const normalize = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return normalize(String(category ?? '')) === normalize(filter);
}

/** True when the backend says a feature (AI copy, WhatsApp bot) is unavailable. */
export function isServiceUnavailable(error: unknown): boolean {
    const candidate = error as {
        response?: {
            status?: number;
            data?: { error?: unknown; code?: unknown };
        };
    };
    const status = candidate?.response?.status;
    if (status === 501 || status === 503) return true;
    const data = candidate?.response?.data;
    const code = typeof data?.error === 'string'
        ? data.error
        : (data?.code ?? (data?.error as { code?: unknown } | undefined)?.code);
    return code === 'NOT_CONFIGURED' || code === 'NO_API_KEY' || code === 'SIGNUP_DISABLED';
}
