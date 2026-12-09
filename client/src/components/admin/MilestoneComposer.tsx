'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Package, Plus, Send, Save, X, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { toast } from 'sonner';

type NotifyChannel = 'NONE' | 'WHATSAPP' | 'TELEGRAM' | 'BOTH';

interface Props {
    orderId: string;
    onCreated: () => void;
}

const CATEGORIES = [
    { value: 'DESIGN', label: 'Design' },
    { value: 'FRONTEND', label: 'Frontend' },
    { value: 'BACKEND', label: 'Backend' },
    { value: 'COPY', label: 'Copy' },
    { value: 'CONTENT', label: 'Content' },
    { value: 'REVIEW', label: 'Review' },
    { value: 'ASSET', label: 'Asset' },
    { value: 'OTHER', label: 'Other' },
];

const STATUSES = [
    { value: 'READY', label: 'Ready' },
    { value: 'IN_REVIEW', label: 'In Review' },
    { value: 'DRAFT', label: 'Draft' },
];

export function MilestoneComposer({ orderId, onCreated }: Props) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [coverUrl, setCoverUrl] = useState('');
    const [category, setCategory] = useState('DESIGN');
    const [status, setStatus] = useState('READY');
    const [notifyClient, setNotifyClient] = useState(true);
    const [channel, setChannel] = useState<NotifyChannel>('WHATSAPP');
    const [loading, setLoading] = useState(false);
    const [open, setOpen] = useState(false);

    async function submit(sendWa: boolean) {
        if (!title.trim()) return toast.error('Title required');
        try {
            setLoading(true);
            await api.post(`/orders/${orderId}/milestones`, {
                title: title.trim(),
                description: description.trim() || null,
                coverUrl: coverUrl.trim() || null,
                category,
                status,
                notifyClient,
                notifyChannel: sendWa ? 'WHATSAPP' : (notifyClient ? channel : 'NONE'),
            });
            toast.success(sendWa ? 'Deliverable posted & client notified' : 'Deliverable posted');
            setTitle(''); setDescription(''); setCoverUrl(''); setOpen(false);
            onCreated();
        } catch (e: unknown) {
            toast.error(getResponseMessage(e) || 'Failed to post deliverable');
        } finally {
            setLoading(false);
        }
    }

    if (!open) {
        return (
            <Button
                onClick={() => setOpen(true)}
                className="w-full rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
            >
                <Plus className="w-4 h-4 mr-2" />
                Post Deliverable
            </Button>
        );
    }

    return (
        <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
            <CardHeader className="border-b border-zinc-200 py-3">
                <CardTitle className="text-sm font-semibold text-zinc-900 flex items-center justify-between">
                    <span className="flex items-center gap-2"><Package className="w-4 h-4" /> New Deliverable</span>
                    <button onClick={() => setOpen(false)} className="hover:opacity-70"><X className="w-4 h-4" /></button>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
                <div>
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Title</Label>
                    <Input
                        placeholder="e.g. Logo v2 — bolder direction"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none mt-1"
                    />
                </div>
                <div>
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Description (optional)</Label>
                    <Textarea
                        placeholder="What's in this deliverable? Anything specific to look at?"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none min-h-[70px] mt-1"
                    />
                </div>
                <div>
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Cover / Preview URL (optional)</Label>
                    <Input
                        placeholder="https://... image or Figma link"
                        value={coverUrl}
                        onChange={(e) => setCoverUrl(e.target.value)}
                        className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none mt-1"
                    />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Category</Label>
                        <Select value={category} onValueChange={setCategory}>
                            <SelectTrigger className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent className="rounded-lg border border-zinc-200">
                                {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <Label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Status</Label>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none mt-1"><SelectValue /></SelectTrigger>
                            <SelectContent className="rounded-lg border border-zinc-200">
                                {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-zinc-200 pt-3">
                    <div className="flex items-center gap-2">
                        <Switch id="ms-notify" checked={notifyClient} onCheckedChange={setNotifyClient} />
                        <Label htmlFor="ms-notify" className="text-xs font-medium cursor-pointer">Notify Client</Label>
                    </div>
                    {notifyClient && (
                        <Select value={channel} onValueChange={(v) => setChannel(v as NotifyChannel)}>
                            <SelectTrigger className="rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none w-[140px] h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent className="rounded-lg border border-zinc-200">
                                <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                                <SelectItem value="TELEGRAM">Telegram</SelectItem>
                                <SelectItem value="BOTH">Both</SelectItem>
                                <SelectItem value="NONE">No auto-send</SelectItem>
                            </SelectContent>
                        </Select>
                    )}
                </div>
                <div className="flex gap-2 pt-2">
                    <Button
                        onClick={() => submit(false)}
                        disabled={loading}
                        variant="outline"
                        className="flex-1 rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium"
                    >
                        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                        Post Only
                    </Button>
                    <Button
                        onClick={() => submit(true)}
                        disabled={loading}
                        className="flex-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 shadow-sm transition-colors duration-150"
                    >
                        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                        Post & WhatsApp
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
