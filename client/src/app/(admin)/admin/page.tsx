import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAdminRole, resolveAdminDestination } from '@/lib/access';

function roleFromToken(token: string | undefined): string | undefined {
    if (!token) return undefined;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return undefined;
        const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
            role?: unknown;
            exp?: unknown;
        };
        // Fail closed: missing/non-numeric exp is treated as expired. Claims
        // here are only used for UX routing — never authorize here, the
        // backend verifies every request.
        if (
            typeof claims.exp !== 'number' ||
            !Number.isFinite(claims.exp) ||
            claims.exp * 1000 <= Date.now()
        )
            return undefined;
        return typeof claims.role === 'string' ? claims.role : undefined;
    } catch {
        return undefined;
    }
}

export default async function AdminIndexPage() {
    const token = (await cookies()).get('token')?.value;
    const role = roleFromToken(token);

    if (!role) redirect('/admin/login');
    if (!isAdminRole(role)) redirect('/client/dashboard');
    redirect(resolveAdminDestination(role, null));
}
