export type AdminRole = 'SUPERADMIN' | 'EDITOR';

export const EDITOR_ADMIN_ROUTES = [
    '/admin/articles',
    '/admin/packages',
    '/admin/projects',
    '/admin/promos',
] as const;

export const SUPERADMIN_HOME_ROUTE = '/admin/dashboard';
export const EDITOR_HOME_ROUTE = '/admin/articles';

const INTERNAL_ORIGIN = 'https://dfd.internal';

function internalUrl(value: string | null | undefined): URL | null {
    if (typeof value !== 'string') return null;
    const candidate = value.trim();
    if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) return null;

    try {
        const url = new URL(candidate, INTERNAL_ORIGIN);
        return url.origin === INTERNAL_ORIGIN ? url : null;
    } catch {
        return null;
    }
}

function normalizedPathname(url: URL): string {
    const path = url.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    return path || '/';
}

function routePath(value: string): string | null {
    const url = internalUrl(value);
    return url ? normalizedPathname(url) : null;
}

/** Same-origin paths only; query strings and hashes are preserved. */
export function safeInternalPath(value: string | null | undefined): string | null {
    const url = internalUrl(value);
    if (!url) return null;
    return `${normalizedPathname(url)}${url.search}${url.hash}`;
}

export function isAdminRole(role: unknown): role is AdminRole {
    return role === 'SUPERADMIN' || role === 'EDITOR';
}

export function isAdminPath(value: string): boolean {
    const path = routePath(value);
    return path === '/admin' || Boolean(path?.startsWith('/admin/'));
}

function isRouteOrChild(path: string, route: string): boolean {
    return path === route || path.startsWith(`${route}/`);
}

/** EDITOR is a content manager; unknown and non-staff roles fail closed. */
export function canAccessAdminRoute(role: unknown, value: string): boolean {
    const path = routePath(value);
    if (!path || !isAdminRole(role) || !isAdminPath(path)) return false;
    if (role === 'SUPERADMIN') return true;

    return EDITOR_ADMIN_ROUTES.some((route) => isRouteOrChild(path, route));
}

export function getAdminHomeRoute(role: unknown): string {
    return role === 'EDITOR' ? EDITOR_HOME_ROUTE : SUPERADMIN_HOME_ROUTE;
}

export function getAuthenticatedHomeRoute(role: unknown, clientFallback = '/client/dashboard'): string {
    return isAdminRole(role) ? getAdminHomeRoute(role) : clientFallback;
}

function isLoginPath(path: string): boolean {
    return path === '/admin/login' || path === '/client/login' || path.endsWith('/client/login');
}

/** Resolves an admin post-auth destination without allowing role escalation. */
export function resolveAdminDestination(role: unknown, next: string | null | undefined): string {
    const home = getAdminHomeRoute(role);
    if (!isAdminRole(role)) return getAuthenticatedHomeRoute(role);

    const candidate = safeInternalPath(next);
    if (!candidate) return home;

    const path = routePath(candidate);
    if (!path || path === '/admin') return home;
    if (path !== '/admin/login' && canAccessAdminRoute(role, candidate)) return candidate;
    return home;
}

/** CLIENT keeps its portal flow; staff destinations are filtered by role. */
export function resolveAuthenticatedDestination(
    role: unknown,
    next: string | null | undefined,
    clientFallback = '/client/dashboard'
): string {
    if (isAdminRole(role)) return resolveAdminDestination(role, next);
    if (role !== 'CLIENT') return clientFallback;

    const candidate = safeInternalPath(next);
    if (!candidate) return clientFallback;

    const path = routePath(candidate);
    if (!path || isAdminPath(path) || isLoginPath(path)) return clientFallback;
    return candidate;
}

export function filterAdminNavigation<T extends { href: string }>(
    role: unknown,
    navigation: readonly T[]
): T[] {
    return navigation.filter((item) => canAccessAdminRoute(role, item.href));
}
