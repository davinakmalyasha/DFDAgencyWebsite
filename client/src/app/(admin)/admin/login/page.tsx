'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { loginSchema, otpSchema } from '@/lib/validations';
import api from '@/lib/axios';
import {
    buildLoginVerifyPayload,
    readLoginOtpChallenge,
    type LoginOtpChallenge,
} from '@/lib/auth-contract';
import { resolveAuthenticatedDestination } from '@/lib/access';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

interface GoogleCredentialResponse {
    credential?: string;
}

type LoginFormValues = z.infer<typeof loginSchema>;
type OtpFormValues = z.infer<typeof otpSchema>;

/**
 * Backend error codes are safe to show decisions on (the message itself
 * stays server-authored for 4xx). 500 stays generic on purpose — internals
 * never leave the server logs — but the copy says whose fault it is and
 * what to do next instead of "Internal Server Error".
 */
function googleErrorMessage(status: number | undefined, code: unknown, fallback: string | undefined): string {
    if (code === 'SIGNUP_DISABLED') {
        return 'This Google account has no staff or client record yet. Ask an admin to create one, or continue with password.';
    }
    if (code === 'GOOGLE_DISABLED') {
        return 'Google login is not switched on for this site yet. Continue with password.';
    }
    if (code === 'GOOGLE_UNVERIFIED') {
        return 'Google reports this email address is not verified. Verify it with Google and try again.';
    }
    if (status === 429) {
        return 'Too many attempts. Wait a minute and try again.';
    }
    if (status === 400 || status === 403) {
        return fallback || 'Google refused this sign-in. Check you picked your staff email, or continue with password.';
    }
    return 'Our server hit an error — not your account or password. Try again in a minute, or continue with password.';
}

function AdminFallback() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-50">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
        </div>
    );
}

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize: (options: {
                        client_id: string;
                        callback: (response: GoogleCredentialResponse) => void;
                        ux_mode?: string;
                    }) => void;
                    renderButton: (
                        element: HTMLElement,
                        options: { theme?: string; size?: string; width?: number; text?: string }
                    ) => void;
                };
            };
        };
    }
}

