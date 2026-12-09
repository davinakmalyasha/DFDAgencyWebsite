'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ShieldAlert, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AdminNotFound() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="mb-8 bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-10 max-w-lg w-full"
            >
                <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <ShieldAlert className="w-8 h-8 text-zinc-500" />
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 mb-2">
                    RESOURCES_NOT_FOUND
                </h1>
                <p className="text-sm text-zinc-500 max-w-sm mx-auto">
                    The administrative module you are calling does not exist or has been restricted.
                </p>
            </motion.div>

            <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/admin">
                    <Button className="h-11 px-6 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 text-sm font-medium">
                        <LayoutDashboard className="w-4 h-4 mr-2" />
                        Admin Home
                    </Button>
                </Link>
                <Button
                    variant="outline"
                    onClick={() => window.history.back()}
                    className="h-11 px-6 rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 text-sm font-medium"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Previous Sector
                </Button>
            </div>

            <div className="mt-8 text-xs text-zinc-400">
                Error Protocol: 404_ADMIN_OVERSIGHT
            </div>
        </div>
    );
}
