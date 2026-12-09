"use client";

import { useEffect, useRef, useState } from "react";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { WifiOff, Wifi } from "lucide-react";
import { useDictionary } from "@/i18n/provider";

export function NetworkStatus() {
    const isOnline = useNetworkStatus();
    const dict = useDictionary();
    const reduceMotion = useReducedMotion();
    const [showReconnected, setShowReconnected] = useState(false);
    const wasOffline = useRef(false);

    // Only announce a reconnection after an actual drop — never on first load.
    useEffect(() => {
        if (!isOnline) {
            wasOffline.current = true;
            return;
        }
        if (!wasOffline.current) return;

        wasOffline.current = false;
        setShowReconnected(true);
        const timer = setTimeout(() => setShowReconnected(false), 3000);
        return () => clearTimeout(timer);
    }, [isOnline]);

    const pillTransition = { duration: reduceMotion ? 0.15 : 0.25, ease: "easeOut" as const };

    // Steady-state online renders nothing; the reconnected announcement above
    // is the existing transient behaviour, kept with its original timing.
    return (
        <AnimatePresence>
            {!isOnline && (
                <motion.div
                    key="offline-pill"
                    role="alert"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: 0.15, ease: "easeOut" } }}
                    transition={pillTransition}
                    style={{ x: "-50%" }}
                    className="fixed left-1/2 top-4 z-[9999] flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full bg-zinc-900/95 px-4 py-2.5 text-white shadow-lg shadow-zinc-950/20 ring-1 ring-white/10 backdrop-blur"
                >
                    <WifiOff className="h-4 w-4 shrink-0 text-rose-300" aria-hidden />
                    <span className="text-xs font-semibold">{dict.network.offlineTitle}</span>
                    <span className="hidden text-[11px] text-zinc-400 min-[420px]:inline">{dict.network.retrying}</span>
                </motion.div>
            )}

            {showReconnected && isOnline && (
                <motion.div
                    key="reconnected-pill"
                    role="status"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: 0.15, ease: "easeOut" } }}
                    transition={pillTransition}
                    style={{ x: "-50%" }}
                    className="fixed left-1/2 top-4 z-[9999] flex max-w-[calc(100vw-2rem)] items-center justify-center gap-2.5 rounded-full bg-zinc-900/95 px-4 py-2.5 text-white shadow-lg shadow-zinc-950/20 ring-1 ring-white/10 backdrop-blur"
                >
                    <Wifi className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
                    <span className="text-xs font-semibold">{dict.network.backOnline}</span>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