function AdminLoginContent() {
    const searchParams = useSearchParams();
    const next = searchParams.get('next');
    const [isLoading, setIsLoading] = useState(false);
    const [otp, setOtp] = useState<LoginOtpChallenge | null>(null);

    const form = useForm<LoginFormValues>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            identity: '',
            password: '',
        },
    });

    const otpForm = useForm<OtpFormValues>({
        resolver: zodResolver(otpSchema),
        defaultValues: { code: '' },
    });

    const finish = useCallback((role: string) => {
        window.location.assign(
            resolveAuthenticatedDestination(role, next, '/client/dashboard')
        );
    }, [next]);

    const onGoogle = useCallback(async (resp: GoogleCredentialResponse) => {
        if (!resp?.credential) return;
        setIsLoading(true);
        try {
            const response = await api.post('/auth/google', { idToken: resp.credential });
            if (response.data.success) {
                if (response.data.data?.otpRequired || response.data.data?.otpToken) {
                    const challenge = readLoginOtpChallenge(response.data.data);
                    if (!challenge) {
                        toast.error('Verification Failed', {
                            description: 'The server did not return a valid verification challenge.',
                        });
                        return;
                    }
                    otpForm.reset();
                    setOtp(challenge);
                    toast.success('Verification code sent to your email');
                } else {
                    finish(response.data.data.user.role);
                }
            }
        } catch (error) {
            const status = (error as { response?: { status?: number } }).response?.status;
            const data = (error as { response?: { data?: { message?: string; error?: unknown } } }).response?.data;
            toast.error('Google sign-in failed', {
                description: googleErrorMessage(status, data?.error, data?.message),
            });
        } finally {
            setIsLoading(false);
        }
    }, [finish, otpForm]);

    const googleBtn = useRef<HTMLDivElement | null>(null);
    const googleHandler = useRef(onGoogle);
    useEffect(() => {
        googleHandler.current = onGoogle;
    }, [onGoogle]);

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID || !googleBtn.current) return;
        const render = () => {
            if (!window.google || !googleBtn.current) return;
            try {
                window.google.accounts.id.initialize({
                    client_id: GOOGLE_CLIENT_ID,
                    callback: (resp: GoogleCredentialResponse) => googleHandler.current(resp),
                    ux_mode: 'popup',
                });
                window.google.accounts.id.renderButton(googleBtn.current, {
                    theme: 'outline',
                    size: 'large',
                    width: Math.min(320, Math.max(240, window.innerWidth - 88)),
                    text: 'continue_with',
                });
            } catch {
                /* GIS unavailable — password login still works */
            }
        };
        if (window.google) {
            render();
            return;
        }
        const existing = document.querySelector('script[data-gsi]') as HTMLScriptElement | null;
        if (existing) {
            existing.addEventListener('load', render, { once: true });
            return () => existing.removeEventListener('load', render);
        }
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.dataset.gsi = 'true';
        script.addEventListener('load', render, { once: true });
        document.head.appendChild(script);
    }, []);

    async function onSubmit(data: LoginFormValues) {
        setIsLoading(true);
        try {
            const response = await api.post('/auth/login', data);

            if (response.data.success) {
                if (response.data.data?.otpRequired || response.data.data?.otpToken) {
                    const challenge = readLoginOtpChallenge(response.data.data);
                    if (!challenge) {
                        toast.error('Verification Failed', {
                            description: 'The server did not return a valid verification challenge.',
                        });
                        return;
                    }
                    otpForm.reset();
                    setOtp(challenge);
                    toast.success('Verification code sent to your email');
                } else {
                    finish(response.data.data.user.role);
                }
            }
        } catch (error) {
            toast.error('Authentication Failed', {
                description: (error as { response?: { data?: { message?: string } } }).response?.data?.message || 'Invalid credentials',
            });
        } finally {
            setIsLoading(false);
        }
    }

    async function onVerify(data: OtpFormValues) {
        if (!otp) return;
        const payload = buildLoginVerifyPayload(otp, data.code);
        if (!payload) return;

        setIsLoading(true);
        otpForm.clearErrors('code');
        try {
            const response = await api.post('/auth/login/verify', payload);
            if (response.data.success) {
                finish(response.data.data.user.role);
            }
        } catch (error) {
            const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message
                || 'Invalid or expired code';
            otpForm.setError('code', { type: 'server', message });
            otpForm.setFocus('code');
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-zinc-50 p-4 [background-image:radial-gradient(ellipse_at_top,rgba(16,24,40,0.08),transparent_60%)]">
            <Card className="w-full max-w-sm bg-white border border-zinc-200 rounded-2xl shadow-xl">
                <CardHeader className="space-y-1 pb-4 mb-2">
                    <CardTitle className="text-2xl font-semibold tracking-tight text-zinc-900">DFD Agency</CardTitle>
                    <CardDescription className="text-sm text-zinc-500">
                        Admin Command Center
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {otp ? (
                        <Form {...otpForm}>
                            <form
                                onSubmit={otpForm.handleSubmit(onVerify)}
                                className="space-y-4"
                                aria-labelledby="admin-otp-title"
                                noValidate
                            >
                                <h2 id="admin-otp-title" className="text-sm text-zinc-500">
                                    Enter the 6-digit code sent to <span className="text-sm font-medium text-zinc-700">{otp.email}</span>
                                </h2>
                                <FormField
                                    control={otpForm.control}
                                    name="code"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-sm font-medium text-zinc-700">Verification code</FormLabel>
                                            <FormDescription>Enter the 6-digit code from your email.</FormDescription>
                                            <FormControl>
                                                <Input
                                                    type="text"
                                                    placeholder="123456"
                                                    inputMode="numeric"
                                                    autoComplete="one-time-code"
                                                    autoCorrect="off"
                                                    autoCapitalize="none"
                                                    spellCheck={false}
                                                    enterKeyHint="done"
                                                    required
                                                    pattern="[0-9]{6}"
                                                    maxLength={6}
                                                    className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none text-center text-2xl tracking-[0.5em]"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <p aria-live="polite" aria-atomic="true" className="sr-only">
                                    {otpForm.formState.errors.code?.message || ''}
                                </p>
                                <Button
                                    type="submit"
                                    className="w-full rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                                    disabled={isLoading}
                                >
                                    {isLoading ? 'Verifying...' : 'Verify'}
                                </Button>
                                <Button type="button" variant="ghost" className="w-full rounded-lg text-sm hover:bg-zinc-50 transition-colors duration-150" onClick={() => { setOtp(null); otpForm.reset(); }}>Back to sign in</Button>
                            </form>
                        </Form>
                    ) : (
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                <FormField
                                    control={form.control}
                                    name="identity"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-sm font-medium text-zinc-700">Email or Username</FormLabel>
                                            <FormControl>
                                                <Input
                                                    placeholder="admin@dfdagency.com"
                                                    className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                                    autoComplete="username"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="password"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-sm font-medium text-zinc-700">Password</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="password"
                                                    placeholder="••••••••"
                                                    className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none"
                                                    autoComplete="current-password"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <Button
                                    type="submit"
                                    className="w-full rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                                    disabled={isLoading}
                                >
                                    {isLoading ? 'Authenticating...' : 'Engage'}
                                </Button>
                                <p className="text-xs text-center text-zinc-500">
                                    Staff only. Password + email code. Sessions last up to 90 days.
                                </p>
                                {GOOGLE_CLIENT_ID && (
                                    <>
                                        <div className="flex items-center gap-3" aria-hidden="true">
                                            <span className="h-px flex-1 bg-zinc-200" />
                                            <span className="text-xs text-zinc-400">or</span>
                                            <span className="h-px flex-1 bg-zinc-200" />
                                        </div>
                                        <div ref={googleBtn} className="flex justify-center" />
                                        <p className="text-xs text-center text-zinc-500">
                                            Google sign-in uses your staff email. SUPERADMIN still enters the email code.
                                        </p>
                                    </>
                                )}
                            </form>
                        </Form>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default function AdminLoginPage() {
    return (
        <Suspense fallback={<AdminFallback />}>
            <AdminLoginContent />
        </Suspense>
    );
}
