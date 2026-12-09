'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Rocket, CreditCard, FileText, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { ReceiptTemplateModal } from '@/components/admin/ReceiptTemplateModal';

interface Lead {
    id: number;
    name: string;
    whatsapp: string;
    businessName: string | null;
}

interface Package {
    id: number;
    name: string;
}

interface LinkedProject {
    id: number;
    title: string;
}

interface Order {
    id: string;
    idempotencyKey: string | null;
    totalAmount: string;
    status: 'PENDING_PAYMENT' | 'PROCESSING' | 'REVISION' | 'COMPLETED' | 'CANCELLED';
    createdAt: string;
    handoffUrl?: string | null;
    Lead: Lead;
    Package: Package;
    Project: LinkedProject | null;
    briefData?: { description?: string };
    // The admin API serializes the note count as a number, not { Notes }.
    _count?: number;
}

const ORDER_STATUSES = ['PENDING_PAYMENT', 'PROCESSING', 'REVISION', 'COMPLETED', 'CANCELLED'] as const;

export default function OrdersPage() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [selectedOrderForPayment, setSelectedOrderForPayment] = useState<Order | null>(null);
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);
    const [selectedOrderForReceipt, setSelectedOrderForReceipt] = useState<Order | null>(null);

    // Delete confirmation state
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
    const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const res = await api.get('/orders?limit=50');
            if (res.data.success) {
                setOrders(res.data.data);
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Network error';
            toast.error('Failed to load orders', { description: message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchOrders();
        })();
    }, []);

    const handleStatusChange = async (orderId: string, newStatus: string) => {
        try {
            const res = await api.patch(`/orders/${orderId}/status`, { status: newStatus });
            const updated = res.data.data as Partial<Order> | undefined;
            // The response is now the full order. Merge it so the handoff URL
            // and nested relations stay intact after a list-page status change.
            setOrders((current) => current.map((order) => order.id === orderId
                ? { ...order, ...updated, handoffUrl: updated?.handoffUrl ?? order.handoffUrl }
                : order));
            toast.success(`Status updated to ${newStatus}`);
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Update failed';
            toast.error('Status update failed', { description: message });
        }
    };

    const handleDelete = async (orderId: string) => {
        try {
            await api.delete(`/orders/${orderId}`);
            toast.success('Order deleted');
            setDeleteDialogOpen(false);
            setDeleteTarget(null);
            fetchOrders();
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Delete failed';
            toast.error('Delete failed', { description: message });
        }
    };

    const handleBulkCleanup = async () => {
        const pendingOrders = orders.filter((o) => o.status === 'PENDING_PAYMENT');
        if (pendingOrders.length === 0) {
            toast.info('No pending orders to clean up');
            return;
        }
        try {
            const results = await Promise.allSettled(pendingOrders.map((o) => api.delete(`/orders/${o.id}`)));
            const successCount = results.filter(r => r.status === 'fulfilled').length;
            const failCount = results.length - successCount;

            if (failCount === 0) {
                toast.success(`${successCount} pending orders deleted`);
            } else if (successCount > 0) {
                toast.warning(`Partial Success: ${successCount} deleted, ${failCount} failed`);
            } else {
                toast.error(`Failed to delete all ${failCount} pending orders`);
            }
            
            setBulkDeleteDialogOpen(false);
            fetchOrders();
        } catch {
            toast.error('Unexpected error during bulk cleanup');
        }
    };

    const handlePromote = async (orderId: string) => {
        try {
            const res = await api.post(`/orders/${orderId}/promote`);
            if (res.data.success) {
                toast.success('Order promoted to portfolio!', { description: `Project "${res.data.data.title}" created.` });
                fetchOrders();
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Promotion failed';
            toast.error('Promote failed', { description: message });
        }
    };

    const handlePayClick = (order: Order) => {
        setSelectedOrderForPayment(order);
        setPaymentModalOpen(true);
    };

    const handleReceiptClick = (order: Order) => {
        setSelectedOrderForReceipt(order);
        setReceiptModalOpen(true);
    };

    const getStatusStyle = (status: string) => {
        switch (status) {
            case 'COMPLETED': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            case 'PROCESSING': return 'bg-blue-50 text-blue-700 border-blue-200';
            case 'REVISION': return 'bg-amber-50 text-amber-700 border-amber-200';
            case 'PENDING_PAYMENT': return 'bg-amber-50 text-amber-700 border-amber-200';
            case 'CANCELLED': return 'bg-rose-50 text-rose-700 border-rose-200';
            default: return 'bg-zinc-50 text-zinc-700 border-zinc-200';
        }
    };

    const pendingCount = orders.filter(o => o.status === 'PENDING_PAYMENT').length;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Order Pipeline</h1>
                    <p className="text-sm text-zinc-500">Manage orders and promote completed ones to portfolio.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {pendingCount > 0 && (
                        <Button
                            onClick={() => setBulkDeleteDialogOpen(true)}
                            variant="outline"
                            className="rounded-lg border border-rose-200 text-rose-600 font-medium shadow-sm hover:bg-rose-50 transition-colors duration-150"
                        >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Clean Pending (Page) ({pendingCount})
                        </Button>
                    )}
                    <Button onClick={fetchOrders} variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium">
                        Refresh
                    </Button>
                </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-32">Date</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Client</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Package</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Amount</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Status</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 font-medium text-zinc-500">LOADING PIPELINE...</TableCell>
                            </TableRow>
                        ) : orders.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><FileText className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO ORDERS FOUND</p>
                                        <p className="text-sm text-zinc-500">Manage orders and promote completed ones to portfolio.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            orders.map((order) => (
                                <TableRow key={order.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                    <TableCell className="font-mono text-xs">{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <div className="font-medium">{order.Lead?.name ?? '—'}</div>
                                        <div className="text-xs font-mono text-zinc-500">{order.Lead?.whatsapp ?? ''}</div>
                                    </TableCell>
                                    <TableCell className="font-medium text-sm">{order.Package?.name ?? `#${order.id}`}</TableCell>
                                    <TableCell className="font-mono font-medium">
                                        Rp {Number(order.totalAmount).toLocaleString('id-ID')}
                                    </TableCell>
                                    <TableCell>
                                        <Select
                                            value={order.status}
                                            onValueChange={(val) => handleStatusChange(order.id, val)}
                                        >
                                            <SelectTrigger className={`w-[160px] rounded-full border text-xs font-medium h-8 ${getStatusStyle(order.status)}`}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-lg border border-zinc-200">
                                                {ORDER_STATUSES.map((s) => (
                                                    <SelectItem key={s} value={s} className="text-xs font-medium">
                                                        {s.replace(/_/g, ' ')}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            {/* Manage Order Details */}
                                            <Button
                                                size="icon"
                                                variant="outline"
                                                title="Manage Order Details"
                                                className="relative rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 shadow-sm"
                                                asChild
                                            >
                                                <Link href={`/admin/orders/${order.id}`}>
                                                    <FileText className="h-4 w-4" />
                                                    {typeof order._count === 'number' && order._count > 0 && (
                                                        <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white shadow-sm border border-zinc-200">
                                                            {order._count}
                                                        </span>
                                                    )}
                                                </Link>
                                            </Button>
                                            
                                            {order.status === 'PENDING_PAYMENT' && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handlePayClick(order)}
                                                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 text-xs font-medium"
                                                >
                                                    <CreditCard className="w-3 h-3 mr-1" />
                                                    Pay
                                                </Button>
                                            )}
                                            {['PROCESSING', 'COMPLETED'].includes(order.status) && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleReceiptClick(order)}
                                                    variant="outline"
                                                    className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 text-zinc-700 text-xs font-medium"
                                                >
                                                    <FileText className="w-3 h-3 mr-1" />
                                                    Receipt
                                                </Button>
                                            )}
                                            {order.status === 'COMPLETED' && !order.Project && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handlePromote(order.id)}
                                                    className="rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 shadow-sm transition-colors duration-150"
                                                >
                                                    <Rocket className="w-3 h-3 mr-1" />
                                                    Promote
                                                </Button>
                                            )}
                                            {order.Project && (
                                                <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200 bg-emerald-50">
                                                    ✓ Portfolio #{order.Project.id}
                                                </span>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => { setDeleteTarget(order); setDeleteDialogOpen(true); }}
                                                className="rounded-lg border border-rose-200 text-rose-600 text-xs font-medium shadow-sm hover:bg-rose-50 transition-colors duration-150"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && orders.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {orders.length} most recent order{orders.length === 1 ? '' : 's'} (page limit 50)
                    </p>
                )}
            </div>

            {/* Payment Modal */}
            <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
                <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold tracking-tight text-zinc-900">Manual Payment Confirmation</DialogTitle>
                        <DialogDescription className="font-medium text-foreground">
                            Instruct the client to transfer the total amount to the following bank account.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="bg-zinc-50 border border-zinc-200 p-4 text-center">
                            <p className="text-sm font-medium text-zinc-700 mb-1">Bank BCA</p>
                            <p className="font-semibold text-3xl tracking-widest text-[#0066AE]">1234 5678 90</p>
                            <p className="font-medium text-sm text-zinc-500 mt-1 uppercase">A.N. DFD Agency</p>
                        </div>
                        <div className="flex justify-between items-center border border-zinc-200 p-3 bg-zinc-50">
                            <span className="font-medium text-xs">Total Amount:</span>
                            <span className="font-semibold text-lg">
                                Rp {selectedOrderForPayment ? Number(selectedOrderForPayment.totalAmount).toLocaleString('id-ID') : '0'}
                            </span>
                        </div>
                        <div className="pt-2">
                            <Button
                                onClick={() => {
                                    if (!selectedOrderForPayment?.Lead?.whatsapp) return;
                                    const text = `Halo Kak ${selectedOrderForPayment.Lead.name},\n\nTerima kasih telah memesan paket *${selectedOrderForPayment.Package?.name}* di DFD Agency.\n\nBerikut adalah rincian tagihan Anda:\n*Order ID:* ${selectedOrderForPayment.id}\n*Total:* Rp ${Number(selectedOrderForPayment.totalAmount).toLocaleString('id-ID')}\n\nMohon lakukan transfer ke rekening berikut:\n*BCA:* 1234 5678 90 (A.N. DFD Agency)\n\nSilakan balas pesan ini dengan *Bukti Transfer* jika sudah melakukan pembayaran agar project bisa segera kami proses.\n\nTerima kasih! 🙏`;
                                    let waNum = selectedOrderForPayment.Lead.whatsapp.replace(/\D/g, '');
                                    if (waNum.startsWith('0')) waNum = '62' + waNum.substring(1);
                                    const waLink = `https://wa.me/${waNum}?text=${encodeURIComponent(text)}`;
                                    window.open(waLink, '_blank');
                                }}
                                className="w-full rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 shadow-sm transition-colors duration-150 h-12"
                            >
                                WhatsApp Client (Proof of Payment)
                            </Button>
                        </div>
                        <p className="text-xs font-medium text-zinc-500 text-center mt-2 uppercase tracking-wide">
                            Once the client sends the payment proof, manually change the status to &quot;PROCESSING&quot;.
                        </p>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Single Delete Confirmation */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold tracking-tight text-zinc-900 text-red-600">Delete Order?</DialogTitle>
                        <DialogDescription className="font-medium">
                            This will soft-delete the order from <span className="font-medium">{deleteTarget?.Lead?.name}</span> for <span className="font-medium">{deleteTarget?.Package?.name}</span>. The record will be hidden but not permanently removed from the database.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <DialogClose asChild>
                            <Button variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium">Cancel</Button>
                        </DialogClose>
                        <Button onClick={() => deleteTarget && handleDelete(deleteTarget.id)} className="rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 shadow-sm transition-colors duration-150">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Bulk Delete Confirmation */}
            <Dialog open={bulkDeleteDialogOpen} onOpenChange={setBulkDeleteDialogOpen}>
                <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold tracking-tight text-zinc-900 text-red-600">Delete {pendingCount} Pending Orders From This Page?</DialogTitle>
                        <DialogDescription className="font-medium">
                            This soft-deletes the <span className="font-medium">{pendingCount}</span> PENDING_PAYMENT order{pendingCount === 1 ? '' : 's'} currently loaded on this page (up to 50). It does not delete the entire order database. Records are hidden, not permanently removed.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <DialogClose asChild>
                            <Button variant="outline" className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium">Cancel</Button>
                        </DialogClose>
                        <Button onClick={handleBulkCleanup} className="rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700 shadow-sm transition-colors duration-150">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete Loaded Pending ({pendingCount})
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <ReceiptTemplateModal 
                open={receiptModalOpen} 
                onOpenChange={setReceiptModalOpen} 
                order={selectedOrderForReceipt} 
            />
        </div>
    );
}
