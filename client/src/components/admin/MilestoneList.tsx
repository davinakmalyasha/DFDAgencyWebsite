'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Trash2, Image as ImageIcon, ExternalLink, Loader2, Package } from 'lucide-react';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/public-content';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface Milestone {
    id: number;
    title: string;
    description: string | null;
    coverUrl: string | null;
    category: string;
    status: string;
    notifyClient: boolean;
    createdById?: number | null;
    createdAt: string;
}

interface Props {
    milestones: Milestone[];
    onChanged: () => void;
}

const STATUS_STYLES: Record<string, string> = {
    DRAFT: 'bg-zinc-100 text-zinc-500 border-zinc-200',
    READY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    IN_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
    REVISION_NEEDED: 'bg-rose-50 text-rose-700 border-rose-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function MilestoneList({ milestones, onChanged }: Props) {
    const [busy, setBusy] = useState<number | null>(null);

    async function del(id: number) {
        if (!confirm('Delete this deliverable? Clients will no longer see it.')) return;
        try {
            setBusy(id);
            await api.delete(`/orders/milestones/${id}`);
            toast.success('Deliverable removed');
            onChanged();
        } catch (e: unknown) {
            toast.error(getResponseMessage(e) || 'Failed');
        } finally { setBusy(null); }
    }

    if (milestones.length === 0) {
        return (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-200 p-8 text-center">
                <div className="bg-zinc-100 rounded-full p-3"><Package className="h-5 w-5 text-zinc-400" /></div>
                <p className="text-sm font-medium text-zinc-900">No deliverables posted yet.</p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {milestones.map(m => {
                const safeCoverUrl = safeHttpUrl(m.coverUrl);
                return (
                <div
                    key={m.id}
                    className="border border-zinc-200 bg-background shadow-sm flex gap-0 overflow-hidden"
                >
                    {safeCoverUrl ? (
                        <a href={safeCoverUrl} target="_blank" rel="noreferrer" className="shrink-0 w-24 h-24 bg-zinc-100 border-r border-zinc-200 relative group">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={safeCoverUrl} alt={m.title} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <ExternalLink className="w-5 h-5 text-white" />
                            </div>
                        </a>
                    ) : m.coverUrl ? (
                        <div className="flex w-24 shrink-0 items-center justify-center break-all border-r border-zinc-200 bg-zinc-100 p-2 text-center text-[10px] font-medium">
                            {m.coverUrl}
                        </div>
                    ) : (
                        <div className="shrink-0 w-24 h-24 bg-zinc-100 border-r border-zinc-200 flex items-center justify-center">
                            <ImageIcon className="w-6 h-6 text-zinc-500" />
                        </div>
                    )}
                    <div className="flex-1 p-3 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium border ${STATUS_STYLES[m.status] || ''}`}>
                                        {m.status.replace(/_/g, ' ')}
                                    </span>
                                    <span className="text-[10px] font-medium text-zinc-500">
                                        {m.category}
                                    </span>
                                    {m.createdById ? (
                                        <span className="text-[10px] font-medium text-zinc-500/70">
                                            Staff #{m.createdById}
                                        </span>
                                    ) : null}
                                </div>
                                <h4 className="font-semibold text-sm text-zinc-900 leading-tight truncate">{m.title}</h4>
                                {m.description && <p className="text-xs text-foreground/80 mt-1 line-clamp-2 whitespace-pre-wrap">{m.description}</p>}
                                <p className="text-[10px] font-mono text-zinc-500 mt-1">
                                    {format(new Date(m.createdAt), 'MMM dd, HH:mm')} {m.createdById ? `· Staff #${m.createdById}` : ''}
                                </p>
                            </div>
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => del(m.id)}
                                disabled={busy === m.id}
                                className="h-7 w-7 text-red-600 hover:bg-red-50"
                            >
                                {busy === m.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                            </Button>
                        </div>
                    </div>
                </div>
                );
            })}
        </div>
    );
}
