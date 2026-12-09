import { parseCspReports } from '@/lib/cspReport';

// CSP violation sink. The site ships Content-Security-Policy-Report-Only;
// browsers POST violations here (Reporting-Endpoints `csp-endpoint` + legacy
// report-uri). Reports are logged as structured JSON for the enforcement
// soak — no persistence, no PII (URIs are query-stripped in parseCspReports).
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_BODY_BYTES = 8192;

export async function POST(request: Request): Promise<Response> {
    const declared = Number(request.headers.get('content-length') ?? 0);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return new Response(null, { status: 413 });
    }

    let text: string;
    try {
        text = await request.text();
    } catch {
        return new Response(null, { status: 400 });
    }
    if (text.length > MAX_BODY_BYTES) {
        return new Response(null, { status: 413 });
    }

    let payload: unknown;
    try {
        payload = JSON.parse(text);
    } catch {
        return new Response(null, { status: 400 });
    }

    for (const violation of parseCspReports(payload)) {
        console.info(JSON.stringify({ event: 'csp_violation', ...violation }));
    }
    return new Response(null, { status: 204 });
}
