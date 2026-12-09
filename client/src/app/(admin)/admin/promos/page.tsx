'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { PromoInput } from '@/lib/validations';
import { packageNameForPromo, type PackageOption } from '@/lib/presentation';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from 'sonner';
import { Megaphone, Edit2, Trash2 } from 'lucide-react';
import { PromoForm } from '@/components/promos/promo-form';

interface Promo extends PromoInput {
    id: number;
    createdAt: string;
}

export default function PromosPage() {
    const [promos, setPromos] = useState<Promo[]>([]);
    const [packages, setPackages] = useState<PackageOption[]>([]);
    const [loading, setLoading] = useState(true);

    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [selectedPromo, setSelectedPromo] = useState<Promo | undefined>(undefined);

    const fetchPromos = async () => {
        try {
            setLoading(true);
            const [promosResult, packagesResult] = await Promise.allSettled([
                api.get('/promos?limit=100'),
                api.get('/packages?limit=100&includeInactive=true'),
            ]);
            if (promosResult.status === 'fulfilled' && promosResult.value.data.success) {
                setPromos(promosResult.value.data.data);
            } else {
                toast.error('Failed to load promos');
            }
            if (packagesResult.status === 'fulfilled' && packagesResult.value.data.success) {
                setPackages(packagesResult.value.data.data || []);
            } else {
                toast.error('Failed to load package names');
            }
        } catch (error) {
            toast.error('Failed to load promos', { description: (error as Error).message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchPromos();
        })();
    }, []);

    const handleDelete = async (promo: Promo) => {
        if (!window.confirm(`Delete promo banner "${promo.text}"? This can't be undone.`)) return;
        try {
            const res = await api.delete(`/promos/${promo.id}`);
            if (res.data.success) {
                toast.success('Promo banner deleted.');
                fetchPromos();
            } else {
                toast.error('Delete failed', { description: res.data.message });
            }
        } catch {
            toast.error('Delete failed');
        }
    };

    const handleOpenForm = (promo?: Promo) => {
        setSelectedPromo(promo);
        setIsSheetOpen(true);
    };

    const handleFormSuccess = () => {
        setIsSheetOpen(false);
        fetchPromos();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Promo Banners</h1>
                    <p className="text-sm text-zinc-500">Manage top-bar announcements and flash sales.</p>
                </div>
                <Button
                    onClick={() => handleOpenForm()}
                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    <Megaphone className="mr-2 h-4 w-4" /> New Banner
                </Button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Banner Text</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Linked Package</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Timer</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 font-medium text-zinc-500">LOADING DATA...</TableCell>
                            </TableRow>
                        ) : promos.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><Megaphone className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO ACTIVE PROMOS FOUND</p>
                                        <p className="text-sm text-zinc-500">Manage top-bar announcements and flash sales.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            promos.map((promo) => (
                                <TableRow key={promo.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                    <TableCell>
                                        <div className="font-medium">{promo.text}</div>
                                        <div className="text-xs text-zinc-500">{promo.linkUrl || '-'}</div>
                                    </TableCell>
                                    <TableCell className="font-mono text-sm">{packageNameForPromo(promo.packageId, packages)}</TableCell>
                                    <TableCell>
                                        <div className="flex gap-2">
                                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium border ${promo.isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                                {promo.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-xs text-zinc-500 font-mono">
                                        {promo.startDate ? `Start: ${new Date(promo.startDate).toLocaleDateString()}` : 'No Start'}
                                        <br />
                                        {promo.endDate ? `End: ${new Date(promo.endDate).toLocaleDateString()}` : 'No End'}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="icon" onClick={() => handleOpenForm(promo)} className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 h-8 w-8">
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button variant="outline" size="icon" onClick={() => handleDelete(promo)} className="rounded-lg border border-zinc-200 text-rose-600 shadow-sm hover:bg-rose-50 transition-colors duration-150 h-8 w-8">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && promos.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {promos.length} promo{promos.length === 1 ? '' : 's'} (limit 100)
                    </p>
                )}
            </div>

            {/* Form Side Sheet */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent side="right" className="w-full sm:max-w-[400px] border-l border-zinc-200 p-0 overflow-y-auto bg-background">
                    <div className="p-6 border-b border-zinc-200">
                        <SheetHeader>
                            <SheetTitle className="text-xl font-semibold tracking-tight text-zinc-900">
                                {selectedPromo ? 'Edit Banner' : 'New Banner'}
                            </SheetTitle>
                            <SheetDescription className="font-medium text-zinc-500">
                                Configure the announcement bar properties below.
                            </SheetDescription>
                        </SheetHeader>
                    </div>
                    <div className="p-6">
                        {isSheetOpen && (
                            <PromoForm
                                initialData={selectedPromo}
                                onSuccess={handleFormSuccess}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
