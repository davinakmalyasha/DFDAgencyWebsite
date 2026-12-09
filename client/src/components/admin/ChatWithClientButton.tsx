'use client';

import { useState } from 'react';
import { MessageCircle, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/public-content';
import { toast } from 'sonner';

interface Props {
    orderId: string;
    clientName?: string;
    defaultMessage?: string;
    variant?: 'default' | 'header';
    label?: string;
}

export function ChatWithClientButton({ orderId, clientName, defaultMessage, variant = 'default', label = 'Chat on WhatsApp' }: Props) {
    const [open, setOpen] = useState(false);
    const [msg, setMsg] = useState(defaultMessage || '');
    const [loading, setLoading] = useState(false);

    async function openLink(customMsg?: string) {
        setLoading(true);
        try {
            const res = await api.get(`/orders/${orderId}/whatsapp-link`, { params: customMsg ? { message: customMsg } : {} });
            const url = res.data?.data?.url;
            const safeUrl = safeHttpUrl(url);
            let isWhatsapp = false;
            try {
                isWhatsapp = Boolean(safeUrl) && new URL(safeUrl as string).hostname === 'wa.me';
            } catch {
                isWhatsapp = false;
            }
            if (safeUrl && isWhatsapp) {
                window.open(safeUrl, '_blank', 'noopener,noreferrer');
            } else {
                toast.error('Could not build WhatsApp link');
            }
        } catch (e: unknown) {
            toast.error(getResponseMessage(e) || 'Failed to build link');
        } finally {
            setLoading(false);
        }
    }

    if (variant === 'header') {
        return (
            <>
                <Button
                    onClick={() => setOpen(true)}
                    className="rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 shadow-sm transition-colors duration-150"
                    size="sm"
                >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    {label}
                </Button>
                {open && (
                    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 motion-safe:animate-in motion-safe:fade-in-0 duration-200 ease-out" onClick={() => setOpen(false)}>
                        <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl p-6 w-full max-w-lg space-y-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 duration-200 ease-out" onClick={(e) => e.stopPropagation()}>
                            <div>
                                <h3 className="text-xl font-semibold tracking-tight text-zinc-900">Message {clientName || 'client'}</h3>
                                <p className="text-xs font-medium text-zinc-500">Opens WhatsApp with prefilled template</p>
                            </div>
                            <Textarea
                                placeholder="Optional custom message (will pre-fill the WhatsApp text)"
                                value={msg}
                                onChange={(e) => setMsg(e.target.value)}
                                className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none min-h-[120px]"
                            />
                            <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={() => setOpen(false)} className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium">Cancel</Button>
                                <Button
                                    onClick={() => openLink(msg || undefined)}
                                    disabled={loading}
                                    className="rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 shadow-sm transition-colors duration-150"
                                >
                                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                                    Open WhatsApp
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </>
        );
    }

    return (
        <Button
            onClick={() => openLink()}
            disabled={loading}
            variant="outline"
            size="sm"
            className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium shadow-sm hover:bg-green-50 transition-colors duration-150"
        >
            {loading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <MessageCircle className="w-3 h-3 mr-1" />}
            {label}
        </Button>
    );
}
