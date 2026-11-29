'use client';
import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

type RoleFilter = 'ALL' | 'CLIENT' | 'EDITOR' | 'SUPERADMIN';

interface ClientRow {
    id: number;
    username: string;
    email: string;
    role: string;
    leadId?: number | null;
    leadName?: string | null;
}

interface LeadRow {
    id: number;
    name: string;
    whatsapp: string;
    businessName?: string | null;
}

export default function AdminClientsPage() {
    const [rows, setRows] = useState<ClientRow[]>([]);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState({ username: '', email: '', password: '', role: 'CLIENT' });
    const [leads, setLeads] = useState<LeadRow[]>([]);
    const [leadsLoading, setLeadsLoading] = useState(false);
    const [leadsError, setLeadsError] = useState('');
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUser, setLinkUser] = useState<ClientRow | null>(null);
    const [linkLead, setLinkLead] = useState('');
    const [saving, setSaving] = useState(false);
    const [revokingId, setRevokingId] = useState<number | null>(null);

    const load = useCallback(async (query: string, role: RoleFilter) => {
        setLoading(true);
        setError('');
        try {
            const params: Record<string, string | number> = { limit: 100 };
            if (query.trim()) params.search = query.trim();
            if (role !== 'ALL') params.role = role;
            const r = await api.get('/users', { params });
            setRows(r.data.data || []);
        } catch (e: unknown) {
            setRows([]);
            setError(getResponseMessage(e) || 'Could not load users');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void (async () => {
            await load('', 'ALL');
        })();
    }, [load]);

    function changeRole(role: RoleFilter) {
        setRoleFilter(role);
        void load(search, role);
    }

    async function create() {
        try {
            await api.post('/users', form);
            toast.success(form.role === 'CLIENT' ? 'Client created with password login' : 'Staff account created');
            setOpen(false);
            setForm({ username: '', email: '', password: '', role: 'CLIENT' });
            await load(search, roleFilter);
        } catch (e: unknown) { toast.error(getResponseMessage(e) || 'Create failed'); }
    }

    async function copy(text: string, label: string) {
        await navigator.clipboard.writeText(text);
        toast.success(`${label} copied`);
    }

    async function revoke(user: ClientRow) {
        if (!window.confirm(`Revoke every session for ${user.username} (${user.email})? They will have to sign in again.`)) return;
        setRevokingId(user.id);
        try {
            await api.post(`/users/${user.id}/revoke`);
            toast.success('Sessions revoked');
        } catch (e: unknown) {
            toast.error(getResponseMessage(e) || 'Could not revoke sessions');
        } finally {
            setRevokingId(null);
        }
    }

    async function openLink(user: ClientRow) {
        setLinkUser(user);
        setLinkLead(user.leadId ? String(user.leadId) : '');
        setLinkOpen(true);
        setLeads([]);
        setLeadsError('');
        setLeadsLoading(true);
        try {
            const r = await api.get('/leads?limit=100');
            setLeads(r.data.data || []);
        } catch (e: unknown) {
            setLeadsError(getResponseMessage(e) || 'Could not load leads');
            toast.error(getResponseMessage(e) || 'Could not load leads');
        } finally {
            setLeadsLoading(false);
        }
    }

    async function saveLink(clear = false) {
        if (!linkUser) return;
        setSaving(true);
        try {
            await api.put(`/users/${linkUser.id}`, clear ? { clearLead: true } : { leadId: Number(linkLead) });
            toast.success(clear ? 'Project unlinked' : 'Project linked — the client now sees it in the portal');
            setLinkOpen(false);
            await load(search, roleFilter);
        } catch (e: unknown) {
            toast.error(getResponseMessage(e) || 'Link failed');
        } finally {
            setSaving(false);
        }
    }

    const cardTitle = roleFilter === 'ALL' ? 'All users' : roleFilter === 'CLIENT' ? 'Clients' : roleFilter === 'EDITOR' ? 'Editors' : 'Superadmins';

    return (
        <div className="space-y-6 p-1">
            <div className="flex flex-wrap gap-3 items-center justify-between">
                <h1 className="text-2xl font-black uppercase">Clients &amp; Staff</h1>
                <div className="flex flex-wrap gap-2">
                    <Input placeholder="Search email/username" value={search} onChange={e => setSearch(e.target.value)} className="rounded-none border-foreground w-full sm:w-64" />
                    <Button variant="outline" className="rounded-none border-foreground" onClick={() => load(search, roleFilter)}>Search</Button>
                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild><Button className="rounded-none font-bold uppercase">Create account</Button></DialogTrigger>
                        <DialogContent className="rounded-none border-2 border-foreground">
                            <DialogHeader><DialogTitle className="font-black uppercase">New client or staff account</DialogTitle></DialogHeader>
                            <div className="space-y-3 pt-2">
                                <Input placeholder="Username" value={form.username} onChange={e => setForm(s => ({ ...s, username: e.target.value }))} className="rounded-none border-foreground" />
                                <Input placeholder="Email" value={form.email} onChange={e => setForm(s => ({ ...s, email: e.target.value }))} className="rounded-none border-foreground" />
                                <Input placeholder="Password (min 8, letters+numbers)" type="password" value={form.password} onChange={e => setForm(s => ({ ...s, password: e.target.value }))} className="rounded-none border-foreground" />
                                <Select value={form.role} onValueChange={v => setForm(s => ({ ...s, role: v }))}><SelectTrigger className="rounded-none border-foreground"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CLIENT">CLIENT</SelectItem><SelectItem value="EDITOR">EDITOR</SelectItem></SelectContent></Select>
                                <Button onClick={create} className="w-full rounded-none font-bold uppercase">Create with password</Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                {(['ALL', 'CLIENT', 'EDITOR', 'SUPERADMIN'] as const).map((role) => (
                    <Button
                        key={role}
                        size="sm"
                        variant={roleFilter === role ? 'default' : 'outline'}
                        onClick={() => changeRole(role)}
                        className="rounded-none border-2 border-foreground font-bold uppercase tracking-widest"
                    >
                        {role === 'ALL' ? 'All' : role === 'CLIENT' ? 'Clients' : role === 'EDITOR' ? 'Editors' : 'Superadmins'}
                    </Button>
                ))}
            </div>

            {error && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-red-600 bg-red-50 p-3">
                    <p className="text-sm font-bold text-red-800">{error}</p>
                    <Button size="sm" variant="outline" onClick={() => load(search, roleFilter)} className="rounded-none border-2 border-red-600 font-bold uppercase text-red-700">Retry</Button>
                </div>
            )}

            <Card className="border-2 border-foreground rounded-none">
                <CardHeader className="border-b-2 border-foreground bg-muted/20"><CardTitle className="text-sm font-black uppercase">{cardTitle}</CardTitle></CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/30"><tr className="border-b-2 border-foreground"><th className="text-left p-2">User</th><th className="text-left p-2">Email</th><th className="text-left p-2">Role</th><th className="text-left p-2">Project</th><th className="text-left p-2">Actions</th></tr></thead>
                            <tbody>
                                {loading && (
                                    <tr><td colSpan={5} className="p-6 text-center text-muted-foreground font-bold uppercase tracking-widest"><Loader2 className="inline w-4 h-4 mr-2 animate-spin" />Loading accounts…</td></tr>
                                )}
                                {!loading && rows.map((u) => (
                                    <tr key={u.id} className="border-b">
                                        <td className="p-2 font-bold">{u.username}</td>
                                        <td className="p-2 font-mono text-xs">{u.email}</td>
                                        <td className="p-2">
                                            <span className="px-2 py-0.5 text-[10px] font-black uppercase border-2 border-foreground bg-muted/30">{u.role}</span>
                                        </td>
                                        <td className="p-2 text-xs">
                                            {u.leadName || (u.leadId ? `Lead #${u.leadId}` : <span className="text-muted-foreground">Not linked</span>)}
                                        </td>
                                        <td className="p-2 flex flex-wrap gap-1">
                                            <Button size="sm" variant="outline" className="rounded-none h-7" onClick={() => copy(u.email, 'Email')}>Copy email</Button>
                                            {u.role === 'CLIENT' && (
                                                <Button size="sm" variant="outline" className="rounded-none h-7" onClick={() => openLink(u)}>Link project</Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="rounded-none h-7 text-red-600"
                                                disabled={revokingId === u.id}
                                                onClick={() => revoke(u)}
                                            >
                                                {revokingId === u.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                                                Revoke
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {!loading && rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No accounts match this view</td></tr>}
                            </tbody>
                        </table>
                    </div>
                    {!loading && rows.length > 0 && (
                        <p className="border-t-2 border-foreground/10 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            Showing {rows.length} account{rows.length === 1 ? '' : 's'} (limit 100)
                        </p>
                    )}
                </CardContent>
            </Card>

            <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
                <DialogContent className="rounded-none border-2 border-foreground">
                    <DialogHeader><DialogTitle className="font-black uppercase">Link project</DialogTitle></DialogHeader>
                    <p className="text-xs text-muted-foreground">
                        {linkUser?.email} will see every order attached to the selected lead in the client portal.
                    </p>
                    <div className="space-y-3 pt-2">
                        <Select value={linkLead} onValueChange={setLinkLead}>
                            <SelectTrigger className="rounded-none border-foreground">
                                <SelectValue placeholder={leadsLoading ? 'Loading leads…' : 'Choose a lead'} />
                            </SelectTrigger>
                            <SelectContent>
                                {leads.map((lead) => (
                                    <SelectItem key={lead.id} value={String(lead.id)}>
                                        #{lead.id} · {lead.name} · {lead.whatsapp}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {leadsError && <p className="text-xs font-bold text-red-600">{leadsError}</p>}
                        <div className="flex gap-2">
                            <Button disabled={!linkLead || saving} onClick={() => saveLink(false)} className="flex-1 rounded-none font-bold uppercase">
                                {saving ? 'Saving…' : 'Link project'}
                            </Button>
                            {linkUser?.leadId && (
                                <Button disabled={saving} variant="outline" onClick={() => saveLink(true)} className="rounded-none font-bold uppercase">
                                    Unlink
                                </Button>
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
