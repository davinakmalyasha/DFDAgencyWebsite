'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PackageInput, PackageSchema } from '@/lib/validations';
import api from '@/lib/axios';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from 'sonner';

export function PackageForm({
    initialData,
    onSuccess
}: {
    initialData?: PackageInput & { id?: number };
    onSuccess: () => void;
}) {
    const [isLoading, setIsLoading] = useState(false);

    const form = useForm<PackageInput>({
        resolver: zodResolver(PackageSchema),
        defaultValues: initialData || {
            name: '',
            slug: '',
            price: 0,
            discountPrice: undefined,
            features: [''], // Start with one empty feature
            isActive: true,
        },
    });

    const features = useWatch({ control: form.control, name: 'features' });

    async function onSubmit(data: PackageInput) {
        setIsLoading(true);
        // Clean up empty features
        const pData = {
            ...data,
            features: data.features.filter(f => f.trim() !== '')
        };

        try {
            if (initialData?.id) {
                await api.patch(`/packages/${initialData.id}`, pData);
                toast.success('Package Updated Successfully');
            } else {
                await api.post('/packages', pData);
                toast.success('Package Created Successfully');
            }
            onSuccess();
        } catch (error) {
            toast.error(initialData?.id ? 'Update Failed' : 'Creation Failed', {
                description: (error as {response?: {data?: {message?: string}}}).response?.data?.message || (error as Error).message
            });
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Package Name</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. Starter Pack" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="slug"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">URL Slug</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. starter-pack" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                        control={form.control}
                        name="price"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Current Price (IDR)</FormLabel>
                                <FormControl>
                                    <Input type="number" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} onChange={e => field.onChange(Number(e.target.value))} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="discountPrice"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Discount Price (IDR)</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="Optional" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} onChange={e => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-700">Features List</label>
                    <p className="text-xs text-zinc-500">Enter one feature per box</p>

                    {features.map((_, index) => (
                        <FormField
                            key={index}
                            control={form.control}
                            name={`features.${index}`}
                            render={({ field }) => (
                                <FormItem>
                                    <FormControl>
                                        <Input placeholder={`Feature ${index + 1}`} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                    </FormControl>
                                </FormItem>
                            )}
                        />
                    ))}

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            const current = form.getValues('features');
                            form.setValue('features', [...current, '']);
                        }}
                        className="w-full rounded-lg border border-dashed border-zinc-200 hover:border-zinc-200 transition-colors duration-150 font-medium text-xs"
                    >
                        + Add Feature
                    </Button>
                </div>

                <div className="pt-4 border-t-2 border-zinc-100">
                    <FormField
                        control={form.control}
                        name="isActive"
                        render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-4 border border-zinc-200 bg-zinc-50">
                                <FormControl>
                                    <Checkbox
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                        className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none data-[state=checked]:bg-zinc-900"
                                    />
                                </FormControl>
                                <div className="space-y-1 leading-none">
                                    <FormLabel className="text-sm font-medium text-zinc-700 cursor-pointer">
                                        Is Active
                                    </FormLabel>
                                </div>
                            </FormItem>
                        )}
                    />
                </div>

                <Button
                    type="submit"
                    className="w-full rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                    disabled={isLoading}
                >
                    {isLoading ? 'Processing...' : (initialData?.id ? 'Update Package' : 'Create Package')}
                </Button>
            </form>
        </Form>
    );
}
