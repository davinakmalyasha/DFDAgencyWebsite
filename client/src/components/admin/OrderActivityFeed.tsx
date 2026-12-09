'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { format } from 'date-fns';
import { Activity, CreditCard, CheckCircle, MessageCircle, Package, Settings2, RefreshCw, type LucideIcon } from 'lucide-react';

interface ActivityRow {
    id: number;
    type: string;
    message: string;
    meta?: Record<string, unknown> | null;
    createdAt: string;
    /** The admin API returns an actor id only; actor names are not joined. */
    actorId?: number | null;
}

interface Props { orderId: string }

const ICON_FOR: Record<string, LucideIcon> = {
    MILESTONE_POSTED: Package,
    MILESTONE_UPDATED: Package,
    MILESTONE_DELETED: Package,
    MILESTONE_APPROVED: CheckCircle,
    MILESTONE_REVISION_REQUESTED: RefreshCw,
    ORDER_CREATED: Activity,
    PAYMENT_RECEIVED: CreditCard,
    STATUS_CHANGED: Settings2,
    NOTE_POSTED: MessageCircle,
};

const COLOR_FOR: Record<string, string> = {
    MILESTONE_POSTED: 'border-zinc-200 bg-zinc-100 text-zinc-700',
    MILESTONE_APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    MILESTONE_REVISION_REQUESTED: 'border-rose-200 bg-rose-50 text-rose-700',
    PAYMENT_RECEIVED: 'border-blue-200 bg-blue-50 text-blue-700',
    STATUS_CHANGED: 'border-amber-200 bg-amber-50 text-amber-700',
    ORDER_CREATED: 'border-zinc-200 bg-zinc-100 text-zinc-700',
    NOTE_POSTED: 'border-zinc-200 bg-zinc-100 text-zinc-700',
};

export function OrderActivityFeed({ orderId }: Props) {
    const [rows, setRows] = useState<ActivityRow[]>([]);
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            const r = await api.get(`/orders/${orderId}/activity`);
            setRows(r.data?.data || []);
        } catch { /* silent */ } finally { setLoading(false); }
    }, [orderId]);

    useEffect(() => {
        void (async () => {
            await load();
        })();
    }, [load]);

    if (!rows.length && !loading) {
        return <p className="text-xs text-zinc-500 font-medium">No activity yet.</p>;
    }

    return (
        <div className="space-y-2 max-h-[500px] overflow-auto pr-1">
            {rows.map(r => {
                const Icon = ICON_FOR[r.type] || Activity;
                const color = COLOR_FOR[r.type] || 'border-zinc-200 bg-background';
                return (
                    <div key={r.id} className="flex items-start gap-2">
                        <div className={`shrink-0 w-7 h-7 rounded-full border ${color} flex items-center justify-center`}>
                            <Icon className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0 border-l border-zinc-200/10 pl-2 pb-2">
                            <p className="text-xs font-medium leading-tight">{r.message}</p>
                            <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                                {format(new Date(r.createdAt), 'MMM dd HH:mm')} {r.actorId ? `· Staff #${r.actorId}` : '· system'}
                            </p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
