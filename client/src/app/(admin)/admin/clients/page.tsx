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
import { Loader2, Users } from 'lucide-react';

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
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Clients &amp; Staff</h1>
                <div className="flex flex-wrap gap-2">
                    <Input placeholder="Search email/username" value={search} onChange={e => setSearch(e.target.value)} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none w-full sm:w-64" />
                    <Button variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium" onClick={() => load(search, roleFilter)}>Search</Button>
                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild><Button className="rounded-lg font-medium">Create account</Button></DialogTrigger>
                        <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl">
                            <DialogHeader><DialogTitle className="text-lg font-semibold tracking-tight text-zinc-900">New client or staff account</DialogTitle></DialogHeader>
                            <div className="space-y-3 pt-2">
                                <Input placeholder="Username" value={form.username} onChange={e => setForm(s => ({ ...s, username: e.target.value }))} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" />
                                <Input placeholder="Email" value={form.email} onChange={e => setForm(s => ({ ...s, email: e.target.value }))} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" />
                                <Input placeholder="Password (min 8, letters+numbers)" type="password" value={form.password} onChange={e => setForm(s => ({ ...s, password: e.target.value }))} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" />
                                <Select value={form.role} onValueChange={v => setForm(s => ({ ...s, role: v }))}><SelectTrigger className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CLIENT">CLIENT</SelectItem><SelectItem value="EDITOR">EDITOR</SelectItem></SelectContent></Select>
                                <Button onClick={create} className="w-full rounded-lg font-medium">Create with password</Button>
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
                        className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium"
                    >
                        {role === 'ALL' ? 'All' : role === 'CLIENT' ? 'Clients' : role === 'EDITOR' ? 'Editors' : 'Superadmins'}
                    </Button>
                ))}
            </div>

            {error && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3">
                    <p className="text-sm font-medium text-red-800">{error}</p>
                    <Button size="sm" variant="outline" onClick={() => load(search, roleFilter)} className="rounded-lg border border-rose-200 font-medium text-rose-700 hover:bg-rose-50 transition-colors duration-150">Retry</Button>
                </div>
            )}

            <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <CardHeader className="border-b border-zinc-200"><CardTitle className="text-sm font-semibold text-zinc-900">{cardTitle}</CardTitle></CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-zinc-50"><tr className="border-b border-zinc-200"><th className="text-left p-3 text-xs font-medium uppercase tracking-wider text-zinc-500">User</th><th className="text-left p-3 text-xs font-medium uppercase tracking-wider text-zinc-500">Email</th><th className="text-left p-3 text-xs font-medium uppercase tracking-wider text-zinc-500">Role</th><th className="text-left p-3 text-xs font-medium uppercase tracking-wider text-zinc-500">Project</th><th className="text-left p-3 text-xs font-medium uppercase tracking-wider text-zinc-500">Actions</th></tr></thead>
                            <tbody className="admin-rows">
                                {loading && (
                                    <tr><td colSpan={5} className="p-6 text-center text-zinc-500 font-medium"><Loader2 className="inline w-4 h-4 mr-2 animate-spin" />Loading accounts…</td></tr>
                                )}
                                {!loading && rows.map((u) => (
                                    <tr key={u.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                        <td className="p-2 font-medium">{u.username}</td>
                                        <td className="p-2 font-mono text-xs">{u.email}</td>
                                        <td className="p-2">
                                            <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-medium border border-zinc-200 bg-zinc-50 text-zinc-700">{u.role}</span>
                                        </td>
                                        <td className="p-2 text-xs">
                                            {u.leadName || (u.leadId ? `Lead #${u.leadId}` : <span className="text-zinc-500">Not linked</span>)}
                                        </td>
                                        <td className="p-2 flex flex-wrap gap-1">
                                            <Button size="sm" variant="outline" className="rounded-lg h-7" onClick={() => copy(u.email, 'Email')}>Copy email</Button>
                                            {u.role === 'CLIENT' && (
                                                <Button size="sm" variant="outline" className="rounded-lg h-7" onClick={() => openLink(u)}>Link project</Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="rounded-lg h-7 text-rose-600 hover:bg-rose-50 transition-colors duration-150"
                                                disabled={revokingId === u.id}
                                                onClick={() => revoke(u)}
                                            >
                                                {revokingId === u.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                                                Revoke
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {!loading && rows.length === 0 && <tr><td colSpan={5} className="p-12"><div className="flex flex-col items-center gap-3 text-center"><div className="bg-zinc-100 rounded-full p-3"><Users className="h-5 w-5 text-zinc-400" /></div><p className="text-sm font-medium text-zinc-900">No accounts match this view</p></div></td></tr>}
                            </tbody>
                        </table>
                    </div>
                    {!loading && rows.length > 0 && (
                        <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                            Showing {rows.length} account{rows.length === 1 ? '' : 's'} (limit 100)
                        </p>
                    )}
                </CardContent>
            </Card>

            <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
                <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl">
                    <DialogHeader><DialogTitle className="text-lg font-semibold tracking-tight text-zinc-900">Link project</DialogTitle></DialogHeader>
                    <p className="text-xs text-zinc-500">
                        {linkUser?.email} will see every order attached to the selected lead in the client portal.
                    </p>
                    <div className="space-y-3 pt-2">
                        <Select value={linkLead} onValueChange={setLinkLead}>
                            <SelectTrigger className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none">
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
                        {leadsError && <p className="text-xs font-medium text-red-600">{leadsError}</p>}
                        <div className="flex gap-2">
                            <Button disabled={!linkLead || saving} onClick={() => saveLink(false)} className="flex-1 rounded-lg font-medium">
                                {saving ? 'Saving…' : 'Link project'}
                            </Button>
                            {linkUser?.leadId && (
                                <Button disabled={saving} variant="outline" onClick={() => saveLink(true)} className="rounded-lg font-medium">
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
