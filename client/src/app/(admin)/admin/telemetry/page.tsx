'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { toast } from 'sonner';
import { Activity, ChevronLeft, ChevronRight, Search, Server, ShieldAlert, TrendingUp, Gauge } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Tab = 'overview' | 'project' | 'audit' | 'slo';

interface ProjectMetrics {
    orders?: number;
    leads?: number;
    revenuePaid?: number;
    revenuePending?: number;
    portfolio?: number;
    articles?: number;
    hosting?: { active: number; expiringSoon: number; expired: number; total: number };
    audit24h?: number;
    audit30d?: number;
    records?: number;
    note?: string;
}

interface ProjectCard {
    slug: string;
    display: string;
    kind: 'agency' | 'proxy';
    status: 'ok' | 'degraded';
    metrics: ProjectMetrics;
}

interface OverviewData {
    generatedAt: string;
    health: { db: boolean; redis: boolean };
    projects: ProjectCard[];
}

interface DayPoint {
    day: string;
    orders: number;
    leads: number;
    revenuePaid: number;
    audit: number;
    records?: number;
    requests: number;
    errors: number;
}

interface RequestSample {
    at: string;
    project: string;
    method: string;
    path: string;
    status: number;
    durationMs: number;
    requestId?: string;
    source: 'live' | 'stored';
}

interface DetailData {
    slug: string;
    display: string;
    kind: string;
    days: number;
    generatedAt: string;
    series: DayPoint[];
    note?: string;
}

interface AuditLog {
    id: number;
    action: string;
    target: string;
    details: Record<string, unknown> | null;
    ipAddress: string | null;
    createdAt: string;
    actorType?: string | null;
    actorId?: string | null;
    username?: string | null;
}

interface SloClass {
    class: string;
    requests: number;
    errors: number;
    p50_ms: number;
    p95_ms: number;
    p99_ms: number;
    target_p95_ms?: number;
    status: 'ok' | 'insufficient' | 'breach';
}

const TABS: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'project', label: 'Project' },
    { id: 'audit', label: 'Audit Trail' },
    { id: 'slo', label: 'Latency' },
];

const tooltipStyle = {
    border: '1px solid #e4e4e7',
    borderRadius: 12,
    boxShadow: '0 4px 16px rgba(16,24,40,0.08)',
    fontWeight: 500,
} as const;

function StatusDot({ ok }: { ok: boolean }) {
    return <span className={`inline-block w-2.5 h-2.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-rose-500'}`} />;
}

