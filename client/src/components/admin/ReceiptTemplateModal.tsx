'use client';

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Copy, Check, Download } from 'lucide-react';
import { toast } from 'sonner';

interface OrderReceiptModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    order: {
        id: string;
        totalAmount: string;
        Lead?: { name: string; whatsapp: string; businessName: string | null } | null;
        Package?: { name: string } | null;
        briefData?: { description?: string };
    } | null;
}

export function ReceiptTemplateModal({ open, onOpenChange, order }: OrderReceiptModalProps) {
    const [copied, setCopied] = React.useState(false);

    if (!order) return null;

    const formatRp = (amount: string) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        }).format(Number(amount));
    };

    const portalUrl = `${window.location.origin}/client/login`;

    const templateText = `--- DFD AGENCY ORDER RECEIPT ---
🚀 Project: ${order.Package?.name || 'N/A'}
📝 Description: ${order.briefData?.description || 'N/A'}
🧾 Receipt ID: ${order.id.toUpperCase()}
💰 Total: ${formatRp(order.totalAmount)}

👤 Client: ${order.Lead?.name || 'N/A'}
🏢 Business: ${order.Lead?.businessName || '-'}
📞 WhatsApp: ${order.Lead?.whatsapp || '-'}

🔗 Client Portal:
${portalUrl}
--------------------------------`;

    const handleCopy = () => {
        navigator.clipboard.writeText(templateText);
        setCopied(true);
        toast.success('Template copied to clipboard');
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const element = document.createElement('a');
        const file = new Blob([templateText], { type: 'text/plain' });
        element.href = URL.createObjectURL(file);
        element.download = `Receipt-${order.id.slice(0, 8)}.txt`;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
        toast.success('Template downloaded as .txt');
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="rounded-2xl border border-zinc-200 bg-white shadow-xl max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-xl font-semibold tracking-tight text-zinc-900">Order Receipt Template</DialogTitle>
                    <DialogDescription className="font-medium">
                        Copy or download this template to share with the client or for internal records.
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-4 bg-zinc-50 border border-zinc-200 p-4 font-mono text-xs whitespace-pre-wrap relative group">
                    {templateText}
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="icon" variant="outline" className="h-8 w-8 rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150" onClick={handleCopy}>
                            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                        </Button>
                    </div>
                </div>

                <DialogFooter className="flex-col sm:flex-row gap-3 pt-6">
                    <Button 
                        variant="outline" 
                        className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium flex-1"
                        onClick={handleDownload}
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download .txt
                    </Button>
                    <Button 
                        className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium flex-1"
                        onClick={handleCopy}
                    >
                        {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? 'Copied!' : 'Copy Template'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
