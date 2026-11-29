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
                    <h1 className="text-3xl font-black uppercase tracking-tight">Leads Engine</h1>
                    <p className="text-muted-foreground font-medium">Monitor and engage inbound agency inquiries.</p>
                </div>
                <Button onClick={fetchLeads} variant="outline" className="rounded-none border-2 border-foreground font-bold uppercase tracking-widest shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-foreground hover:text-background transition-none">
                    Sync CRM
                </Button>
            </div>

            <div className="border-2 border-foreground bg-background shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <Table>
                    <TableHeader className="bg-muted/30 border-b-2 border-foreground">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="font-bold text-black uppercase tracking-wider w-24">Date</TableHead>
                            <TableHead className="font-bold text-black uppercase tracking-wider">Prospect</TableHead>
                            <TableHead className="font-bold text-black uppercase tracking-wider">WhatsApp</TableHead>
                            <TableHead className="font-bold text-black uppercase tracking-wider">Message</TableHead>
                            <TableHead className="font-bold text-black uppercase tracking-wider w-40">Pipeline Status</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 font-bold text-muted-foreground">SCANNING DATABASES...</TableCell>
                            </TableRow>
                        ) : leads.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 font-bold text-muted-foreground">NO LEADS IN PIPELINE</TableCell>
                            </TableRow>
                        ) : (
                            leads.map((lead) => (
                                <TableRow key={lead.id} className="border-b-2 border-foreground/10 hover:bg-muted/30 transition-none">
                                    <TableCell className="font-mono text-xs">{new Date(lead.createdAt).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <div className="font-bold">{lead.name}</div>
                                        {lead.businessName && <div className="text-xs font-medium text-muted-foreground">{lead.businessName}</div>}
                                    </TableCell>
                                    <TableCell>
                                        <div className="text-xs font-mono">{lead.whatsapp}</div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => openWhatsApp(lead)}
                                            className="mt-1 h-7 rounded-none border-2 border-green-700 text-green-800 font-bold uppercase text-[10px] hover:bg-green-700 hover:text-white"
                                        >
                                            <MessageCircle className="w-3 h-3 mr-1" /> WhatsApp
                                        </Button>
                                    </TableCell>
                                    <TableCell className="max-w-xs truncate text-xs" title={lead.message || ''}>
                                        {lead.message || <span className="text-muted-foreground italic">No message recorded</span>}
                                    </TableCell>
                                    <TableCell>
                                        <Select value={lead.status} onValueChange={(val) => updateStatus(lead.id, val)}>
                                            <SelectTrigger className="w-full rounded-none border-2 border-foreground focus:ring-0 h-8 text-xs font-bold uppercase">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-none border-2 border-foreground">
                                                <SelectItem value="NEW" className="text-xs font-bold">● NEW</SelectItem>
                                                <SelectItem value="CONTACTED" className="text-xs font-bold text-blue-600">● CONTACTED</SelectItem>
                                                <SelectItem value="CLOSED_WON" className="text-xs font-bold text-green-600">★ WON</SelectItem>
                                                <SelectItem value="CLOSED_LOST" className="text-xs font-bold text-red-600">☒ LOST</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && leads.length > 0 && (
                    <p className="border-t-2 border-foreground/10 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Showing {leads.length} lead{leads.length === 1 ? '' : 's'} (limit 50)
                    </p>
                )}
            </div>
        </div>
    );
}
