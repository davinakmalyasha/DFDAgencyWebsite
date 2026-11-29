'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import api from '@/lib/axios';

export interface SessionUser {
    id: number;
    username: string;
    email: string;
    role: string;
}

interface SessionValue {
    user: SessionUser | null;
    loading: boolean;
    refresh: () => Promise<SessionUser | null>;
}

const SessionContext = createContext<SessionValue>({
    user: null,
    loading: true,
    refresh: async () => null,
});

const STORAGE_KEY = 'dfd_session_user';

// Tab-scoped session cache exposed as an external store so the initial render
// after hydration can reuse it without calling setState from an effect.
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedUser: SessionUser | null = null;

function readStoredUser(): SessionUser | null {
    if (typeof window === 'undefined') return null;
    let raw: string | null;
    try {
        raw = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
        return null;
    }
    if (raw === cachedRaw) return cachedUser;
    cachedRaw = raw;
    try {
        cachedUser = raw ? (JSON.parse(raw) as SessionUser) : null;
    } catch {
        cachedUser = null;
    }
    return cachedUser;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function saveUser(user: SessionUser | null) {
    const raw = user ? JSON.stringify(user) : null;
    if (typeof window !== 'undefined') {
        try {
            if (raw) window.sessionStorage.setItem(STORAGE_KEY, raw);
            else window.sessionStorage.removeItem(STORAGE_KEY);
        } catch {
            /* private mode / storage disabled */
        }
    }
    cachedRaw = raw;
    cachedUser = user;
    listeners.forEach((listener) => listener());
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
    // Server render and hydration use null so markup matches; the tab cache is
    // picked up immediately afterwards and /auth/me revalidates it.
    const user = useSyncExternalStore(subscribe, readStoredUser, () => null);
    const [loading, setLoading] = useState(true);
    const mounted = useRef(true);

    const refresh = useCallback(async () => {
        let next: SessionUser | null = null;
        try {
            const res = await api.get('/auth/me');
            next = (res.data?.data?.user as SessionUser) || null;
        } catch {
            next = null;
        } finally {
            saveUser(next);
            if (mounted.current) setLoading(false);
        }
        return next;
    }, []);

    useEffect(() => {
        mounted.current = true;
        void refresh();
        return () => {
            mounted.current = false;
        };
    }, [refresh]);

    const value = useMemo(() => ({ user, loading, refresh }), [user, loading, refresh]);
    return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
    return useContext(SessionContext);
}
