'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as z from 'zod';
import { ArticleInput, ArticleSchema } from '@/lib/validations';
import api from '@/lib/axios';
import { getResponseMessage } from '@/lib/utils';
import { isServiceUnavailable } from '@/lib/presentation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { ImageUploader } from '@/components/projects/image-uploader';
import { Sparkles, Loader2 } from 'lucide-react';

export function ArticleForm({
    initialData,
    onSuccess
}: {
    initialData?: ArticleInput & { id?: number };
    onSuccess: () => void;
}) {
    const [isLoading, setIsLoading] = useState(false);
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [aiUnavailable, setAiUnavailable] = useState(false);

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

    const handleAiGenerate = async () => {
        const title = form.getValues('title');
        if (!title || title.length < 3) {
            toast.error('Masukan judul artikel minimal 3 karakter untuk konteks AI.');
            return;
        }

        try {
            setIsAiLoading(true);
            const res = await api.post('/ai/generate-copy', {
                type: 'Blog Article',
                context: title
            });

            if (res.data.success) {
                const { title: aiTitle, description, content } = res.data.data;
                if (aiTitle) form.setValue('title', aiTitle);
                if (description) form.setValue('seoDescription', description);
                if (content) form.setValue('content', content);
                toast.success('Magic Content generated! ✨');
            }
        } catch (error: unknown) {
            if (isServiceUnavailable(error)) {
                setAiUnavailable(true);
                toast.error('AI content is not configured', { description: 'The backend has no AI provider key. Write the article manually or configure the service.' });
                return;
            }
            toast.error('AI Generation failed', { description: getResponseMessage(error) || 'Check your Gemini API Key' });
        } finally {
            setIsAiLoading(false);
        }
    };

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
                            <FormLabel className="font-bold uppercase tracking-wider text-xs">Article Cover (Optional)</FormLabel>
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
                            <div className="flex items-center justify-between gap-2">
                                <FormLabel className="font-bold uppercase tracking-wider text-xs">Article Title</FormLabel>
                                {aiUnavailable ? (
                                    <span className="text-[10px] font-bold uppercase text-muted-foreground" title="The backend has no AI provider key configured.">
                                        AI content unavailable
                                    </span>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleAiGenerate}
                                        disabled={isAiLoading}
                                        className="h-6 px-2 text-[10px] font-black uppercase text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-none border border-blue-600/20"
                                    >
                                        {isAiLoading ? (
                                            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                        ) : (
                                            <Sparkles className="mr-1 h-3 w-3" />
                                        )}
                                        Magic Content
                                    </Button>
                                )}
                            </div>
                            <FormControl>
                                <Input placeholder="Attention-grabbing headline..." className="rounded-none border-foreground focus-visible:ring-foreground" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="slug"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold uppercase tracking-wider text-xs">URL Slug</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. how-to-build-app" className="rounded-none border-foreground focus-visible:ring-foreground" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="seoDescription"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold uppercase tracking-wider text-xs">SEO Meta Description</FormLabel>
                            <FormControl>
                                <Textarea placeholder="Short excerpt for search engines..." className="rounded-none border-foreground focus-visible:ring-foreground resize-none" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="content"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="font-bold uppercase tracking-wider text-xs">Article Body (Markdown)</FormLabel>
                            <FormControl>
                                <Textarea rows={12} placeholder="# Heading\nWrite your content here..." className="rounded-none border-foreground focus-visible:ring-foreground font-mono text-sm leading-relaxed" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField control={form.control}
                    name="isPublished"
                    render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-none border-2 border-foreground bg-muted/20 p-4">
                            <div className="space-y-0.5">
                                <FormLabel className="text-sm font-bold uppercase tracking-wider">
                                    Publish Immediately
                                </FormLabel>
                                <div className="text-xs text-muted-foreground font-medium">
                                    Turn off to save as a draft instead.
                                </div>
                            </div>
                            <FormControl>
                                <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    className="data-[state=checked]:bg-foreground border-2 border-foreground"
                                />
                            </FormControl>
                        </FormItem>
                    )}
                />

                <Button
                    type="submit"
                    className="w-full py-6 rounded-none font-black tracking-widest uppercase transition-all hover:bg-white hover:text-black border-2 border-transparent hover:border-black active:translate-y-1 active:shadow-none shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] bg-black"
                    disabled={isLoading}
                >
                    {isLoading ? 'SAVING...' : (initialData?.id ? 'UPDATE ARTICLE' : 'SAVE ARTICLE')}
                </Button>
            </form>
        </Form>
    );
}
