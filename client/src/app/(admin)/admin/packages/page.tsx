'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { PackageInput } from '@/lib/validations';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from 'sonner';
import { Plus, Edit2, Trash2, Package } from 'lucide-react';
import { PackageForm } from '@/components/packages/package-form';

interface Package extends PackageInput {
    id: number;
    createdAt: string;
}

export default function PackagesPage() {
    const [packages, setPackages] = useState<Package[]>([]);
    const [loading, setLoading] = useState(true);

    // Sheet State
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [selectedPackage, setSelectedPackage] = useState<Package | undefined>(undefined);

    const fetchPackages = async () => {
        try {
            setLoading(true);
            const res = await api.get('/packages?limit=100&includeInactive=true');
            if (res.data.success) {
                setPackages(res.data.data);
            }
        } catch (error) {
            toast.error('Failed to load packages', { description: (error as Error).message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchPackages();
        })();
    }, []);

    const handleDelete = async (pkg: Package) => {
        if (!window.confirm(`Delete package "${pkg.name}"? Existing orders keep their snapshot, but it will disappear from the catalog.`)) return;
        try {
            const res = await api.delete(`/packages/${pkg.id}`);
            if (res.data.success) {
                toast.success('Package deleted via soft-delete.');
                fetchPackages();
            } else {
                toast.error('Delete failed', { description: res.data.message });
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unknown error';
            toast.error('Delete failed', { description: message });
        }
    };

    const handleOpenForm = (pkg?: Package) => {
        setSelectedPackage(pkg);
        setIsSheetOpen(true);
    };

    const handleFormSuccess = () => {
        setIsSheetOpen(false);
        fetchPackages();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Packages</h1>
                    <p className="text-sm text-zinc-500">Manage pricing tiers and features.</p>
                </div>
                <Button
                    onClick={() => handleOpenForm()}
                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    <Plus className="mr-2 h-4 w-4" /> New Package
                </Button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">ID</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Name</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Price (IDR)</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 font-medium text-zinc-500">LOADING DATA...</TableCell>
                            </TableRow>
                        ) : packages.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><Package className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO PACKAGES FOUND</p>
                                        <p className="text-sm text-zinc-500">Manage pricing tiers and features.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            packages.map((pkg) => (
                                <TableRow key={pkg.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                    <TableCell className="font-mono">{pkg.id}</TableCell>
                                    <TableCell>
                                        <div className="font-medium">{pkg.name}</div>
                                        <div className="text-xs text-zinc-500">{pkg.slug}</div>
                                    </TableCell>
                                    <TableCell className="font-mono">Rp {pkg.price.toLocaleString('id-ID')}</TableCell>
                                    <TableCell>
                                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium border ${pkg.isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                            {pkg.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="icon" onClick={() => handleOpenForm(pkg)} className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 h-8 w-8">
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button variant="outline" size="icon" onClick={() => handleDelete(pkg)} className="rounded-lg border border-zinc-200 text-rose-600 shadow-sm hover:bg-rose-50 transition-colors duration-150 h-8 w-8">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && packages.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {packages.length} package{packages.length === 1 ? '' : 's'} (limit 100)
                    </p>
                )}
            </div>

            {/* Form Side Sheet */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent side="right" className="w-full sm:max-w-[400px] border-l border-zinc-200 p-0 overflow-y-auto bg-background">
                    <div className="p-6 border-b border-zinc-200">
                        <SheetHeader>
                            <SheetTitle className="text-xl font-semibold tracking-tight text-zinc-900">
                                {selectedPackage ? 'Edit Package' : 'New Package'}
                            </SheetTitle>
                            <SheetDescription className="font-medium text-zinc-500">
                                Enter the core details below. Changes are instantly reflected via the API.
                            </SheetDescription>
                        </SheetHeader>
                    </div>
                    <div className="p-6">
                        {isSheetOpen && (
                            <PackageForm
                                initialData={selectedPackage}
                                onSuccess={handleFormSuccess}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
