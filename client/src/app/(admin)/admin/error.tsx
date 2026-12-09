'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, RefreshCcw, Home, Terminal } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AdminError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('ADMIN_MODULE_FAILURE:', error);
    }, [error]);

    return (
        <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 max-w-2xl mx-auto">
            <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="w-full bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-8"
            >
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 bg-rose-50 rounded-full">
                        <AlertTriangle className="w-6 h-6 text-rose-600" />
                    </div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                        Admin Protocol Breach
                    </span>
                </div>

                <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 mb-6">
                    Component <br />
                    <span className="text-zinc-400 font-normal italic">Destabilized.</span>
                </h1>

                <div className="bg-zinc-50 border border-zinc-200 p-6 rounded-2xl mb-8 text-sm relative group overflow-hidden">
                    <div className="flex items-center gap-2 mb-3 text-zinc-400 text-[11px] font-semibold uppercase tracking-wider">
                        <Terminal className="w-3 h-3" />
                        Stack Trace Excerpt
                    </div>
                    <p className="text-zinc-600 break-words leading-relaxed relative z-10">
                        {error.message || "An unhandled exception occurred during the administrative process."}
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                    <Button
                        onClick={() => reset()}
                        className="h-11 px-6 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 text-sm font-medium flex-1"
                    >
                        <RefreshCcw className="w-4 h-4 mr-2" />
                        Re-initialize Module
                    </Button>
                    <Button
                        variant="outline"
                        asChild
                        className="h-11 px-6 rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 text-sm font-medium flex-1"
                    >
                        <Link href="/admin">
                            <Home className="w-4 h-4 mr-2" />
                            Return to Base
                        </Link>
                    </Button>
                </div>
            </motion.div>

            <div className="mt-8 text-xs text-zinc-400">
                © DFD ADMIN_OS // FAULT_RECOVERY_ENGAGED
            </div>
        </div>
    );
}
