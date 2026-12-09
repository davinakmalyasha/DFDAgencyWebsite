'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as z from 'zod';
import { ArticleInput, ArticleSchema } from '@/lib/validations';
import api from '@/lib/axios';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/projects/image-uploader';

export function ArticleForm({
    initialData,
    onSuccess
}: {
    initialData?: ArticleInput & { id?: number };
    onSuccess: () => void;
}) {
    const [isLoading, setIsLoading] = useState(false);

    const form = useForm<z.input<typeof ArticleSchema>, unknown, ArticleInput>({
        resolver: zodResolver(ArticleSchema),
        mode: 'onTouched',
        defaultValues: initialData || {
            title: '',
            slug: '',
            content: '',
            seoDescription: '',
            thumbnailUrl: '',
            isPublished: false,
        },
    });

    async function onSubmit(data: ArticleInput) {
        setIsLoading(true);
        const payload = {
            ...data,
            thumbnailUrl: data.thumbnailUrl || null,
            seoDescription: data.seoDescription || null,
        };

        try {
            if (initialData?.id) {
                await api.put(`/articles/${initialData.id}`, payload);
                toast.success('Article Updated');
            } else {
                await api.post('/articles', payload);
                toast.success('Article Published');
            }
            onSuccess();
        } catch (error) {
            toast.error(initialData?.id ? 'Update Failed' : 'Creation Failed', {
                description: (error as {response?: {data?: {message?: string}}}).response?.data?.message || 'Check your inputs'
            });
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

                <FormField control={form.control}
                    name="thumbnailUrl"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Article Cover (Optional)</FormLabel>
                            <FormControl>
                                <ImageUploader
                                    value={field.value || ''}
                                    onChange={field.onChange}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="title"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Article Title</FormLabel>
                            <FormControl>
                                <Input placeholder="Attention-grabbing headline..." className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="slug"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">URL Slug</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. how-to-build-app" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="seoDescription"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">SEO Meta Description</FormLabel>
                            <FormControl>
                                <Textarea placeholder="Short excerpt for search engines..." className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none resize-none" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="content"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Article Body (Markdown)</FormLabel>
                            <FormControl>
                                <Textarea rows={12} placeholder="# Heading\nWrite your content here..." className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none font-mono text-sm leading-relaxed" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="isPublished"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                            <div className="space-y-0.5">
                                <FormLabel className="text-sm font-medium text-zinc-700">
                                    Publish Immediately
                                </FormLabel>
                                <div className="text-xs text-zinc-500 font-medium">
                                    Turn off to save as a draft instead.
                                </div>
                            </div>
                            <FormControl>
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    className="data-[state=checked]:bg-zinc-900 border border-zinc-200"
                                />
                            </FormControl>
                        </FormItem>
                    )}
                />

                <Button
                    type="submit"
                    className="w-full py-3 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                    disabled={isLoading}
                >
                    {isLoading ? 'SAVING...' : (initialData?.id ? 'UPDATE ARTICLE' : 'SAVE ARTICLE')}
                </Button>
            </form>
        </Form>
    );
}
