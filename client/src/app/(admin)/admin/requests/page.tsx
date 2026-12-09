'use client';
import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/public-content';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Inbox } from 'lucide-react';

interface ClientRequest {
    id: number;
    type: string;
    title: string;
    body: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    orderId?: number | null;
    adminNote?: string | null;
    driveUrl?: string | null;
    calendlyEventUrl?: string | null;
    createdAt: string;
    User?: { email: string } | null;
}

export default function AdminRequestsPage() {
    const [rows, setRows] = useState<ClientRequest[]>([]);
    const [filter, setFilter] = useState('PENDING');
    const [notes, setNotes] = useState<Record<number, string>>({});
    const [driveUrls, setDriveUrls] = useState<Record<number, string>>({});
    const [calendlyUrls, setCalendlyUrls] = useState<Record<number, string>>({});

    const load = useCallback(async (status: string) => {
        const r = await api.get('/client/admin/requests', { params: status !== 'ALL' ? { status } : {} });
        setRows(r.data.data || []);
    }, []);

    useEffect(() => {
        void (async () => {
            await load(filter);
        })();
    }, [filter, load]);

    async function decide(id: number, status: 'APPROVED' | 'REJECTED') {
        try {
            await api.patch(`/client/admin/requests/${id}`, {
                status,
                adminNote: notes[id] || null,
                driveUrl: driveUrls[id] || null,
                calendlyEventUrl: calendlyUrls[id] || null,
            });
            toast.success(`Request ${status.toLowerCase()}`);
            load(filter);
        } catch (e: unknown) { toast.error(getResponseMessage(e) || 'Failed'); }
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Client Requests</h1>
                <Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-40 rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PENDING">Pending</SelectItem><SelectItem value="APPROVED">Approved</SelectItem><SelectItem value="REJECTED">Rejected</SelectItem><SelectItem value="ALL">All</SelectItem></SelectContent></Select>
            </div>
            <div className="admin-stagger grid gap-3">
                {rows.map((r) => (
                    <Card key={r.id} className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                        <CardHeader className="border-b border-zinc-200 py-3"><CardTitle className="text-sm font-semibold text-zinc-900 flex justify-between"><span>{r.type} — {r.title}</span><span className={r.status === 'PENDING' ? 'inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border border-amber-200 bg-amber-50 text-amber-700' : r.status === 'APPROVED' ? 'inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border border-emerald-200 bg-emerald-50 text-emerald-700' : 'inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border border-rose-200 bg-rose-50 text-rose-700'}>{r.status}</span></CardTitle><p className="text-xs text-zinc-500">{r.User?.email} • Order {r.orderId || '—'} • {new Date(r.createdAt).toLocaleString()}</p></CardHeader>
                        <CardContent className="p-3 space-y-3">
                            <p className="text-sm whitespace-pre-wrap">{r.body}</p>
                            {r.status === 'PENDING' ? (
                                <>
                                    <Textarea placeholder="Admin note (sent by email on decision)" value={notes[r.id] || ''} onChange={e => setNotes(s => ({ ...s, [r.id]: e.target.value }))} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" />
                                    <Input placeholder="Drive URL (optional — auto-created on approve if empty + GOOGLE_DRIVE configured)" value={driveUrls[r.id] || ''} onChange={e => setDriveUrls(s => ({ ...s, [r.id]: e.target.value }))} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" />
                                    <Input placeholder="Calendly event URL (optional)" id={`cal-${r.id}`} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" value={calendlyUrls[r.id] || ''} onChange={e => setCalendlyUrls(s => ({ ...s, [r.id]: e.target.value }))} />
                                    <div className="flex gap-2">
                                        <Button size="sm" className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium" onClick={() => decide(r.id, 'APPROVED')}>Approve</Button>
                                        <Button size="sm" variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium" onClick={() => decide(r.id, 'REJECTED')}>Reject</Button>
                                    </div>
                                </>
                            ) : (
                                <div className="text-xs space-y-1">
                                    {r.adminNote && <p><b>Note:</b> {r.adminNote}</p>}
                                    {r.driveUrl && (safeHttpUrl(r.driveUrl)
                                        ? <a href={safeHttpUrl(r.driveUrl) as string} target="_blank" rel="noopener noreferrer" className="underline font-medium">Drive: {r.driveUrl}</a>
                                        : <span className="font-medium">Drive: {r.driveUrl}</span>)}
                                    {r.calendlyEventUrl && (safeHttpUrl(r.calendlyEventUrl)
                                        ? <a href={safeHttpUrl(r.calendlyEventUrl) as string} target="_blank" rel="noopener noreferrer" className="underline font-medium">Meeting: {r.calendlyEventUrl}</a>
                                        : <span className="font-medium">Meeting: {r.calendlyEventUrl}</span>)}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ))}
                {rows.length === 0 && (
                    <div className="flex flex-col items-center gap-3 text-center py-12">
                        <div className="bg-zinc-100 rounded-full p-3"><Inbox className="h-5 w-5 text-zinc-400" /></div>
                        <p className="text-sm font-medium text-zinc-900">No requests</p>
                    </div>
                )}
            </div>
        </div>
    );
}
