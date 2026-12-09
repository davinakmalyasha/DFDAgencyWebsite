'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { normalizeWhatsappNumber } from '@/lib/presentation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Globe, Plus, Trash2, Pencil, MessageCircle, X } from 'lucide-react';

interface HostingEntry {
    id: number;
    domain: string;
    clientName: string;
    clientWhatsapp: string;
    clientEmail: string | null;
    hostingProvider: string;
    hostingStartDate: string;
    hostingEndDate: string;
    domainEndDate: string | null;
    notifyBeforeDays: number;
    status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'CANCELLED';
    notes: string | null;
    projectId: number | null;
    lastNotifiedAt: string | null;
    Project: { id: number; title: string; slug: string } | null;
}

interface HostingStats {
    active: number;
    expiringSoon: number;
    expired: number;
    total: number;
}

interface FormData {
    domain: string;
    clientName: string;
    clientWhatsapp: string;
    clientEmail: string;
    hostingProvider: string;
    hostingStartDate: string;
    hostingEndDate: string;
    domainEndDate: string;
    notifyBeforeDays: number;
    notes: string;
}

const EMPTY_FORM: FormData = {
    domain: '',
    clientName: '',
    clientWhatsapp: '',
    clientEmail: '',
    hostingProvider: '',
    hostingStartDate: '',
    hostingEndDate: '',
    domainEndDate: '',
    notifyBeforeDays: 30,
    notes: '',
};

function getDaysLeft(dateStr: string): number {
    return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function getStatusColor(status: string, daysLeft: number): string {
    if (status === 'EXPIRED' || daysLeft <= 0) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 'EXPIRING_SOON' || daysLeft <= 30) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'CANCELLED') return 'bg-zinc-50 text-zinc-500 border-zinc-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
}

function getRowBorder(status: string, daysLeft: number): string {
    if (status === 'EXPIRED' || daysLeft <= 0) return 'border-l-4 border-l-red-500';
    if (status === 'EXPIRING_SOON' || daysLeft <= 30) return 'border-l-4 border-l-yellow-500';
    if (status === 'CANCELLED') return 'border-l-4 border-l-gray-400';
    return 'border-l-4 border-l-green-500';
}