export default function TelemetryPage() {
    const [tab, setTab] = useState<Tab>('overview');
    const [overview, setOverview] = useState<OverviewData | null>(null);
    const [loadingOverview, setLoadingOverview] = useState(true);
    const [selectedSlug, setSelectedSlug] = useState('dfd-agency');
    const [days, setDays] = useState(30);
    const [detail, setDetail] = useState<DetailData | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [searchAction, setSearchAction] = useState('');
    const [slo, setSlo] = useState<{ classes: SloClass[]; notes?: string[] } | null>(null);
    const [sloError, setSloError] = useState<string | null>(null);
    const [samples, setSamples] = useState<RequestSample[]>([]);
    const [loadingSamples, setLoadingSamples] = useState(false);

    const fetchOverview = useCallback(async () => {
        try {
            setLoadingOverview(true);
            const res = await api.get('/telemetry/overview');
            if (res.data.success) setOverview(res.data.data);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Network error';
            toast.error('Failed to load telemetry overview', { description: message });
        } finally {
            setLoadingOverview(false);
        }
    }, []);

    const fetchDetail = useCallback(async (slug: string, d: number) => {
        try {
            setLoadingDetail(true);
            const res = await api.get(`/telemetry/projects/${slug}?days=${d}`);
            if (res.data.success) setDetail(res.data.data);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Network error';
            toast.error('Failed to load project telemetry', { description: message });
        } finally {
            setLoadingDetail(false);
        }
    }, []);

    const fetchLogs = useCallback(async (page = 1, actionFilter = '') => {
        try {
            setLoadingLogs(true);
            const query = `?page=${page}&limit=15${actionFilter ? `&action=${actionFilter}` : ''}`;
            const res = await api.get(`/audit${query}`);
            if (res.data.success) {
                setLogs(res.data.data.logs);
                setPagination(res.data.data.pagination);
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Network error';
            toast.error('Failed to load audit trail', { description: message });
        } finally {
            setLoadingLogs(false);
        }
    }, []);

    const fetchSlo = useCallback(async () => {
        try {
            setSloError(null);
            const res = await api.get('/telemetry/slo?window=60');
            if (res.data.success) setSlo(res.data.data);
        } catch (err: unknown) {
            const status = (err as { response?: { status?: number } })?.response?.status;
            setSloError(status === 503 ? 'Latency store unavailable (Redis not configured). Business graphs above are unaffected.' : 'Failed to load latency report');
        }
    }, []);

    const fetchSamples = useCallback(async (slug: string) => {
        try {
            setLoadingSamples(true);
            const res = await api.get(`/telemetry/projects/${slug}/requests?limit=50`);
            if (res.data.success) setSamples(res.data.data.samples);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Network error';
            toast.error('Failed to load request log', { description: message });
        } finally {
            setLoadingSamples(false);
        }
    }, []);

    useEffect(() => {
        void (async () => {
            await fetchOverview();
        })();
    }, [fetchOverview]);

    useEffect(() => {
        void (async () => {
            if (tab === 'project') {
                await fetchDetail(selectedSlug, days);
                await fetchSamples(selectedSlug);
            }
            if (tab === 'audit' && logs.length === 0) await fetchLogs();
            if (tab === 'slo' && !slo && !sloError) await fetchSlo();
        })();
    }, [tab, selectedSlug, days, fetchDetail, fetchSamples, fetchLogs, fetchSlo, logs.length, slo, sloError]);

    const pickProject = (slug: string) => {
        setSelectedSlug(slug);
        setTab('project');
    };

    const getActionColor = (action: string) => {
        if (action.includes('DELETE')) return 'bg-rose-50 text-rose-700 border-rose-200';
        if (action.includes('UPDATE')) return 'bg-amber-50 text-amber-700 border-amber-200';
        if (action.includes('CREATE')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        if (action.includes('LOGIN')) return 'bg-blue-50 text-blue-700 border-blue-200';
        return 'bg-zinc-50 text-zinc-700 border-zinc-200';
    };

    return (
        <div className="space-y-6 max-w-[1600px] mx-auto pb-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 flex items-center gap-2">
                        <Activity className="w-8 h-8" /> Telemetry
                    </h1>
                    <p className="text-sm text-zinc-500">Every project, same golden standard. New projects appear automatically.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {TABS.map((t) => (
                        <Button
                            key={t.id}
                            onClick={() => setTab(t.id)}
                            variant="outline"
                            size="sm"
                            className={`rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium ${tab === t.id ? 'bg-zinc-900 text-white' : 'hover:bg-zinc-50 hover:text-zinc-900'}`}
                        >
                            {t.label}
                        </Button>
                    ))}
                </div>
            </div>

            {tab === 'overview' && (
                <div className="space-y-6">
                    {loadingOverview ? (
                        <div className="p-12 text-center text-sm text-zinc-500">PROBING PROJECTS...</div>
                    ) : !overview ? (
                        <div className="p-12 text-center font-medium text-zinc-500">No telemetry available.</div>
                    ) : (
                        <>
                            <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                <CardHeader className="border-b border-zinc-200">
                                    <CardTitle className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2"><Server className="w-5 h-5" /> Platform Health</CardTitle>
                                    <CardDescription className="text-sm text-zinc-500">DB + Redis backing all projects</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6 flex gap-6 font-medium text-sm text-zinc-700">
                                    <span className="flex items-center gap-2"><StatusDot ok={overview.health.db} /> DB {overview.health.db ? 'up' : 'down'}</span>
                                    <span className="flex items-center gap-2"><StatusDot ok={overview.health.redis} /> Redis {overview.health.redis ? 'up' : 'down'}</span>
                                </CardContent>
                            </Card>
                            <div className="admin-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {overview.projects.map((p) => (
                                    <button
                                        key={p.slug}
                                        onClick={() => pickProject(p.slug)}
                                        className="text-left bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-6 hover:bg-zinc-50 transition-colors duration-150"
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <h3 className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2">
                                                <StatusDot ok={p.status === 'ok'} /> {p.display}
                                            </h3>
                                            <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-medium border border-zinc-200 bg-zinc-50 text-zinc-700">{p.kind}</span>
                                        </div>
                                        <div className="space-y-1 text-sm font-medium text-zinc-500">
                                            {p.metrics.orders !== undefined && <div>Orders: <span className="text-foreground font-semibold">{p.metrics.orders}</span></div>}
                                            {p.metrics.leads !== undefined && <div>Leads: <span className="text-foreground font-semibold">{p.metrics.leads}</span></div>}
                                            {p.metrics.revenuePaid !== undefined && <div>Revenue paid: <span className="text-foreground font-semibold">${Number(p.metrics.revenuePaid).toLocaleString()}</span></div>}
                                            {p.metrics.records !== undefined && <div>Records: <span className="text-foreground font-semibold">{p.metrics.records}</span></div>}
                                            {p.metrics.hosting && <div>Hosting: <span className="text-foreground font-semibold">{p.metrics.hosting.active} active / {p.metrics.hosting.expiringSoon} expiring / {p.metrics.hosting.expired} expired</span></div>}
                                            {p.metrics.audit24h !== undefined && <div>Audit 24h: <span className="text-foreground font-semibold">{p.metrics.audit24h}</span></div>}
                                            {p.metrics.note && <div className="text-xs italic">{p.metrics.note}</div>}
                                        </div>
                                        <div className="mt-3 text-xs text-sm text-zinc-500">Open 30-day detail →</div>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {tab === 'project' && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center gap-2">
                        {overview?.projects.map((p) => (
                            <Button
                                key={p.slug}
                                onClick={() => setSelectedSlug(p.slug)}
                                variant="outline"
                                size="sm"
                                className={`rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium ${selectedSlug === p.slug ? 'bg-zinc-900 text-white' : ''}`}
                            >
                                {p.display}
                            </Button>
                        ))}
                        {[30, 60, 90].map((d) => (
                            <Button
                                key={d}
                                onClick={() => setDays(d)}
                                variant="outline"
                                size="sm"
                                className={`rounded-lg border border-zinc-200 font-medium shadow-sm hover:bg-zinc-50 transition-colors duration-150 ${days === d ? 'bg-zinc-900 text-white' : ''}`}
                            >
                                {d}D
                            </Button>
                        ))}
                    </div>
                    {loadingDetail ? (
                        <div className="p-12 text-center text-sm text-zinc-500">LOADING {days}-DAY SERIES...</div>
                    ) : detail ? (
                        <>
                            {detail.note && <p className="text-sm font-medium text-zinc-500 italic">{detail.note}</p>}
                            <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                <CardHeader className="border-b border-zinc-200">
                                    <CardTitle className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2"><TrendingUp className="w-5 h-5" /> {detail.display} — last {detail.days} days</CardTitle>
                                    <CardDescription className="text-sm text-zinc-500">Gap-filled daily counts, zero on quiet days</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    <div className="h-[300px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={detail.series} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                                                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 10, fontWeight: 700 }} minTickGap={30} />
                                                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                                                <RechartsTooltip contentStyle={tooltipStyle} />
                                                <Area type="monotone" dataKey="orders" stroke="#000" strokeWidth={3} fill="#000" fillOpacity={0.15} name="Orders" />
                                                <Area type="monotone" dataKey="leads" stroke="#3b82f6" strokeWidth={3} fill="#3b82f6" fillOpacity={0.15} name="Leads" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </CardContent>
                            </Card>
                            <div className="grid gap-6 md:grid-cols-2">
                                <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                    <CardHeader className="border-b border-zinc-200">
                                        <CardTitle className="font-semibold tracking-tight text-zinc-900">Revenue (paid)</CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-6">
                                        <div className="h-[240px] w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={detail.series} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                    <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                                                    <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 10, fontWeight: 700 }} minTickGap={30} />
                                                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                                                    <RechartsTooltip contentStyle={tooltipStyle} />
                                                    <Area type="monotone" dataKey="revenuePaid" stroke="#16a34a" strokeWidth={3} fill="#16a34a" fillOpacity={0.2} name="Paid" />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </CardContent>
                                </Card>
                                <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                    <CardHeader className="border-b border-zinc-200">
                                        <CardTitle className="font-semibold tracking-tight text-zinc-900">Audit activity</CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-6">
                                        <div className="h-[240px] w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={detail.series} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                    <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                                                    <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 10, fontWeight: 700 }} minTickGap={30} />
                                                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                                                    <RechartsTooltip contentStyle={tooltipStyle} />
                                                    <Area type="monotone" dataKey="audit" stroke="#eab308" strokeWidth={3} fill="#eab308" fillOpacity={0.2} name="Audit rows" />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                            <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                <CardHeader className="border-b border-zinc-200">
                                    <CardTitle className="font-semibold tracking-tight text-zinc-900">API traffic — backend requests</CardTitle>
                                    <CardDescription className="text-sm text-zinc-500">Every classified backend call per day. Page views never reach the backend.</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    <div className="h-[260px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={detail.series} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                                                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 10, fontWeight: 700 }} minTickGap={30} />
                                                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fontWeight: 700 }} />
                                                <RechartsTooltip contentStyle={tooltipStyle} />
                                                <Area type="monotone" dataKey="requests" stroke="#000" strokeWidth={3} fill="#000" fillOpacity={0.15} name="Requests" />
                                                <Area type="monotone" dataKey="errors" stroke="#ef4444" strokeWidth={3} fill="#ef4444" fillOpacity={0.25} name="Errors (5xx)" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                                <CardHeader className="border-b border-zinc-200">
                                    <CardTitle className="font-semibold tracking-tight text-zinc-900">Request log</CardTitle>
                                    <CardDescription className="text-sm text-zinc-500">Live rows come from this instance&apos;s tail; stored rows are durable 5xx samples (90 days)</CardDescription>
                                </CardHeader>
                                <CardContent className="pt-6">
                                    {loadingSamples && samples.length === 0 ? (
                                        <p className="text-sm text-zinc-500">LOADING REQUESTS...</p>
                                    ) : samples.length === 0 ? (
                                        <p className="font-medium text-zinc-500">No requests recorded yet — traffic to this project lands here.</p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <Table className="min-w-[800px]">
                                                <TableHeader>
                                                    <TableRow className="bg-zinc-50 border-b border-zinc-200">
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Time</TableHead>
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Method</TableHead>
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Path</TableHead>
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Duration</TableHead>
                                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Source</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody className="admin-rows">
                                                    {samples.map((s, i) => (
                                                        <TableRow key={`${s.at}-${i}`} title={s.requestId ? `request_id: ${s.requestId}` : undefined}>
                                                            <TableCell className="font-mono text-xs whitespace-nowrap">{new Date(s.at).toLocaleString('id-ID', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</TableCell>
                                                            <TableCell className="font-semibold text-xs">{s.method}</TableCell>
                                                            <TableCell className="font-mono text-xs max-w-[320px] truncate" title={s.path}>{s.path}</TableCell>
                                                            <TableCell>
                                                                <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border ${s.status >= 500 ? 'bg-rose-50 text-rose-700 border-rose-200' : s.status >= 400 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                                                                    {s.status}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="font-mono text-xs">{s.durationMs}ms</TableCell>
                                                            <TableCell className="text-[10px] font-semibold uppercase text-zinc-500">{s.source}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </>
                    ) : (
                        <div className="p-12 text-center font-medium text-zinc-500">Pick a project above.</div>
                    )}
                </div>
            )}

            {tab === 'audit' && (
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-xl font-semibold tracking-tight text-zinc-900 flex items-center gap-2">
                                <ShieldAlert className="w-6 h-6 text-red-600" /> Audit Trail
                            </h2>
                            <p className="text-zinc-500 font-medium text-sm">Writes happen on mutating admin ops only — an empty table means no changes yet, not a broken page.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-auto">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                                <Input
                                    placeholder="Filter by ACTION (e.g. UPDATE_USER)"
                                    className="pl-9 rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none w-full sm:w-[250px]"
                                    value={searchAction}
                                    onChange={(e) => setSearchAction(e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') fetchLogs(1, searchAction); }}
                                />
                            </div>
                            <Button onClick={() => fetchLogs(1, searchAction)} className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium">Filter</Button>
                        </div>
                    </div>
                    <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto">
                        {loadingLogs && logs.length === 0 ? (
                            <div className="p-12 text-center text-sm text-zinc-500">LOADING AUDIT...</div>
                        ) : (
                            <Table className="min-w-[1000px]">
                                <TableHeader>
                                    <TableRow className="bg-zinc-50 border-b border-zinc-200">
                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-[180px]">Timestamp</TableHead>
                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-[150px]">Action</TableHead>
                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-[200px]">Target</TableHead>
                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-[150px]">User / IP</TableHead>
                                        <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Details Payload</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody className="admin-rows">
                                    {logs.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="text-center py-8 text-zinc-500 font-medium">No audit entries yet — create, update, or delete something and it lands here.</TableCell>
                                        </TableRow>
                                    ) : (
                                        logs.map((log) => (
                                            <TableRow key={log.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                                                <TableCell className="font-mono text-xs whitespace-nowrap">
                                                    {new Date(log.createdAt).toLocaleString('id-ID', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                                </TableCell>
                                                <TableCell>
                                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border ${getActionColor(log.action)}`}>{log.action}</span>
                                                </TableCell>
                                                <TableCell className="font-medium text-sm truncate max-w-[200px]" title={log.target}>{log.target}</TableCell>
                                                <TableCell>
                                                    <div className="font-medium text-sm truncate max-w-[150px]">{log.username || (log.actorType === 'AGENT' ? `Agent ${log.actorId || ''}` : 'System / Guest')}</div>
                                                    <div className="text-[10px] text-zinc-500 font-mono">IP: {log.ipAddress || 'Unknown'}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="max-h-[80px] overflow-y-auto rounded-lg bg-zinc-50 p-2 border border-zinc-100 font-mono text-[10px] break-all">
                                                        {Object.keys(log.details || {}).length > 0 ? JSON.stringify(log.details) : <span className="text-zinc-500 italic">No details provided</span>}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        )}
                    </div>
                    {!loadingLogs && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                            <p className="text-sm text-zinc-500">Page {pagination.page} of {pagination.totalPages} | Total {pagination.total} records</p>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => fetchLogs(pagination.page - 1, searchAction)} disabled={pagination.page <= 1} className="rounded-lg border border-zinc-200 font-medium shadow-sm hover:bg-zinc-50 transition-colors duration-150"><ChevronLeft className="w-4 h-4 mr-1" /> PREV</Button>
                                <Button variant="outline" size="sm" onClick={() => fetchLogs(pagination.page + 1, searchAction)} disabled={pagination.page >= pagination.totalPages} className="rounded-lg border border-zinc-200 font-medium shadow-sm hover:bg-zinc-50 transition-colors duration-150">NEXT <ChevronRight className="w-4 h-4 ml-1" /></Button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {tab === 'slo' && (
                <div className="space-y-6">
                    <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                        <CardHeader className="border-b border-zinc-200">
                            <CardTitle className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2"><Gauge className="w-5 h-5" /> Request latency (60 min)</CardTitle>
                            <CardDescription className="text-sm text-zinc-500">Server-observed percentiles from real traffic; provider-bound classes never breach</CardDescription>
                        </CardHeader>
                        <CardContent className="pt-6">
                            {sloError ? (
                                <p className="font-medium text-zinc-500">{sloError}</p>
                            ) : !slo ? (
                                <p className="text-sm text-zinc-500">LOADING LATENCY...</p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <Table className="min-w-[700px]">
                                        <TableHeader>
                                            <TableRow className="bg-zinc-50 border-b border-zinc-200">
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Class</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Requests</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Errors</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">p50</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">p95</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">p99</TableHead>
                                                <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody className="admin-rows">
                                            {slo.classes.map((c) => (
                                                <TableRow key={c.class}>
                                                    <TableCell className="font-semibold uppercase">{c.class}</TableCell>
                                                    <TableCell className="font-mono">{c.requests}</TableCell>
                                                    <TableCell className="font-mono">{c.errors}</TableCell>
                                                    <TableCell className="font-mono">{c.requests === 0 ? '—' : `${Math.round(c.p50_ms)}ms`}</TableCell>
                                                    <TableCell className="font-mono">{c.requests === 0 ? '—' : `${Math.round(c.p95_ms)}ms`}</TableCell>
                                                    <TableCell className="font-mono">{c.requests === 0 ? '—' : `${Math.round(c.p99_ms)}ms`}</TableCell>
                                                    <TableCell>
                                                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border ${c.status === 'breach' ? 'bg-rose-50 text-rose-700 border-rose-200' : c.status === 'insufficient' ? 'bg-zinc-50 text-zinc-700 border-zinc-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
                                                            {c.status}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                    {slo.notes?.map((n, i) => (
                                        <p key={i} className="mt-2 text-xs font-medium text-zinc-500">{n}</p>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
