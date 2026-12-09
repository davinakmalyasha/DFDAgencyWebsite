'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as z from 'zod';
import { promoSchema, PromoInput } from '@/lib/validations';
import { getResponseMessage } from '@/lib/utils';
import { formatLocalDateTimeInput, packageIdForPromo, promoDateTimeInputToISO, type PackageOption } from '@/lib/presentation';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import api from '@/lib/axios';

interface PromoFormProps {
    initialData?: (PromoInput & { id: number });
    onSuccess: () => void;
}

export function PromoForm({ initialData, onSuccess }: PromoFormProps) {
    const [loading, setLoading] = useState(false);
    const [packages, setPackages] = useState<PackageOption[]>([]);

    useEffect(() => {
        // Resolve against every package, not only those with an active
        // discount: an existing promo may point at a package whose discount
        // was removed, and the edit form must still show its name.
        api.get('/packages?limit=100&includeInactive=true').then((res) => {
            if (res.data.success) {
                setPackages(res.data.data || []);
            }
        }).catch(() => {
            // The promo itself can still be saved; the picker just stays empty.
        });
    }, []);

    const form = useForm<z.input<typeof promoSchema>, unknown, PromoInput>({
        resolver: zodResolver(promoSchema),
        defaultValues: {
            text: initialData?.text || '',
            linkUrl: initialData?.linkUrl || '',
            packageId: initialData?.packageId ?? null,
            isActive: initialData?.isActive ?? true,
            startDate: formatLocalDateTimeInput(initialData?.startDate),
            endDate: formatLocalDateTimeInput(initialData?.endDate),
        }
    });

    const onSubmit = async (values: PromoInput) => {
        try {
            setLoading(true);
            const payload = {
                ...values,
                startDate: promoDateTimeInputToISO(values.startDate),
                endDate: promoDateTimeInputToISO(values.endDate),
                packageId: packageIdForPromo(values.packageId),
            };

            if (initialData?.id) {
                await api.put(`/promos/${initialData.id}`, payload);
                toast.success('Promo Banner updated.');
            } else {
                await api.post('/promos', payload);
                toast.success('Promo Banner created.');
            }
            onSuccess();
        } catch (error) {
            toast.error('Failed to save Promo', { description: getResponseMessage(error) || (error as Error).message });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

                <FormField control={form.control}
                    name="text"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Banner Text</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. FLASH SALE: Get Landing Page Pro now!" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="packageId"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-medium text-sm text-zinc-700">Link to Package (Optional)</FormLabel>
                            <Select onValueChange={(val) => field.onChange(packageIdForPromo(val))} value={field.value != null ? String(field.value) : 'none'}>
                                <FormControl>
                                    <SelectTrigger className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none">
                                        <SelectValue placeholder="Select a package..." />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent className="rounded-lg border border-zinc-200">
                                    <SelectItem value="none">-- None --</SelectItem>
                                    {packages.map(pkg => (
                                        <SelectItem key={pkg.id} value={pkg.id.toString()}>{pkg.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="linkUrl"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Link URL (Optional Fallback)</FormLabel>
                            <FormControl>
                                <Input placeholder="https://example.com/promo" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control}
                        name="startDate"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Start Date (Optional)</FormLabel>
                                <FormControl>
                                    <Input type="datetime-local" className="border border-zinc-200 rounded-lg focus-visible:ring-0 focus-visible:border-black" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField control={form.control}
                        name="endDate"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">End Date (Optional)</FormLabel>
                                <FormControl>
                                    <Input type="datetime-local" className="border border-zinc-200 rounded-lg focus-visible:ring-0 focus-visible:border-black" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <FormField control={form.control}
                    name="isActive"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-xl border border-zinc-200 p-4 bg-zinc-50">
                            <div className="space-y-0.5">
                                <FormLabel className="text-sm font-medium text-zinc-700">
                                    Active Status
                                </FormLabel>
                            </div>
                            <FormControl>
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                />
                            </FormControl>
                        </FormItem>
                    )}
                />

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    {loading ? 'Saving...' : 'Save Promo'}
                </Button>
            </form>
        </Form>
    );
}