export default function HostingPage() {
    const [entries, setEntries] = useState<HostingEntry[]>([]);
    const [stats, setStats] = useState<HostingStats>({ active: 0, expiringSoon: 0, expired: 0, total: 0 });
    const [totalEntries, setTotalEntries] = useState(0);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [form, setForm] = useState<FormData>(EMPTY_FORM);
    const [submitting, setSubmitting] = useState(false);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [entriesResult, statsResult] = await Promise.allSettled([
                api.get('/hosting?limit=100'),
                api.get('/hosting/stats')
            ]);
            
            if (entriesResult.status === 'fulfilled' && entriesResult.value.data.success) {
                setEntries(entriesResult.value.data.data);
                setTotalEntries(Number(entriesResult.value.data.meta?.total ?? entriesResult.value.data.data.length));
            } else {
                toast.error('Partial Failure: Failed to load hosting entries');
                setEntries([]);
                setTotalEntries(0);
            }

            if (statsResult.status === 'fulfilled' && statsResult.value.data.success) {
                setStats(statsResult.value.data.data);
            } else {
                toast.error('Partial Failure: Failed to load hosting dashboard stats');
                setStats({ active: 0, expiringSoon: 0, expired: 0, total: 0 });
            }
        } catch {
            toast.error('Unexpected error loading hosting data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchData();
        })();
    }, []);

    const openAdd = () => {
        setForm(EMPTY_FORM);
        setEditingId(null);
        setShowForm(true);
    };

    const openEdit = (entry: HostingEntry) => {
        setForm({
            domain: entry.domain,
            clientName: entry.clientName,
            clientWhatsapp: entry.clientWhatsapp,
            clientEmail: entry.clientEmail || '',
            hostingProvider: entry.hostingProvider,
            hostingStartDate: entry.hostingStartDate.split('T')[0],
            hostingEndDate: entry.hostingEndDate.split('T')[0],
            domainEndDate: entry.domainEndDate?.split('T')[0] || '',
            notifyBeforeDays: entry.notifyBeforeDays,
            notes: entry.notes || '',
        });
        setEditingId(entry.id);
        setShowForm(true);
    };

    const handleSubmit = async () => {
        setSubmitting(true);
        try {
            const payload = {
                ...form,
                clientEmail: form.clientEmail || null,
                // Explicit empty string clears domainEndDate on the API; an
                // undefined key would silently keep the old date on edit.
                domainEndDate: form.domainEndDate || '',
                notes: form.notes || null,
            };

            if (editingId) {
                await api.put(`/hosting/${editingId}`, payload);
                toast.success('Hosting entry updated');
            } else {
                await api.post('/hosting', payload);
                toast.success('Hosting entry created');
            }

            setShowForm(false);
            setEditingId(null);
            setForm(EMPTY_FORM);
            fetchData();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to save';
            toast.error('Error', { description: message });
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (entry: HostingEntry) => {
        if (!window.confirm(`Delete hosting entry for ${entry.domain}? This hides it from the monitor but does not remove the domain or website.`)) return;
        try {
            await api.delete(`/hosting/${entry.id}`);
            toast.success('Hosting entry removed');
            fetchData();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete';
            toast.error('Error', { description: message });
        }
    };

    const sendWhatsApp = (phone: string, domain: string, endDate: string) => {
        const daysLeft = getDaysLeft(endDate);
        const msg = `Halo! Ini reminder dari DFD Agency.\n\nDomain/hosting Anda *${domain}* akan expired dalam *${daysLeft} hari* (${new Date(endDate).toLocaleDateString('id-ID')}).\n\nSilakan hubungi kami untuk perpanjangan. Terima kasih! 🙏`;
        const normalized = normalizeWhatsappNumber(phone);
        if (!normalized) {
            toast.error('This entry has no valid WhatsApp number');
            return;
        }
        window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`, '_blank');
    };

    if (loading) return <div className="p-8 text-sm text-zinc-500">LOADING HOSTING DATA...</div>;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 flex items-center gap-2">
                        <Globe className="w-8 h-8" /> Hosting Monitor
                    </h1>
                    <p className="text-sm text-zinc-500">Track hosted websites, domains, and expiry reminders.</p>
                </div>
                <Button
                    onClick={openAdd}
                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    <Plus className="w-4 h-4 mr-2" /> Add Entry
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="admin-stagger grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Total', value: stats.total, color: 'border-zinc-200 bg-white' },
                    { label: 'Active', value: stats.active, color: 'border-emerald-200 bg-emerald-50' },
                    { label: 'Expiring Soon', value: stats.expiringSoon, color: 'border-amber-200 bg-amber-50' },
                    { label: 'Expired', value: stats.expired, color: 'border-rose-200 bg-rose-50' },
                ].map((stat) => (
                    <div key={stat.label} className={`rounded-2xl border ${stat.color} p-4 shadow-[0_1px_2px_rgba(16,24,40,0.05)]`}>
                        <p className="text-xs font-medium text-zinc-500">{stat.label}</p>
                        <p className="text-3xl font-semibold tracking-tight text-zinc-900">{stat.value}</p>
                    </div>
                ))}
            </div>

            {/* Form Modal */}
            {showForm && (
                <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-6 space-y-4 motion-safe:animate-in motion-safe:fade-in-0 duration-200 ease-out">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
                            {editingId ? 'Edit Hosting Entry' : 'New Hosting Entry'}
                        </h2>
                        <button onClick={() => setShowForm(false)}>
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Domain *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="example.com"
                                value={form.domain}
                                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Client Name *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="John Doe"
                                value={form.clientName}
                                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Client WhatsApp *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="62812xxxxxxx"
                                value={form.clientWhatsapp}
                                onChange={(e) => setForm({ ...form, clientWhatsapp: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Client Email</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="client@example.com"
                                value={form.clientEmail}
                                onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Hosting Provider *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="Niagahoster, Hostinger..."
                                value={form.hostingProvider}
                                onChange={(e) => setForm({ ...form, hostingProvider: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Notify Before (days)</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                type="number"
                                value={form.notifyBeforeDays}
                                onChange={(e) => setForm({ ...form, notifyBeforeDays: parseInt(e.target.value) || 30 })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Hosting Start *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                type="date"
                                value={form.hostingStartDate}
                                onChange={(e) => setForm({ ...form, hostingStartDate: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Hosting End *</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                type="date"
                                value={form.hostingEndDate}
                                onChange={(e) => setForm({ ...form, hostingEndDate: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Domain End Date</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                type="date"
                                value={form.domainEndDate}
                                onChange={(e) => setForm({ ...form, domainEndDate: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="font-medium text-xs">Notes</Label>
                            <Input
                                className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                placeholder="Additional notes..."
                                value={form.notes}
                                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            />
                        </div>
                    </div>

                    <Button
                        onClick={handleSubmit}
                        disabled={submitting || !form.domain || !form.clientName || !form.clientWhatsapp || !form.hostingProvider || !form.hostingStartDate || !form.hostingEndDate}
                        className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                    >
                        {submitting ? 'SAVING...' : editingId ? 'UPDATE ENTRY' : 'CREATE ENTRY'}
                    </Button>
                </div>
            )}

            {/* Hosting Table */}
            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-zinc-50 border-b border-zinc-200">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Domain</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Client</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Provider</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Hosting End</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Domain End</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Days Left</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {entries.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><Globe className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">No hosting entries yet.</p>
                                        <p className="text-sm text-zinc-500">Click &quot;Add Entry&quot; to get started.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            entries.map((entry) => {
                                const daysLeft = getDaysLeft(entry.hostingEndDate);
                                return (
                                    <TableRow key={entry.id} className={`${getRowBorder(entry.status, daysLeft)} border-b border-zinc-100`}>
                                        <TableCell className="font-medium">{entry.domain}</TableCell>
                                        <TableCell>
                                            <div className="font-medium">{entry.clientName}</div>
                                            <div className="text-xs text-zinc-500">{entry.clientWhatsapp}</div>
                                        </TableCell>
                                        <TableCell className="text-sm">{entry.hostingProvider}</TableCell>
                                        <TableCell className="text-sm font-mono">
                                            {new Date(entry.hostingEndDate).toLocaleDateString('id-ID')}
                                        </TableCell>
                                        <TableCell className="text-sm font-mono">
                                            {entry.domainEndDate ? (
                                                <span className={getDaysLeft(entry.domainEndDate) <= 30 ? 'font-medium text-red-700' : ''}>
                                                    {new Date(entry.domainEndDate).toLocaleDateString('id-ID')}
                                                </span>
                                            ) : (
                                                <span className="text-zinc-500">—</span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium border ${getStatusColor(entry.status, daysLeft)}`}>
                                                {daysLeft <= 0 ? `${Math.abs(daysLeft)}d OVERDUE` : `${daysLeft}d`}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium border ${getStatusColor(entry.status, daysLeft)}`}>
                                                {entry.status.replace('_', ' ')}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Send WhatsApp Reminder"
                                                    onClick={() => sendWhatsApp(entry.clientWhatsapp, entry.domain, entry.hostingEndDate)}
                                                    className="rounded-lg h-8 w-8 text-green-600 hover:bg-green-100"
                                                >
                                                    <MessageCircle className="w-4 h-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Edit"
                                                    onClick={() => openEdit(entry)}
                                                    className="rounded-lg h-8 w-8"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Delete"
                                                    onClick={() => handleDelete(entry)}
                                                    className="rounded-lg h-8 w-8 text-red-600 hover:bg-red-100"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
                {entries.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {entries.length} of {totalEntries} entr{totalEntries === 1 ? 'y' : 'ies'}
                        {totalEntries > 100 ? ' (first 100 shown)' : ''}
                    </p>
                )}
            </div>
        </div>
    );
}
