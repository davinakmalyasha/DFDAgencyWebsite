'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { resolveWhatsappHref, resolveWhatsappNumber } from '@/lib/public-content';

let cachedNumber: string | null = null;
let inflight: Promise<string> | null = null;

function fetchWhatsappNumber(): Promise<string> {
    if (cachedNumber) return Promise.resolve(cachedNumber);
    if (!inflight) {
        inflight = api
            .get('/settings')
            .then((res) => {
                cachedNumber = resolveWhatsappNumber(res.data?.data?.whatsappNumber);
                return cachedNumber;
            })
            .catch(() => resolveWhatsappNumber(null))
            .finally(() => {
                inflight = null;
            });
    }
    return inflight;
}

/**
 * WhatsApp number for tap-to-chat links. A server-provided value (from the
 * public settings already fetched by the page) wins immediately; otherwise
 * the public settings API is read on the client, with the centralized
 * fallback only when that fails or omits the field.
 */
export function useWhatsappNumber(preferred?: string | null): string {
    const [fetched, setFetched] = useState(() => resolveWhatsappNumber(null));

    useEffect(() => {
        if (preferred) return;
        let alive = true;
        fetchWhatsappNumber().then((value) => {
            if (alive) setFetched(value);
        });
        return () => {
            alive = false;
        };
    }, [preferred]);

    return resolveWhatsappNumber(preferred || fetched);
}

export function useWhatsappHref(message?: string, preferred?: string | null): string {
    const number = useWhatsappNumber(preferred);
    return resolveWhatsappHref(number, message);
}
