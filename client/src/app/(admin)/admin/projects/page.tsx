'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '@/lib/axios';
import { ProjectInput } from '@/lib/validations';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from 'sonner';
import { Plus, Edit2, Trash2, ExternalLink, Loader2, CheckCircle2, FolderOpen } from 'lucide-react';
import { ProjectForm } from '@/components/projects/project-form';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import Image from 'next/image';

interface Project extends ProjectInput {
    id: number;
    createdAt: string;
}

export default function ProjectsPage() {
    return (
        <Suspense fallback={<div className="p-8 font-medium text-zinc-500">Loading portfolio…</div>}>
            <ProjectsPageContent />
        </Suspense>
    );
}

function ProjectsPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const promotedParam = searchParams.get('promoted');
    const parsedPromoted = promotedParam ? Number(promotedParam) : NaN;
    const promotedId = Number.isInteger(parsedPromoted) && parsedPromoted > 0 ? parsedPromoted : null;
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);

    // Sheet State
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [selectedProject, setSelectedProject] = useState<Project | undefined>(undefined);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const fetchProjects = async () => {
        try {
            setLoading(true);
            const res = await api.get('/projects?limit=100');
            if (res.data.success) {
                setProjects(res.data.data);
            }
        } catch (error) {
            toast.error('Failed to load portfolio projects', { description: (error as Error).message });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void (async () => {
            await fetchProjects();
        })();
    }, []);

    const dismissPromoted = () => {
        router.replace('/admin/projects');
    };

    const handleDelete = async (id: number) => {
        if (!window.confirm('Are you absolutely sure you want to delete this project?')) return;

        try {
            setDeletingId(id);
            const res = await api.delete(`/projects/${id}`);
            if (res.data.success) {
                toast.success('Project deleted successfully.');
                fetchProjects();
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

    const handleOpenForm = (proj?: Project) => {
        setSelectedProject(proj);
        setIsSheetOpen(true);
    };

    const handleFormSuccess = () => {
        setIsSheetOpen(false);
        fetchProjects();
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Portfolio</h1>
                    <p className="text-sm text-zinc-500">Showcase agency projects, tech stacks, and case studies.</p>
                </div>
                <Button
                    onClick={() => handleOpenForm()}
                    className="rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 shadow-sm transition-colors duration-150 font-medium"
                >
                    <Plus className="mr-2 h-4 w-4" /> Add Project
                </Button>
            </div>

            {promotedId && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 text-green-700" />
                        <div>
                            <p className="font-semibold tracking-tight text-emerald-900">Project promoted successfully</p>
                            <p className="text-xs font-medium text-green-800">The new portfolio row is highlighted below. Review its public details and cover image.</p>
                        </div>
                    </div>
                    <Button variant="outline" onClick={dismissPromoted} className="rounded-lg border border-emerald-200 bg-transparent font-medium text-emerald-900 hover:bg-emerald-50 transition-colors duration-150">
                        Dismiss
                    </Button>
                </div>
            )}

            <div className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                <Table>
                    <TableHeader className="bg-zinc-50 border-b border-zinc-200">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 w-16">Cover</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Project Title</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Category</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500">Tech Stack</TableHead>
                            <TableHead className="text-xs font-medium uppercase tracking-wider text-zinc-500 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody className="admin-rows">
                        {loading ? (
                            <TableSkeleton columns={5} rows={5} />
                        ) : projects.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="py-12">
                                    <div className="flex flex-col items-center gap-3 text-center">
                                        <div className="bg-zinc-100 rounded-full p-3"><FolderOpen className="h-5 w-5 text-zinc-400" /></div>
                                        <p className="text-sm font-medium text-zinc-900">NO PROJECTS FOUND IN PORTFOLIO</p>
                                        <p className="text-sm text-zinc-500">Showcase agency projects, tech stacks, and case studies.</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            projects.map((proj) => (
                                <TableRow key={proj.id} className={`border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors duration-150 ${promotedId === proj.id ? 'bg-green-50 ring-2 ring-inset ring-green-600' : ''}`}>
                                    <TableCell>
                                        <div className="w-12 h-12 bg-zinc-50 border border-zinc-200 overflow-hidden flex items-center justify-center text-center">
                                            {proj.thumbnailUrl ? (
                                                <Image src={proj.thumbnailUrl} alt={proj.title} width={48} height={48} unoptimized className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="flex flex-col items-center">
                                                    <span className="text-[8px] font-semibold uppercase leading-tight">No</span>
                                                    <span className="text-[8px] font-semibold uppercase leading-tight">Img</span>
                                                </div>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="font-medium">{proj.title}</div>
                                        <div className="text-xs text-zinc-500">{proj.slug}</div>
                                    </TableCell>
                                    <TableCell>
                                        <span className="inline-flex rounded-full px-2.5 py-1 text-xs font-medium border border-zinc-200 bg-zinc-50 text-zinc-700">
                                            {proj.category}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                                            {(proj.techStack as string[] || []).slice(0, 3).map((tech, idx) => (
                                                <span key={idx} className="rounded-full px-2 py-0.5 text-[11px] bg-zinc-100 text-zinc-700 font-mono">
                                                    {tech}
                                                </span>
                                            ))}
                                            {(proj.techStack as string[] || []).length > 3 && (
                                                <span className="rounded-full px-2 py-0.5 text-[11px] border border-zinc-200 text-zinc-600 font-mono">
                                                    +{(proj.techStack as string[] || []).length - 3}
                                                </span>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            {proj.slug && (
                                                <Button variant="outline" size="icon" asChild className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 h-8 w-8">
                                                    <a href={`/en/p/${proj.slug}`} target="_blank" rel="noreferrer" title="Open public case study">
                                                        <ExternalLink className="h-4 w-4" />
                                                    </a>
                                                </Button>
                                            )}
                                            <Button variant="outline" size="icon" onClick={() => handleOpenForm(proj)} className="rounded-lg border border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150 h-8 w-8">
                                                <Edit2 className="h-4 w-4" />
                                            </Button>
                                            <Button 
                                                variant="outline" 
                                                size="icon" 
                                                onClick={() => handleDelete(proj.id)} 
                                                disabled={deletingId === proj.id}
                                                className="rounded-lg border border-zinc-200 text-rose-600 shadow-sm hover:bg-rose-50 transition-colors duration-150 h-8 w-8 disabled:opacity-50"
                                            >
                                                {deletingId === proj.id ? (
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
                {!loading && projects.length > 0 && (
                    <p className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500">
                        Showing {projects.length} project{projects.length === 1 ? '' : 's'} (limit 100)
                    </p>
                )}
            </div>

            {/* Form Side Sheet */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
                <SheetContent side="right" className="w-full sm:max-w-[540px] lg:max-w-[600px] border-l border-zinc-200 p-0 overflow-y-auto bg-background">
                    <div className="p-6 border-b border-zinc-200">
                        <SheetHeader>
                            <SheetTitle className="text-xl font-semibold tracking-tight text-zinc-900">
                                {selectedProject ? 'Edit Case Study' : 'Publish Project'}
                            </SheetTitle>
                            <SheetDescription className="font-medium text-zinc-500">
                                Detailed case study for public portfolio views.
                            </SheetDescription>
                        </SheetHeader>
                    </div>
                    <div className="p-6">
                        {isSheetOpen && (
                            <ProjectForm
                                initialData={selectedProject}
                                onSuccess={handleFormSuccess}
                            />
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
