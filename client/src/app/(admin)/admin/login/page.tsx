'use client';

import { Suspense, useState } from 'react';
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

type LoginFormValues = z.infer<typeof loginSchema>;
type OtpFormValues = z.infer<typeof otpSchema>;

function AdminFallback() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
    );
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

    function finish(role: string) {
        window.location.assign(
            resolveAuthenticatedDestination(role, next, '/client/dashboard')
        );
    }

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
        <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
            <Card className="w-full max-w-sm border-2 border-foreground rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <CardHeader className="space-y-1 pb-6 border-b-2 border-foreground mb-4 bg-muted/30">
                    <CardTitle className="text-2xl font-black uppercase tracking-tight">DFD Agency</CardTitle>
                    <CardDescription className="text-foreground/70 font-medium">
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
                                <h2 id="admin-otp-title" className="text-sm text-muted-foreground">
                                    Enter the 6-digit code sent to <span className="font-bold">{otp.email}</span>
                                </h2>
                                <FormField
                                    control={otpForm.control}
                                    name="code"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="font-bold">Verification code</FormLabel>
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
                                                    className="border-foreground focus-visible:ring-foreground rounded-none text-center text-2xl tracking-[0.5em]"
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
                                    className="w-full rounded-none font-bold tracking-widest uppercase transition-all hover:bg-white hover:text-black border-2 border-transparent hover:border-black active:translate-y-1 active:shadow-none shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)]"
                                    disabled={isLoading}
                                >
                                    {isLoading ? 'Verifying...' : 'Verify'}
                                </Button>
                                <Button type="button" variant="ghost" className="w-full rounded-none text-xs" onClick={() => { setOtp(null); otpForm.reset(); }}>Back to sign in</Button>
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
                                            <FormLabel className="font-bold">Email or Username</FormLabel>
                                            <FormControl>
                                                <Input
                                                    placeholder="admin@dfdagency.com"
                                                    className="border-foreground focus-visible:ring-foreground rounded-none"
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
                                            <FormLabel className="font-bold">Password</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="password"
                                                    placeholder="••••••••"
                                                    className="border-foreground focus-visible:ring-foreground rounded-none"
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
                                    className="w-full rounded-none font-bold tracking-widest uppercase transition-all hover:bg-white hover:text-black border-2 border-transparent hover:border-black active:translate-y-1 active:shadow-none shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)]"
                                    disabled={isLoading}
                                >
                                    {isLoading ? 'Authenticating...' : 'Engage'}
                                </Button>
                                <p className="text-[10px] text-center text-muted-foreground">
                                    Staff only. Password + email code. Sessions last up to 7 days.
                                </p>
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
