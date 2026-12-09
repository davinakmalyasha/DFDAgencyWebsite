'use client';

import { useEffect, useState } from 'react';

import api from '@/lib/axios';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Plus, Edit2, Trash2, Loader2, FileText } from 'lucide-react';
import { ArticleForm } from '@/components/articles/article-form';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import Image from 'next/image';

type Article = {
    id: number;
    title: string;
    slug: string;
    content: string;
    isPublished: boolean;
    authorId?: number | null;
    publishedAt?: string;
    thumbnailUrl?: string | null;
    createdAt: string;
};

export default function ArticlesPage() {
    const [articles, setArticles] = useState<Article[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [selectedArticle, setSelectedArticle] = useState<Article | undefined>(undefined);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const fetchArticles = async () => {
        try {
            setLoading(true);
            const res = await api.get('/articles?limit=50&includeUnpublished=true');
            if (res.data.success) {
                setArticles(res.data.data);
            }
        } catch {
            toast.error('Failed to load articles');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchArticles();
        })();
    }, []);

    const handleDelete = async (id: number) => {
        if (!window.confirm('Are you absolutely sure you want to delete this article?')) return;

        try {
            setDeletingId(id);
            const res = await api.delete(`/articles/${id}`);
            if (res.data.success) {
                toast.success('Article deleted safely.');
                fetchArticles();
            } else {
                toast.error('Delete failed', { description: res.data.message });
            }
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unknown error';
            toast.error('Delete failed', { description: message });
        } finally {
            setDeletingId(null);
        }
    };

    const handleFormSuccess = () => {
        setIsSheetOpen(false);
        fetchArticles();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Content Engine</h1>
                    <p className="text-sm text-zinc-500">Manage SEO articles, news, and technical publications.</p>
                </div>
                <Button
                    onClick={() => { setSelectedArticle(undefined); setIsSheetOpen(true); }}
                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    <Plus className="mr-2 h-4 w-4" /> New Article
                </Button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-16">Cover</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Title & Slug</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Author</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Published</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableSkeleton columns={5} rows={5} />
                        ) : articles.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><FileText className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO ARTICLES PUBLISHED</p>
                                        <p className="text-sm text-zinc-500">Manage SEO articles, news, and technical publications.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            articles.map((item) => (
                                <TableRow key={item.id} className="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150">
                                    <TableCell>
                                        <div className="w-12 h-12 bg-zinc-50 border border-zinc-200 overflow-hidden flex items-center justify-center">
                                            {item.thumbnailUrl ? (
                                                <Image src={item.thumbnailUrl} alt={item.title} width={48} height={48} unoptimized className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-[10px] font-medium">N/A</span>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="font-medium truncate max-w-sm">{item.title}</div>
                                        <div className="text-xs text-zinc-500">{item.slug}</div>
                                    </TableCell>
                                    <TableCell>
                                        <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-medium border border-zinc-200 bg-zinc-50 text-zinc-700">
                                            {item.authorId ? `Staff #${item.authorId}` : 'Agency Editor'}
                                        </span>
                                    </TableCell>
                                    <TableCell className="font-mono text-xs">
                                        {item.isPublished
                                            ? new Date(item.publishedAt || item.createdAt).toLocaleDateString()
                                            : <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-medium border border-rose-200 bg-rose-50 text-rose-700">DRAFT</span>
                                        }
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="icon" onClick={() => { setSelectedArticle(item); setIsSheetOpen(true); }} className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 h-8 w-8">
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button 
                                                variant="outline" 
                                                size="icon" 
                                                onClick={() => handleDelete(item.id)} 
                                                disabled={deletingId === item.id}
                                                className="rounded-lg border border-zinc-200 text-rose-600 shadow-sm hover:bg-rose-50 transition-colors duration-150 h-8 w-8 disabled:opacity-50"
                                            >
                                                {deletingId === item.id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Trash2 className="h-4 w-4" />
                                                )}
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                {!loading && articles.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {articles.length} article{articles.length === 1 ? '' : 's'} (limit 50)
                    </p>
                )}
            </div>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent side="right" className="w-full sm:max-w-[540px] lg:max-w-[700px] border-l border-zinc-200 p-0 overflow-y-auto bg-background">
                    <div className="p-6 border-b border-zinc-200">
                        <SheetTitle className="text-xl font-semibold tracking-tight text-zinc-900">
                            {selectedArticle ? 'Edit Article' : 'Draft New Article'}
                        </SheetTitle>
                    </div>
                    <div className="p-6">
                        {isSheetOpen && (
                            <ArticleForm
                                initialData={selectedArticle}
                                onSuccess={handleFormSuccess}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
