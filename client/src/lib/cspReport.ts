// Pure parsing/sanitization for CSP violation reports (modern Reporting API
// and legacy csp-report payloads). Kept dependency-free so it is unit-testable
// and safe to import from the route handler. Report fields can contain page
// URLs with query strings (tokens, emails) — URIs are stripped to origin+path
// and every field is length-capped before it is logged.

export interface CspViolation {
    directive: string;
    blockedUri: string;
    documentUri: string;
    sourceFile: string;
    disposition: string;
    statusCode: number | null;
}

function cleanToken(value: unknown, max = 120): string {
    if (typeof value !== 'string') return '';
    return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function cleanUri(value: unknown): string {
    if (typeof value !== 'string') return '';
    const stripped = value.split(/[?#]/)[0];
    return stripped.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 300);
}

function cleanStatus(value: unknown): number | null {
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

function fromReport(report: Record<string, unknown>): CspViolation {
    return {
        directive: cleanToken(report['effective-directive'] ?? report['violated-directive']),
        blockedUri: cleanUri(report['blocked-url'] ?? report['blocked-uri']),
        documentUri: cleanUri(report['document-url'] ?? report['document-uri']),
        sourceFile: cleanUri(report['source-file']),
        disposition: cleanToken(report['disposition'], 32),
        statusCode: cleanStatus(report['status-code']),
    };
}

/** Extracts sanitized violations from either report payload shape. */
export function parseCspReports(payload: unknown): CspViolation[] {
    if (Array.isArray(payload)) {
        // Modern Reporting API: batches of {type, body}.
        const violations: CspViolation[] = [];
        for (const item of payload) {
            if (
                item !== null &&
                typeof item === 'object' &&
                (item as Record<string, unknown>)['type'] === 'csp-violation' &&
                (item as Record<string, unknown>)['body'] !== null &&
                typeof (item as Record<string, unknown>)['body'] === 'object'
            ) {
                violations.push(fromReport((item as Record<string, unknown>)['body'] as Record<string, unknown>));
            }
        }
        return violations;
    }
    if (payload !== null && typeof payload === 'object') {
        const legacy = (payload as Record<string, unknown>)['csp-report'];
        if (legacy !== null && typeof legacy === 'object') {
            return [fromReport(legacy as Record<string, unknown>)];
        }
    }
    return [];
}
