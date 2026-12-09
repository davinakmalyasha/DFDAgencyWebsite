import axios from 'axios';
import { localeFromPathname } from '@/i18n/config';

// All requests now go through the Next.js API Rewrite Proxy to guarantee First-Party browser-secure cookies
export const api = axios.create({
    baseURL: '/api/v1',
    withCredentials: true, // CRITICAL: This allows the HttpOnly JWT cookies to be sent and received natively
    timeout: 10000, // Speed Demon: 10s timeout
    headers: {
        'Content-Type': 'application/json',
    },
});

const AUTH_PATHS = [
    '/auth/me',
    '/auth/config',
    '/auth/login',
    '/auth/login/verify',
    '/auth/google',
    '/auth/register',
    '/auth/register/verify',
    '/auth/register/resend',
    '/auth/change-password',
    '/auth/password/forgot',
    '/auth/password/reset',
    '/auth/logout',
];

let redirecting = false;

/** A dead session mid-flow should land on the right login, not an empty page. */
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error?.response?.status;
        const url = String(error?.config?.url || '');
        const isAuthCall = AUTH_PATHS.some((path) => url.startsWith(path));
        if (status === 401 && !isAuthCall && typeof window !== 'undefined' && !redirecting) {
            const path = window.location.pathname;
            const isLoginPage = path.endsWith('/client/login') || path === '/admin/login';
            // Only protected shells bounce to login; a 401 from a public
            // settings/content call must not bounce anonymous visitors.
            const segments = path.split('/').filter(Boolean);
            const isProtectedPath =
                segments[0] === 'admin' || segments.includes('client') || segments.includes('order');
            if (!isLoginPage && isProtectedPath) {
                redirecting = true;
                const locale = localeFromPathname(path);
                const login = path.startsWith('/admin') ? '/admin/login' : `/${locale}/client/login`;
                const next = encodeURIComponent(path + window.location.search);
                // Axios interceptors run outside React; a full reload is required
                // to reset stale client state after the session dies.
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                window.location.assign(`${login}?next=${next}`);
            }
        }
        return Promise.reject(error);
    }
);

export default api;
