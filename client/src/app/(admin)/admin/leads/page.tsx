'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { normalizeWhatsappNumber } from '@/lib/presentation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { MessageCircle } from 'lucide-react';

type LeadStatus = 'NEW' | 'CONTACTED' | 'CLOSED_WON' | 'CLOSED_LOST';

interface Lead {
    id: number;
    name: string;
    whatsapp: string;
    businessName: string | null;
    message: string | null;
    status: LeadStatus;
    createdAt: string;
}

export default function LeadsPage() {
    const [leads, setLeads] = useState<Lead[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchLeads = async () => {
        try {
            setLoading(true);
            const res = await api.get('/leads?limit=50');
            if (res.data.success) {
                setLeads(res.data.data);
            }
        } catch (error) {
            toast.error('Failed to load leads', { description: (error as Error).message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchLeads();
        })();
    }, []);

    const updateStatus = async (id: number, newStatus: string) => {
        try {
            const res = await api.put(`/leads/${id}/status`, { status: newStatus });
            if (res.data.success) {
                setLeads((current) => current.map((lead) =>
                    lead.id === id ? { ...lead, ...res.data.data } : lead
                ));
                toast.success('Lead status synced.');
            }
        } catch (error) {
            toast.error('Failed to update status', { description: (error as Error).message });
        }
    };

    const openWhatsApp = (lead: Lead) => {
        const number = normalizeWhatsappNumber(lead.whatsapp);
        if (!number) {
            toast.error('This lead has no WhatsApp number');
            return;
        }
        const text = `Halo ${lead.name}, terima kasih sudah menghubungi DFD Agency. Ada yang bisa kami bantu?`;
        window.open(`https://wa.me/${number}?text=${encodeURIComponent(text)}`, '_blank');
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Leads Engine</h1>
                    <p className="text-sm text-zinc-500">Monitor and engage inbound agency inquiries.</p>
                </div>
                <Button onClick={fetchLeads} variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium">
                    Sync CRM
                </Button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-24">Date</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Prospect</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">WhatsApp</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Message</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-40">Pipeline Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 font-medium text-zinc-500">SCANNING DATABASES...</TableCell>
                            </TableRow>
                        ) : leads.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><MessageCircle className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO LEADS IN PIPELINE</p>
                                        <p className="text-sm text-zinc-500">Monitor and engage inbound agency inquiries.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            leads.map((lead) => (
                                <TableRow key={lead.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                    <TableCell className="font-mono text-xs">{new Date(lead.createdAt).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <div className="font-medium">{lead.name}</div>
                                        {lead.businessName && <div className="text-xs font-medium text-zinc-500">{lead.businessName}</div>}
                                    </TableCell>
                                    <TableCell>
                                        <div className="text-xs font-mono">{lead.whatsapp}</div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => openWhatsApp(lead)}
                                            className="mt-1 h-7 rounded-lg border border-emerald-200 text-emerald-700 font-medium text-xs hover:bg-emerald-50 transition-colors duration-150"
                                        >
                                            <MessageCircle className="w-3 h-3 mr-1" /> WhatsApp
                                        </Button>
                                    </TableCell>
                                    <TableCell className="max-w-xs truncate text-xs" title={lead.message || ''}>
                                        {lead.message || <span className="text-zinc-500 italic">No message recorded</span>}
                                    </TableCell>
                                    <TableCell>
                                        <Select value={lead.status} onValueChange={(val) => updateStatus(lead.id, val)}>
                                            <SelectTrigger className="w-full rounded-lg border border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none h-8 text-xs font-medium">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-lg border border-zinc-200">
                                                <SelectItem value="NEW" className="text-xs font-medium">● NEW</SelectItem>
                                                <SelectItem value="CONTACTED" className="text-xs font-medium text-blue-600">● CONTACTED</SelectItem>
                                                <SelectItem value="CLOSED_WON" className="text-xs font-medium text-green-600">★ WON</SelectItem>
                                                <SelectItem value="CLOSED_LOST" className="text-xs font-medium text-red-600">☒ LOST</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && leads.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {leads.length} lead{leads.length === 1 ? '' : 's'} (limit 50)
                    </p>
                )}
            </div>
        </div>
    );
}
