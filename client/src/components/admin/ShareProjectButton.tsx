'use client';

import { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface Props {
    slug: string;
    variant?: 'default' | 'header';
}

export function ShareProjectButton({ slug, variant = 'default' }: Props) {
    const [copied, setCopied] = useState(false);
    const hasSlug = Boolean(slug && slug.trim());
    const url = hasSlug && typeof window !== 'undefined' ? `${window.location.origin}/p/${slug}` : '';

    async function copy() {
        if (!url) {
            toast.error('This project has no public slug yet');
            return;
        }
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            toast.success('Public link copied');
            setTimeout(() => setCopied(false), 2000);
        } catch { toast.error('Copy failed'); }
    }

    return (
        <Button
            onClick={copy}
            disabled={!hasSlug}
            variant="outline"
            size={variant === 'header' ? 'sm' : 'default'}
            className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 font-medium shadow-sm"
        >
            {copied ? <Check className="w-4 h-4 mr-2" /> : <Share2 className="w-4 h-4 mr-2" />}
            {copied ? 'Copied' : 'Share public link'}
        </Button>
    );
}
