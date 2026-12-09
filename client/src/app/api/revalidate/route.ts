import { timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { parseRevalidateTags } from '@/lib/revalidate';

// On-demand cache invalidation, called by the AgentsProxy backend after
// content mutations commit (projects/articles/packages/promos/settings).
// Auth: shared REVALIDATE_SECRET as a Bearer token (timing-safe compare).
// Fails closed: unconfigured secret => 503, bad/absent token => 401.
// The hourly ISR revalidate remains the backstop when this is not wired.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function secretMatches(provided: string, expected: string): boolean {
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request): Promise<Response> {
    const secret = process.env.REVALIDATE_SECRET?.trim();
    if (!secret) {
        console.error('revalidate endpoint hit but REVALIDATE_SECRET is not configured');
        return Response.json({ ok: false, error: 'revalidation not configured' }, { status: 503 });
    }

    const header = request.headers.get('authorization') ?? '';
    const provided = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
    if (!provided || !secretMatches(provided, secret)) {
        return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }

    let payload: unknown;
    try {
        payload = await request.json();
    } catch {
        return Response.json({ ok: false, error: 'invalid JSON body' }, { status: 400 });
    }

    const tags = parseRevalidateTags(payload);
    if (!tags) {
        return Response.json({ ok: false, error: 'tags must be 1-50 allowlisted cache tags' }, { status: 400 });
    }

    for (const tag of tags) {
        revalidateTag(tag, { expire: 0 });
    }
    console.info(JSON.stringify({ event: 'cache_revalidated', tags }));
    return Response.json({ ok: true, revalidated: tags });
}
