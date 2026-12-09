'use client';

import { useEffect, useRef } from 'react';

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
export const turnstileEnabled = TURNSTILE_SITE_KEY.length > 0;

interface TurnstileRenderOptions {
    sitekey: string;
    callback: (token: string) => void;
    'expired-callback'?: () => void;
    'error-callback'?: () => void;
}

interface TurnstileApi {
    render(el: HTMLElement, options: TurnstileRenderOptions): string;
    remove(id: string): void;
}

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

/**
 * Cloudflare Turnstile widget. Renders nothing until
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is set, so the form works dark. Tokens are
 * single-use — remount (via `key`) after a successful submit. The backend
 * verifies tokens server-side; this widget is UX only.
 */
export function TurnstileWidget({ onToken }: { onToken: (token: string) => void }) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const callbackRef = useRef(onToken);
    useEffect(() => {
        callbackRef.current = onToken;
    });

    useEffect(() => {
        if (!turnstileEnabled) return;
        let cancelled = false;
        let widgetId: string | null = null;

        const render = () => {
            const host = hostRef.current;
            if (cancelled || !host || !window.turnstile || widgetId) return;
            widgetId = window.turnstile.render(host, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (token) => callbackRef.current(token),
                'expired-callback': () => callbackRef.current(''),
                'error-callback': () => callbackRef.current(''),
            });
        };

        if (window.turnstile) {
            render();
        } else {
            let script = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
            if (!script) {
                script = document.createElement('script');
                script.dataset.turnstile = '';
                script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
                script.async = true;
                script.defer = true;
                document.head.appendChild(script);
            }
            script.addEventListener('load', render, { once: true });
        }

        return () => {
            cancelled = true;
            if (widgetId && window.turnstile) {
                try {
                    window.turnstile.remove(widgetId);
                } catch {
                    // Widget already gone (navigation raced) — nothing to clean.
                }
            }
        };
    }, []);

    if (!turnstileEnabled) return null;
    return <div ref={hostRef} className="min-h-[65px]" aria-label="Verification" />;
}
