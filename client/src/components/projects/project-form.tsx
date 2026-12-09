'use client';

import { useState } from 'react';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type * as z from 'zod';
import { ProjectInput, ProjectSchema } from '@/lib/validations';
import api from '@/lib/axios';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from 'sonner';
import { ImageUploader } from './image-uploader';

export function ProjectForm({
    initialData,
    onSuccess
}: {
    initialData?: ProjectInput & { id?: number };
    onSuccess: () => void;
}) {
    const [isLoading, setIsLoading] = useState(false);

    const form = useForm<z.input<typeof ProjectSchema>, unknown, ProjectInput>({
        resolver: zodResolver(ProjectSchema),
        mode: 'onTouched',
        defaultValues: initialData || {
            title: '',
            slug: '',
            clientName: '',
            category: 'SERVICES',
            thumbnailUrl: '',
            description: '',
            techStack: [''],
            duration: '',
            maintenanceStatus: 'CLIENT_MANAGED',
            isFeatured: false,
        },
    });

    const techStack = useWatch({ control: form.control, name: 'techStack' });

    async function onSubmit(data: ProjectInput) {
        setIsLoading(true);
        const toISODate = (v: unknown) => {
            if (typeof v !== 'string' || !v) return null;
            if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00Z`).toISOString();
            const d = new Date(v);
            return Number.isNaN(d.getTime()) ? null : d.toISOString();
        };
        const payload = {
            ...data,
            techStack: data.techStack.filter(t => t.trim() !== ''),
            thumbnailUrl: data.thumbnailUrl || null,
            completionDate: toISODate((data as { completionDate?: unknown }).completionDate),
        };

        try {
            if (initialData?.id) {
                await api.put(`/projects/${initialData.id}`, payload);
                toast.success('Project Details Updated');
            } else {
                await api.post('/projects', payload);
                toast.success('New Project Added to Portfolio');
            }
            onSuccess();
        } catch (error) {
            toast.error(initialData?.id ? 'Update Failed' : 'Creation Failed', {
                description: (error as { response?: { data?: { message?: string } } }).response?.data?.message || (error as Error).message
            });
        } finally {
            setIsLoading(false);
        }
    }

    const onInvalid = (errors: FieldErrors<z.input<typeof ProjectSchema>>) => {
        console.error('Form Validation Errors:', errors);
        const firstError = Object.values(errors)[0];
        if (firstError) {
            toast.error('Validation Error', { 
                description: firstError.message || 'Please check all required fields.' 
            });
        }
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">

                <FormField control={form.control}
                    name="thumbnailUrl"
                    render={({ field }) => (
                        <FormItem>
                            <label className="text-sm font-medium text-zinc-700">Cover Image (Cloudinary)</label>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control}
                        name="title"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Project Title</FormLabel>
                                <FormControl>
                                    <Input placeholder="E.g. FinTech App" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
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
                                    <Input placeholder="e.g. fintech-app" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control}
                        name="category"
                        render={({ field }) => (
                            <FormItem>
                                <label className="text-sm font-medium text-zinc-700">Category</label>
                                <FormControl>
                                    <select
                                        {...field}
                                        className="w-full h-10 px-3 py-2 rounded-lg border border-zinc-200 bg-background focus-visible:outline-none text-sm"
                                    >
                                        <option value="PLATFORM">Platform</option>
                                        <option value="E_COMMERCE">E-Commerce</option>
                                        <option value="LANDING">Landing Page</option>
                                        <option value="SAAS">SaaS</option>
                                        <option value="CUSTOM">Custom Solution</option>
                                        <option value="SERVICES">Services (Legacy)</option>
                                        <option value="FNB">F&amp;B</option>
                                        <option value="RETAIL">Retail</option>
                                        <option value="CORPORATE">Corporate</option>
                                    </select>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField control={form.control}
                        name="clientName"
                        render={({ field }) => (
                            <FormItem>
                                <label className="text-sm font-medium text-zinc-700">Client Name</label>
                                <FormControl>
                                    <Input placeholder="Client Name" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <FormField control={form.control}
                    name="description"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel className="text-sm font-medium text-zinc-700">Short Headline / Description</FormLabel>
                            <FormControl>
                                <Textarea placeholder="The main hook or subheadline..." className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none resize-none" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control}
                        name="duration"
                        render={({ field }) => (
                            <FormItem>
                                <label className="text-sm font-medium text-zinc-700">Project Duration</label>
                                <FormControl>
                                    <Input placeholder="e.g. 3 Days" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField control={form.control}
                        name="completionDate"
                        render={({ field }) => (
                            <FormItem>
                                <label className="text-sm font-medium text-zinc-700">Completion Date</label>
                                <FormControl>
                                    <Input type="date" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control}
                        name="isFeatured"
                        render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between border border-zinc-200 p-3">
                                <div className="space-y-0.5">
                                    <label className="text-sm font-medium text-zinc-700">Featured Project</label>
                                    <p className="text-[10px] text-zinc-500 uppercase">Show on home page</p>
                                </div>
                                <FormControl>
                                    <input
                                        type="checkbox"
                                        checked={field.value}
                                        onChange={field.onChange}
                                        className="h-4 w-4 rounded border-zinc-300"
                                    />
                                </FormControl>
                            </FormItem>
                        )}
                    />
                </div>

                <div className="space-y-4 border border-zinc-100 p-4 bg-zinc-50/50">
                    <label className="font-medium text-[10px] text-zinc-400">Social Proof / Testimonial</label>
                    
                    <FormField control={form.control}
                        name="testimonialQuote"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Testimonial Quote</FormLabel>
                                <FormControl>
                                    <Textarea placeholder="What did the client say about this project?" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none resize-none min-h-[100px]" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField control={form.control}
                        name="testimonialAuthor"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-sm font-medium text-zinc-700">Testimonial Author Name</FormLabel>
                                <FormControl>
                                    <Input placeholder="e.g. CEO of Nexus" className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none" {...field} value={field.value || ''} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-700">Tech Stack</label>
                    <p className="text-[10px] text-zinc-500 uppercase">Technologies used (e.g. Next.js, Go, PostgreSQL)</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {techStack.map((_, index) => (
                            <FormField
                                key={index}
                                control={form.control}
                                name={`techStack.${index}`}
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <Input placeholder={`Tech ${index + 1}`} className="rounded-lg border-zinc-200 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10 outline-none text-xs" {...field} />
                                        </FormControl>
                                    </FormItem>
                                )}
                            />
                        ))}
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            const current = form.getValues('techStack');
                            form.setValue('techStack', [...current, '']);
                        }}
                        className="w-full mt-2 rounded-lg border border-dashed border-zinc-200 hover:border-zinc-200 transition-colors duration-150 font-medium text-xs h-10"
                    >
                        + Add Technology
                    </Button>
                </div>

                {/* External link field removed — not in ProjectSchema */}

                <Button
                    type="submit"
                    className="w-full py-3 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                    disabled={isLoading}
                >
                    {isLoading ? 'SYNCING DATA...' : (initialData?.id ? 'UPDATE PROJECT' : 'PUBLISH PROJECT')}
                </Button>
            </form>
        </Form>
    );
}
