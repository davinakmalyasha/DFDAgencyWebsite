'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import api from '@/lib/axios';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

const settingsSchema = z.object({
    emailContact: z.string().email(),
    whatsappNumber: z.string().min(8),
    officeAddress: z.string().min(5),
    instagramLink: z.string().url().optional().or(z.literal('')),
    linkedinLink: z.string().url().optional().or(z.literal('')),
    isMaintenanceMode: z.boolean().default(false),
    metaPixelId: z.string().optional().or(z.literal('')),
    googleAnalyticsId: z.string().optional().or(z.literal('')),
});

type SettingsInput = z.infer<typeof settingsSchema>;

export default function SettingsPage() {
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const form = useForm<z.input<typeof settingsSchema>, unknown, SettingsInput>({
        resolver: zodResolver(settingsSchema),
        defaultValues: {
            emailContact: '',
            whatsappNumber: '',
            officeAddress: '',
            instagramLink: '',
            linkedinLink: '',
            isMaintenanceMode: false,
            metaPixelId: '',
            googleAnalyticsId: '',
        },
    });

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const res = await api.get('/settings');
                if (res.data.success && res.data.data) {
                    const settings = res.data.data;
                    form.reset({
                        emailContact: settings.emailContact || '',
                        whatsappNumber: settings.whatsappNumber || '',
                        officeAddress: settings.officeAddress || '',
                        instagramLink: settings.instagramLink || '',
                        linkedinLink: settings.linkedinLink || '',
                        isMaintenanceMode: settings.isMaintenanceMode || false,
                        metaPixelId: settings.metaPixelId || '',
                        googleAnalyticsId: settings.googleAnalyticsId || '',
                    });
                }
            } catch {
                toast.error('Failed to load settings');
            } finally {
                setIsLoading(false);
            }
        };
        fetchSettings();
    }, [form]);

    async function onSubmit(data: SettingsInput) {
        setIsSaving(true);
        try {
            const res = await api.put('/settings', data);
            if (res.data.success) {
                toast.success('Settings configuration updated and synchronized');
            }
        } catch (error) {
            toast.error('Update failed', { description: (error as Error).message });
        } finally {
            setIsSaving(false);
        }
    }

    if (isLoading) return <div className="p-8 text-sm text-zinc-500">CONFIGURING MODULE...</div>;

    return (
        <div className="max-w-3xl space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Global Parameters</h1>
                <p className="text-sm text-zinc-500">Control primary agency contact details and global website states.</p>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-8">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

                        <div className="grid grid-cols-2 gap-6">
                            <FormField control={form.control}
                                name="emailContact"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">Primary Email</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField control={form.control}
                                name="whatsappNumber"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">WhatsApp Number</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField control={form.control}
                            name="officeAddress"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-sm font-medium text-zinc-700">Office Address</FormLabel>
                                    <FormControl>
                                        <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-6">
                            <FormField control={form.control}
                                name="instagramLink"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">Instagram Link</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField control={form.control}
                                name="linkedinLink"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">LinkedIn Link</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <FormField control={form.control}
                                name="metaPixelId"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">Meta Pixel ID</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField control={form.control}
                                name="googleAnalyticsId"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-sm font-medium text-zinc-700">Google Analytics ID</FormLabel>
                                        <FormControl>
                                            <Input className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField control={form.control}
                            name="isMaintenanceMode"
                            render={({ field }) => (
                                <FormItem className="flex flex-row items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                                    <div className="space-y-0.5">
                                        <FormLabel className="text-sm font-medium text-zinc-700">
                                            Maintenance Mode
                                        </FormLabel>
                                        <div className="text-xs text-zinc-500 font-medium">
                                            Disable public access to the client-facing website interface.
                                        </div>
                                    </div>
                                    <FormControl>
                                        <Switch
                                            checked={field.value}
                                            onCheckedChange={field.onChange}
                                            className="data-[state=checked]:bg-red-600 border border-zinc-200"
                                        />
                                    </FormControl>
                                </FormItem>
                            )}
                        />

                        <div className="pt-4 flex justify-end">
                            <Button
                                type="submit"
                                disabled={isSaving}
                                className="px-8 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                            >
                                {isSaving ? 'UPDATING...' : 'APPLY CONFIGURATION'}
                            </Button>
                        </div>
                    </form>
                </Form>
            </div>
        </div>
    );
}
