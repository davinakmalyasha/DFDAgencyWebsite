'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDictionary, useLocale } from '@/i18n/provider';
import { localePath } from '@/i18n/config';

const inputClass =
    'h-11 rounded-xl border-zinc-200 bg-white text-sm shadow-none focus-visible:ring-zinc-950/20';
const primaryButtonClass =
    'h-11 w-full rounded-full bg-zinc-950 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 disabled:opacity-60';

function ResetPasswordContent() {
    const searchParams = useSearchParams();
    const locale = useLocale();
    const dict = useDictionary();
    const t = dict.auth;
    const token = searchParams.get('token') || '';
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');

    const loginHref = localePath(locale, '/client/login');

    async function onSubmit(event: React.FormEvent) {
        event.preventDefault();
        setError('');
        if (!token) {
            setError(t.resetNoToken);
            return;
        }
        if (newPassword.length < 8) {
            setError(t.validation.passwordMin);
            return;
        }
        if (newPassword !== confirmPassword) {
            setError(t.validation.mismatch);
            return;
        }
        setLoading(true);
        try {
            await api.post('/auth/password/reset', { token, newPassword });
            setDone(true);
            toast.success(t.resetSuccess);
        } catch {
            setError(t.resetFailed);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-white px-5 py-14">
            <div className="w-full max-w-[420px]">
                <Link href={localePath(locale, '/')} className="mb-8 flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-zinc-950 text-[11px] font-black text-white">
                        DFD
                    </span>
                    <span className="text-sm font-bold tracking-tight">DFD Agency</span>
                </Link>

                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                    {t.clientPortal}
                </p>
                <h1 className="mt-2 text-3xl font-black tracking-tighter">{t.resetTitle}</h1>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500">{t.resetBody}</p>

                {done ? (
                    <div className="mt-7 space-y-4">
                        <p className="rounded-xl bg-zinc-50 px-3.5 py-3 text-sm leading-relaxed text-zinc-600" role="status">
                            {t.resetSuccess}
                        </p>
                        <Link href={loginHref} className="inline-flex h-11 w-full items-center justify-center rounded-full bg-zinc-950 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800">
                            {t.signIn}
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={onSubmit} className="mt-7 space-y-4" noValidate>
                        {!token && (
                            <p className="rounded-xl bg-zinc-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-500" role="status">
                                {t.resetNoToken}
                            </p>
                        )}
                        <div className="space-y-1.5">
                            <Label htmlFor="reset-new-password" className="text-xs font-semibold text-zinc-600">
                                {t.password}
                            </Label>
                            <Input
                                id="reset-new-password"
                                type="password"
                                placeholder={t.passwordMin}
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className={inputClass}
                                required
                                minLength={8}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="reset-confirm-password" className="text-xs font-semibold text-zinc-600">
                                {t.confirmPassword}
                            </Label>
                            <Input
                                id="reset-confirm-password"
                                type="password"
                                placeholder={t.confirmPlaceholder}
                                autoComplete="new-password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className={inputClass}
                                required
                                minLength={8}
                            />
                        </div>
                        {error && (
                            <p className="text-xs text-red-500" role="alert">
                                {error}
                            </p>
                        )}
                        <Button type="submit" disabled={loading || !token} className={primaryButtonClass}>
                            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                            {loading ? t.resetSubmitting : t.resetSubmit}
                        </Button>
                        <p className="text-center text-[11px] text-zinc-400">
                            <Link href={loginHref} className="font-semibold text-zinc-700 underline underline-offset-2">
                                {t.backToSignIn}
                            </Link>
                        </p>
                    </form>
                )}
            </div>
        </div>
    );
}

function ResetPasswordFallback() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-white">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
        </div>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<ResetPasswordFallback />}>
            <ResetPasswordContent />
        </Suspense>
    );
}
