'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import api from '@/lib/axios';
import { useSession } from '@/components/providers/SessionProvider';
import { useCurrency } from '@/hooks/useCurrency';
import { useDictionary, useLocale, interpolate } from '@/i18n/provider';
import { localePath } from '@/i18n/config';
import { formatDate, formatDateTime, formatToday } from '@/i18n/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, getResponseMessage } from '@/lib/utils';
import { safeHttpUrl } from '@/lib/public-content';
import {
    MILESTONE_FETCH_LIMIT,
    feedbackEligibility,
    needsViewReceipt,
    planMilestoneLoad,
    validateClientRequestInput,
    type ClientRequestErrorCode,
} from '@/lib/portal-rules';
import { toast } from 'sonner';
import { useWhatsappHref } from '@/hooks/use-whatsapp';
import type { ClientRequest, Milestone, Order } from '@dfd/shared';
import {
    AlertCircle,
    ArrowRight,
    ArrowUpRight,
    Briefcase,
    CalendarDays,
    Check,
    CheckCircle2,
    ChevronDown,
    ExternalLink,
    Eye,
    FileText,
    FolderOpen,
    Image as ImageIcon,
    KeyRound,
    Loader2,
    Lock,
    MessageCircle,
    MessageSquare,
    Plus,
    RefreshCw,
    Rocket,
    ScrollText,
    Send,
    Sparkles,
    ThumbsDown,
    ThumbsUp,
} from 'lucide-react';

type PortalOrder = Order & {
    packageName?: string;
    Package?: { id: number; name: string };
    progress?: { currentStep?: number; status?: string };
    milestones?: Milestone[];
};

type PortalRequest = ClientRequest;

type ApiFailure = {
    response?: {
        status?: number;
        data?: { message?: string; error?: string };
    };
};

type Tone = 'neutral' | 'amber' | 'sky' | 'violet' | 'emerald' | 'rose';

const TONE_CLASS: Record<Tone, string> = {
    neutral: 'border-zinc-200 bg-white text-zinc-600',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    sky: 'border-sky-200 bg-sky-50 text-sky-700',
    violet: 'border-violet-200 bg-violet-50 text-violet-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
};

const ORDER_TONE: Record<string, Tone> = {
    PENDING_PAYMENT: 'amber',
    PROCESSING: 'sky',
    REVISION: 'violet',
    COMPLETED: 'emerald',
    CANCELLED: 'neutral',
};

const MILESTONE_TONE: Record<string, Tone> = {
    READY: 'amber',
    IN_REVIEW: 'violet',
    REVISION_NEEDED: 'rose',
    APPROVED: 'emerald',
    REJECTED: 'rose',
};

const REQUEST_TONE: Record<string, Tone> = {
    PENDING: 'amber',
    APPROVED: 'emerald',
    REJECTED: 'rose',
};

const REQUEST_TYPE_ICON: Record<string, typeof MessageSquare> = {
    GENERAL: MessageSquare,
    ACCESS: KeyRound,
    FILE: FolderOpen,
    MEETING: CalendarDays,
    REVISION: RefreshCw,
};

const REQUEST_TYPES = ['GENERAL', 'ACCESS', 'FILE', 'MEETING', 'REVISION'];

function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none',
                TONE_CLASS[tone]
            )}
        >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {label}
        </span>
    );
}

function StatTile({
    label,
    value,
    hint,
    icon: Icon,
    highlight = false,
    index = 0,
}: {
    label: string;
    value: number;
    hint: string;
    icon: typeof Briefcase;
    highlight?: boolean;
    index?: number;
}) {
    const reduceMotion = useReducedMotion();
    return (
        <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : Math.min(index * 0.06, 0.3), ease: 'easeOut' }}
            className={cn(
                'rounded-2xl border p-4 transition-colors sm:p-5',
                highlight
                    ? 'border-zinc-950 bg-zinc-950 text-white shadow-[0_16px_40px_-24px_rgba(9,9,11,0.9)]'
                    : 'border-zinc-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]'
            )}
        >
            <div className="flex items-center justify-between gap-3">
                <span className={cn('text-xs font-medium', highlight ? 'text-zinc-400' : 'text-zinc-500')}>
                    {label}
                </span>
                <span
                    className={cn(
                        'grid h-8 w-8 shrink-0 place-items-center rounded-full',
                        highlight ? 'bg-white/10 text-white' : 'bg-zinc-50 text-zinc-500'
                    )}
                >
                    <Icon className="h-3.5 w-3.5" />
                </span>
            </div>
            <p className="mt-3 text-3xl font-black tracking-tighter leading-none">{value}</p>
            <p className={cn('mt-2 text-[11px]', highlight ? 'text-zinc-400' : 'text-zinc-400')}>{hint}</p>
        </motion.div>
    );
}

function ProgressRail({ step, status, steps }: { step: number; status: string; steps: string[] }) {
    const reduceMotion = useReducedMotion();
    const current = Math.max(0, Math.min(step, steps.length - 1));
    return (
        <div className="grid grid-cols-5 gap-2 sm:gap-3">
            {steps.map((label, index) => {
                const done = status === 'COMPLETED' || index < current;
                const active = !done && index === current && status !== 'CANCELLED';
                const filled = done || active;
                return (
                    <div key={label} className="min-w-0">
                        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                            <motion.div
                                initial={reduceMotion ? false : { scaleX: 0 }}
                                whileInView={{ scaleX: filled ? 1 : 0 }}
                                viewport={{ once: true, margin: '-40px' }}
                                transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : Math.min(index * 0.08, 0.3), ease: 'easeOut' }}
                                className={cn('h-full w-full origin-left rounded-full', done ? 'bg-zinc-950' : active ? 'bg-zinc-400' : 'bg-zinc-100')}
                            />
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                            {done ? (
                                <Check className="h-3 w-3 shrink-0 text-zinc-950" />
                            ) : (
                                <span
                                    className={cn(
                                        'h-1.5 w-1.5 shrink-0 rounded-full',
                                        active ? 'bg-zinc-950' : 'bg-zinc-300'
                                    )}
                                />
                            )}
                            <span
                                className={cn(
                                    'truncate text-[10px] font-semibold sm:text-[11px]',
                                    done || active ? 'text-zinc-900' : 'text-zinc-400'
                                )}
                            >
                                {label}
                            </span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function DocLink({
    href,
    label,
    icon: Icon,
    accent = false,
}: {
    href: string;
    label: string;
    icon: typeof FileText;
    accent?: boolean;
}) {
    // Internal document routes (invoice/contract/…) stay as-is; external
    // URLs from stored order data must be absolute http(s) or render as text.
    const safeHref = href.startsWith('/') ? href : safeHttpUrl(href);
    if (!safeHref) {
        return (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-600">
                <Icon className="h-3 w-3" />
                {label}
            </span>
        );
    }
    return (
        <a
            href={safeHref}
            target="_blank"
            rel="noreferrer"
            className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-all duration-200',
                accent
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-700 hover:bg-emerald-600 hover:text-white'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900 hover:text-zinc-950'
            )}
        >
            <Icon className="h-3 w-3" />
            {label}
            <ArrowUpRight className="h-2.5 w-2.5 opacity-40" />
        </a>
    );
}

function SectionHeading({
    title,
    count,
    description,
    action,
}: {
    title: string;
    count?: number;
    description?: string;
    action?: React.ReactNode;
}) {
    return (
        <div className="flex items-end justify-between gap-4">
            <div>
                <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold tracking-tight">{title}</h2>
                    {typeof count === 'number' && (
                        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-zinc-100 px-1.5 text-[10px] font-bold text-zinc-500">
                            {count}
                        </span>
                    )}
                </div>
                {description && <p className="mt-1 text-xs text-zinc-400">{description}</p>}
            </div>
            {action}
        </div>
    );
}

function DashboardSkeleton({ label }: { label: string }) {
    return (
        <div className="space-y-8" role="status" aria-busy="true">
            <span className="sr-only">{label}</span>
            <div className="space-y-3">
                <Skeleton className="h-3 w-36 rounded-full" />
                <Skeleton className="h-9 w-72 rounded-xl" />
                <Skeleton className="h-4 w-96 max-w-full rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[118px] rounded-2xl border border-zinc-200 bg-white" />
                ))}
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-4">
                    {[0, 1].map((i) => (
                        <Skeleton key={i} className="h-64 rounded-3xl border border-zinc-200 bg-white" />
                    ))}
                </div>
                <Skeleton className="h-72 rounded-3xl border border-zinc-200 bg-white" />
            </div>
        </div>
    );
}

export default function ClientDashboardPage() {
    const WHATSAPP = useWhatsappHref("Hi DFD, I'd like to start a project");
    const { user } = useSession();
    const { formatPrice } = useCurrency();
    const locale = useLocale();
    const dict = useDictionary();
    const t = dict.portal.dashboard;
    const statusDict = t.statuses;
    const reduceMotion = useReducedMotion();
    const [orders, setOrders] = useState<PortalOrder[]>([]);
    const [milestonesByOrder, setMilestonesByOrder] = useState<Record<string, Milestone[]>>({});
    const [milestonesLoaded, setMilestonesLoaded] = useState<Record<string, boolean>>({});
    const [milestoneLoading, setMilestoneLoading] = useState<Record<string, boolean>>({});
    const [milestoneErrors, setMilestoneErrors] = useState<Record<string, string>>({});
    const [milestonesDeferred, setMilestonesDeferred] = useState(false);
    const [requests, setRequests] = useState<PortalRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [today] = useState(() => formatToday(locale));
    const [feedback, setFeedback] = useState<Record<string, string>>({});
    const [feedbackOpen, setFeedbackOpen] = useState<Record<string, boolean>>({});
    const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({});
    const [feedbackErrors, setFeedbackErrors] = useState<Record<string, string>>({});
    const [requestOpen, setRequestOpen] = useState(false);
    const [requestForm, setRequestForm] = useState({ title: '', body: '', type: 'GENERAL', orderId: '' });
    const [requestErrors, setRequestErrors] = useState<{ title?: string; body?: string }>({});
    const [requestFormError, setRequestFormError] = useState('');
    const [sendingRequest, setSendingRequest] = useState(false);
    const viewedReceiptsRef = useRef<Set<number>>(new Set());
    const milestoneLoadsRef = useRef<Set<string>>(new Set());
    const [decideModal, setDecideModal] = useState<{
        open: boolean;
        milestoneId: number | null;
        action: 'APPROVE' | 'REQUEST_REVISION';
    }>({ open: false, milestoneId: null, action: 'APPROVE' });
    const [decideNote, setDecideNote] = useState('');
    const [loadingDecide, setLoadingDecide] = useState(false);

    const load = useCallback(async (options?: { silent?: boolean }) => {
        if (options?.silent) setRefreshing(true);
        else setLoading(true);
        try {
            const [ordersRes, requestsRes] = await Promise.all([
                api.get('/client/orders'),
                api.get('/client/requests'),
            ]);
            const list: PortalOrder[] = ordersRes.data.data || [];

            // The orders endpoint now embeds client-visible milestones, so
            // most orders need no extra request. Fetch only orders missing
            // embedded milestones (old cache or paged-out rows).
            const plan = planMilestoneLoad(list.map((order) => order.id));
            const embedded: Record<string, Milestone[]> = {};
            for (const order of list) {
                if (Array.isArray(order.milestones)) {
                    embedded[order.id] = order.milestones;
                }
            }

            const initialIds = plan.initial.filter((id) => !embedded[id]);
            const results = await Promise.all(
                initialIds.map(async (orderId) => {
                    try {
                        const res = await api.get(`/client/orders/${orderId}/milestones`);
                        return { orderId, milestones: (res.data.data || []) as Milestone[], failed: false };
                    } catch (error) {
                        return {
                            orderId,
                            milestones: [] as Milestone[],
                            failed: true,
                            message:
                                getResponseMessage(error) || t.projects.deliverablesLoadError,
                        };
                    }
                })
            );

            const nextMilestones: Record<string, Milestone[]> = { ...embedded };
            const nextLoaded: Record<string, boolean> = {};
            const nextErrors: Record<string, string> = {};
            for (const id of Object.keys(embedded)) nextLoaded[id] = true;
            for (const result of results) {
                nextMilestones[result.orderId] = result.milestones;
                if (result.failed) {
                    nextErrors[result.orderId] =
                        result.message || t.projects.deliverablesLoadError;
                } else {
                    nextLoaded[result.orderId] = true;
                }
            }

            setOrders(list);
            setMilestonesByOrder(nextMilestones);
            setMilestonesLoaded(nextLoaded);
            setMilestoneErrors(nextErrors);
            setMilestoneLoading({});
            setMilestonesDeferred(plan.deferred.length > 0);
            setRequests(requestsRes.data.data || []);
            setLoadError('');
        } catch (error) {
            const failure = error as ApiFailure;
            if (failure.response?.status !== 401) {
                const message = failure.response?.data?.message || t.projects.loadErrorFallback;
                setLoadError(message);
                toast.error(t.projects.loadErrorTitle, { description: message });
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [t]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void load();
        }, 0);
        return () => window.clearTimeout(timer);
    }, [load]);

    const loadMilestonesForOrder = useCallback(async (orderId: string) => {
        if (milestoneLoadsRef.current.has(orderId)) return;
        milestoneLoadsRef.current.add(orderId);
        setMilestoneLoading((state) => ({ ...state, [orderId]: true }));
        try {
            const res = await api.get(`/client/orders/${orderId}/milestones`);
            setMilestonesByOrder((state) => ({
                ...state,
                [orderId]: (res.data.data || []) as Milestone[],
            }));
            setMilestonesLoaded((state) => ({ ...state, [orderId]: true }));
            setMilestoneErrors((state) => {
                const next = { ...state };
                delete next[orderId];
                return next;
            });
        } catch (error) {
            const message = getResponseMessage(error) || t.projects.deliverablesLoadError;
            setMilestoneErrors((state) => ({ ...state, [orderId]: message }));
            toast.error(t.projects.deliverablesLoadError, { description: message });
        } finally {
            milestoneLoadsRef.current.delete(orderId);
            setMilestoneLoading((state) => {
                const next = { ...state };
                delete next[orderId];
                return next;
            });
        }
    }, [t]);

    // Record a read receipt when a READY deliverable is shown. The ref keeps
    // this to one request per milestone, even if the list re-renders.
    useEffect(() => {
        const pending: Array<{ orderId: string; milestoneId: number }> = [];
        for (const order of orders) {
            for (const milestone of milestonesByOrder[order.id] || []) {
                if (needsViewReceipt(milestone) && !viewedReceiptsRef.current.has(milestone.id)) {
                    viewedReceiptsRef.current.add(milestone.id);
                    pending.push({ orderId: order.id, milestoneId: milestone.id });
                }
            }
        }
        if (pending.length === 0) return;

        void Promise.all(
            pending.map(async ({ orderId, milestoneId }) => {
                try {
                    await api.post(`/client/orders/${orderId}/milestones/${milestoneId}/view`);
                    setMilestonesByOrder((state) => ({
                        ...state,
                        [orderId]: (state[orderId] || []).map((milestone) =>
                            milestone.id === milestoneId
                                ? { ...milestone, viewedAt: new Date().toISOString() }
                                : milestone
                        ),
                    }));
                } catch {
                    // Leave it unseen; a later refresh can retry the receipt.
                    viewedReceiptsRef.current.delete(milestoneId);
                }
            })
        );
    }, [orders, milestonesByOrder]);

    const allMilestones = useMemo(
        () =>
            orders.flatMap((order) =>
                (milestonesByOrder[order.id] || []).map((milestone) => ({ milestone, order }))
            ),
        [orders, milestonesByOrder]
    );

    const awaitingReview = useMemo(
        () =>
            allMilestones.filter(
                ({ milestone }) => milestone.status === 'READY' || milestone.status === 'IN_REVIEW'
            ),
        [allMilestones]
    );

    const approvedCount = useMemo(
        () => allMilestones.filter(({ milestone }) => milestone.status === 'APPROVED').length,
        [allMilestones]
    );

    const activeProjects = useMemo(
        () => orders.filter((order) => order.status !== 'COMPLETED' && order.status !== 'CANCELLED'),
        [orders]
    );

    const openRequests = useMemo(
        () => requests.filter((request) => request.status === 'PENDING'),
        [requests]
    );

    const decideMilestone = useMemo(
        () => allMilestones.find(({ milestone }) => milestone.id === decideModal.milestoneId)?.milestone,
        [allMilestones, decideModal.milestoneId]
    );

    async function submitFeedback(orderId: string) {
        const order = orders.find((item) => item.id === orderId);
        if (!order || feedbackEligibility(order.status) !== 'eligible') return;
        const quote = (feedback[orderId] || '').trim();
        if (quote.length < 10) return toast.error(t.projects.feedbackShort);
        try {
            await api.post('/client/feedback', { orderId, quote });
            setFeedbackSent((state) => ({ ...state, [orderId]: true }));
            setFeedbackErrors((state) => {
                const next = { ...state };
                delete next[orderId];
                return next;
            });
            setFeedback((state) => ({ ...state, [orderId]: '' }));
            setFeedbackOpen((state) => ({ ...state, [orderId]: false }));
            toast.success(t.projects.feedbackSent);
        } catch (error) {
            const message = getResponseMessage(error) || t.projects.feedbackError;
            setFeedbackErrors((state) => ({ ...state, [orderId]: message }));
            toast.error(t.projects.feedbackError, { description: message });
        }
    }

    async function submitRequest() {
        if (sendingRequest) return;
        const errors = validateClientRequestInput(requestForm);
        if (errors.title || errors.body) {
            setRequestErrors({
                title: errors.title ? requestErrorText(errors.title) : undefined,
                body: errors.body ? requestErrorText(errors.body) : undefined,
            });
            setRequestFormError('');
            return;
        }
        try {
            setSendingRequest(true);
            setRequestFormError('');
            await api.post('/client/requests', {
                ...requestForm,
                title: requestForm.title.trim(),
                body: requestForm.body.trim(),
                orderId: requestForm.orderId || null,
            });
            toast.success(t.requestDialog.sent);
            setRequestForm({ title: '', body: '', type: 'GENERAL', orderId: '' });
            setRequestErrors({});
            setRequestOpen(false);
            await load({ silent: true });
        } catch (error) {
            const message = getResponseMessage(error) || t.requestDialog.error;
            setRequestFormError(message);
            toast.error(t.requestDialog.error, { description: message });
        } finally {
            setSendingRequest(false);
        }
    }

    function requestErrorText(code: ClientRequestErrorCode): string {
        switch (code) {
            case 'titleShort':
                return t.requestDialog.titleLabelShort;
            case 'titleLong':
                return t.requestDialog.titleLong;
            case 'bodyShort':
                return t.requestDialog.bodyShort;
            case 'bodyLong':
                return t.requestDialog.bodyLong;
        }
    }

    async function submitDecide() {
        if (!decideModal.milestoneId) return;
        const entry = allMilestones.find(({ milestone }) => milestone.id === decideModal.milestoneId);
        if (!entry) return;
        try {
            setLoadingDecide(true);
            await api.post(`/client/orders/${entry.order.id}/milestones/${decideModal.milestoneId}/decide`, {
                action: decideModal.action,
                note: decideNote.trim() || null,
            });
            toast.success(
                decideModal.action === 'APPROVE'
                    ? t.decideDialog.approvedToast
                    : t.decideDialog.revisionToast
            );
            setDecideModal({ open: false, milestoneId: null, action: 'APPROVE' });
            setDecideNote('');
            await load({ silent: true });
        } catch {
            toast.error(t.decideDialog.error);
        } finally {
            setLoadingDecide(false);
        }
    }

    if (loading) return <DashboardSkeleton label={dict.common.loading} />;

    const firstName = (user?.username || 'there').replace(/[._-]+/g, ' ').split(' ')[0];
    const firstNameDisplay = firstName.charAt(0).toUpperCase() + firstName.slice(1);

    return (
        <div className="space-y-8">
            {/* Greeting */}
            <motion.section
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
            >
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                        {today || t.todayFallback}
                    </p>
                    <h1 className="mt-2 text-3xl font-black tracking-tighter sm:text-4xl">
                        {interpolate(t.welcome, { name: firstNameDisplay })}
                    </h1>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-500">
                        {t.tagline}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => load({ silent: true })}
                        disabled={refreshing}
                        title={t.refresh}
                        className="h-10 w-10 rounded-full border-zinc-200 bg-white text-zinc-500 shadow-sm hover:border-zinc-300 hover:text-zinc-950"
                    >
                        <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setRequestOpen(true)}
                        className="h-10 rounded-full border-zinc-200 bg-white px-4 text-[13px] font-semibold shadow-sm hover:border-zinc-300 hover:bg-zinc-50"
                    >
                        <MessageSquare className="h-3.5 w-3.5" />
                        {t.newRequest}
                    </Button>
                    <Link
                        href={localePath(locale, '/order')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white shadow-sm transition-all duration-200 motion-safe:hover:-translate-y-0.5 hover:bg-zinc-800"
                    >
                        <Plus className="h-4 w-4" />
                        {t.newProject}
                    </Link>
                </div>
            </motion.section>

            {/* Stats */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                    index={0}
                    label={t.stats.active}
                    value={activeProjects.length}
                    hint={activeProjects.length ? t.stats.activeHint : t.stats.activeEmpty}
                    icon={Briefcase}
                />
                <StatTile
                    index={1}
                    label={t.stats.review}
                    value={awaitingReview.length}
                    hint={awaitingReview.length ? t.stats.reviewHint : t.stats.reviewClear}
                    icon={Eye}
                    highlight={awaitingReview.length > 0}
                />
                <StatTile
                    index={2}
                    label={t.stats.approved}
                    value={approvedCount}
                    hint={t.stats.approvedHint}
                    icon={CheckCircle2}
                />
                <StatTile
                    index={3}
                    label={t.stats.requests}
                    value={openRequests.length}
                    hint={t.stats.requestsHint}
                    icon={MessageSquare}
                />
            </section>

            {/* Review queue */}
            {awaitingReview.length > 0 && (
                <motion.section
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.08, ease: 'easeOut' }}
                    className="overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6"
                >
                    <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-100 text-amber-700">
                            <Eye className="h-4 w-4" />
                        </span>
                        <div>
                            <h2 className="text-sm font-bold tracking-tight">{t.attention.title}</h2>
                            <p className="text-[11px] text-zinc-500">
                                {interpolate(
                                    awaitingReview.length === 1 ? t.attention.subtitleOne : t.attention.subtitleMany,
                                    { count: awaitingReview.length }
                                )}
                            </p>
                        </div>
                    </div>
                    <div className="mt-4 space-y-2">
                        {awaitingReview.map(({ milestone, order }) => (
                            <div
                                key={milestone.id}
                                className="flex flex-col gap-3 rounded-2xl border border-amber-100 bg-white/90 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-zinc-900">{milestone.title}</p>
                                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                                        {order.Package?.name || order.packageName || t.projects.projectLabel} ·{' '}
                                        {milestone.category}
                                    </p>
                                </div>
                                <div className="flex shrink-0 gap-2">
                                    <Button
                                        size="sm"
                                        onClick={() =>
                                            setDecideModal({
                                                open: true,
                                                milestoneId: milestone.id,
                                                action: 'APPROVE',
                                            })
                                        }
                                        className="h-8 rounded-full bg-zinc-950 px-3.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                                    >
                                        <ThumbsUp className="h-3 w-3" />
                                        {t.attention.approve}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            setDecideModal({
                                                open: true,
                                                milestoneId: milestone.id,
                                                action: 'REQUEST_REVISION',
                                            })
                                        }
                                        className="h-8 rounded-full border-zinc-200 px-3.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                    >
                                        <ThumbsDown className="h-3 w-3" />
                                        {t.attention.revise}
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </motion.section>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                {/* Projects */}
                <section className="space-y-4">
                    <SectionHeading
                        title={t.projects.title}
                        count={orders.length}
                        description={t.projects.description}
                    />

                    {milestonesDeferred && (
                        <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-zinc-500">
                            {interpolate(t.projects.milestonesDeferred, {
                                count: Math.min(orders.length, MILESTONE_FETCH_LIMIT),
                            })}
                        </div>
                    )}

                    {loadError && orders.length === 0 ? (
                        <motion.div
                            role="alert"
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: '-40px' }}
                            transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                            className="rounded-3xl border border-rose-200 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                        >
                            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-rose-50 text-rose-500">
                                <AlertCircle className="h-5 w-5" />
                            </span>
                            <h3 className="mt-4 text-lg font-bold tracking-tight">{t.projects.loadErrorTitle}</h3>
                            <p className="mx-auto mt-1.5 max-w-sm text-sm text-zinc-500">{loadError}</p>
                            <Button
                                type="button"
                                onClick={() => load()}
                                disabled={refreshing}
                                className="mt-5 h-10 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white hover:bg-zinc-800"
                            >
                                <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
                                {dict.common.retry}
                            </Button>
                        </motion.div>
                    ) : orders.length === 0 ? (
                        <motion.div
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: '-40px' }}
                            transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                            className="relative overflow-hidden rounded-3xl border border-zinc-200 bg-white px-6 py-14 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                        >
                            <div
                                aria-hidden
                                className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-zinc-100/80 blur-3xl"
                            />
                            <div
                                aria-hidden
                                className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-zinc-50 blur-3xl"
                            />
                            <div className="relative mx-auto max-w-md">
                                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-zinc-100 text-zinc-900 ring-1 ring-zinc-200">
                                    <Rocket className="h-6 w-6" />
                                </span>
                                <h3 className="mt-5 text-xl font-black tracking-tight">{t.projects.emptyTitle}</h3>
                                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-zinc-500">
                                    {t.projects.emptyDescription}
                                </p>
                                <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                                    <Link
                                        href={localePath(locale, '/order')}
                                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white transition-all duration-200 motion-safe:hover:-translate-y-0.5 hover:bg-zinc-800"
                                    >
                                        {t.projects.start}
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                    <a
                                        href={WHATSAPP}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-5 text-[13px] font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
                                    >
                                        <MessageCircle className="h-3.5 w-3.5" />
                                        {t.projects.chat}
                                    </a>
                                </div>
                                <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                                    <span className="rounded-full bg-zinc-50 px-2.5 py-1">{t.projects.stepChoose}</span>
                                    <ArrowRight className="h-3 w-3" />
                                    <span className="rounded-full bg-zinc-50 px-2.5 py-1">{t.projects.stepShare}</span>
                                    <ArrowRight className="h-3 w-3" />
                                    <span className="rounded-full bg-zinc-50 px-2.5 py-1">{t.projects.stepReview}</span>
                                </div>
                            </div>
                        </motion.div>
                    ) : (
                        orders.map((order, orderIndex) => {
                            const milestones = milestonesByOrder[order.id] || [];
                            const orderStatusLabel =
                                statusDict.order[order.status as keyof typeof statusDict.order] ||
                                order.status.replace(/_/g, ' ').toLowerCase();
                            const orderTone = ORDER_TONE[order.status] || 'neutral';
                            const currentStep = order.progress?.currentStep ?? order.currentStep ?? 0;
                            const amount = formatPrice(order.totalAmount);
                            const feedbackVisible = Boolean(feedbackOpen[order.id]);
                            const feedbackState = feedbackEligibility(order.status);

                            return (
                                <motion.article
                                    key={order.id}
                                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true, margin: '-40px' }}
                                    transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : Math.min(orderIndex * 0.06, 0.3), ease: 'easeOut' }}
                                    className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[box-shadow,transform] duration-300 hover:shadow-[0_18px_50px_-30px_rgba(9,9,11,0.35)] motion-safe:hover:-translate-y-0.5"
                                >
                                    {/* Project header */}
                                    <div className="border-b border-zinc-100 p-5 sm:p-6">
                                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                                                        {t.projects.projectLabel}
                                                    </p>
                                                    <StatusPill label={orderStatusLabel} tone={orderTone} />
                                                </div>
                                                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                                    <h3 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
                                                        {order.Package?.name || order.packageName || t.projects.projectLabel}
                                                    </h3>
                                                    {amount && (
                                                        <span className="text-sm font-semibold text-zinc-400">
                                                            {amount}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-1 text-xs text-zinc-400">
                                                    {interpolate(t.projects.order, { id: order.id.slice(-8).toUpperCase() })}{' '}
                                                    · {interpolate(t.projects.started, { date: formatDate(order.createdAt, locale) })}
                                                    {order.updatedAt
                                                        ? ` · ${interpolate(t.projects.updated, { date: formatDate(order.updatedAt, locale, { day: 'numeric', month: 'short' }) })}`
                                                        : ''}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-5">
                                            <div className="mb-2 flex items-center justify-between">
                                                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                                                    {t.projects.progress}
                                                </span>
                                                <span className="text-[11px] font-medium text-zinc-500">
                                                    {order.status === 'COMPLETED'
                                                        ? t.projects.delivered
                                                        : interpolate(t.projects.stepOf, {
                                                              step: Math.min(currentStep + 1, dict.portal.dashboard.steps.length),
                                                              total: dict.portal.dashboard.steps.length,
                                                          })}
                                                </span>
                                            </div>
                                            <ProgressRail step={currentStep} status={order.status} steps={dict.portal.dashboard.steps} />
                                        </div>

                                        <div className="mt-5 flex flex-wrap gap-2">
                                            {order.driveFolderUrl && (
                                                <DocLink href={order.driveFolderUrl} label={t.projects.drive} icon={FolderOpen} />
                                            )}
                                            {order.handoffUrl && (
                                                <DocLink
                                                    href={order.handoffUrl}
                                                    label={t.projects.finalAssets}
                                                    icon={ExternalLink}
                                                    accent
                                                />
                                            )}
                                            <DocLink
                                                href={`/api/v1/client/orders/${order.id}/invoice`}
                                                label={t.projects.invoice}
                                                icon={FileText}
                                            />
                                            <DocLink
                                                href={`/api/v1/client/orders/${order.id}/contract`}
                                                label={t.projects.contract}
                                                icon={ScrollText}
                                            />
                                            <DocLink
                                                href={`/api/v1/client/orders/${order.id}/welcome`}
                                                label={t.projects.welcomePack}
                                                icon={Sparkles}
                                            />
                                        </div>
                                    </div>

                                    {/* Deliverables */}
                                    <div className="space-y-4 p-5 sm:p-6">
                                        <div className="flex items-center justify-between">
                                            <h4 className="flex items-center gap-2 text-sm font-bold tracking-tight">
                                                {t.projects.deliverables}
                                                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold text-zinc-500">
                                                    {milestones.length}
                                                </span>
                                            </h4>
                                        </div>

                                        {!milestonesLoaded[order.id] ? (
                                            milestoneLoading[order.id] ? (
                                                <div className="space-y-3" role="status" aria-busy="true">
                                                    <span className="sr-only">{dict.common.loading}</span>
                                                    {[0, 1].map((i) => (
                                                        <Skeleton key={i} className="h-24 rounded-2xl border border-zinc-200 bg-white" />
                                                    ))}
                                                </div>
                                            ) : milestoneErrors[order.id] ? (
                                                <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50/40 px-5 py-6 text-center">
                                                    <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-rose-50 text-rose-500 ring-1 ring-rose-100">
                                                        <AlertCircle className="h-4 w-4" aria-hidden />
                                                    </span>
                                                    <p className="mt-3 text-sm font-semibold text-zinc-700">
                                                        {milestoneErrors[order.id]}
                                                    </p>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => void loadMilestonesForOrder(order.id)}
                                                        className="mt-3 h-8 rounded-full border-zinc-200 bg-white px-3.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                                    >
                                                        <RefreshCw className="h-3 w-3" aria-hidden />
                                                        {dict.common.retry}
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60 px-5 py-6 text-center">
                                                    <p className="mx-auto max-w-sm text-xs leading-relaxed text-zinc-500">
                                                        {interpolate(t.projects.milestonesDeferred, {
                                                            count: MILESTONE_FETCH_LIMIT,
                                                        })}
                                                    </p>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => void loadMilestonesForOrder(order.id)}
                                                        className="mt-3 h-8 rounded-full border-zinc-200 bg-white px-3.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                                    >
                                                        <RefreshCw className="h-3 w-3" aria-hidden />
                                                        {t.projects.loadDeliverables}
                                                    </Button>
                                                </div>
                                            )
                                        ) : milestones.length === 0 ? (
                                            <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60 px-5 py-8 text-center">
                                                <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200">
                                                    <ImageIcon className="h-4 w-4" />
                                                </span>
                                                <p className="mt-3 text-sm font-semibold text-zinc-700">
                                                    {t.projects.nothingTitle}
                                                </p>
                                                <p className="mt-1 text-xs text-zinc-400">
                                                    {t.projects.nothingDescription}
                                                </p>
                                            </div>
                                        ) : (
                                            <ol className="relative space-y-3 before:absolute before:bottom-5 before:left-[7px] before:top-5 before:w-px before:bg-zinc-200">
                                                {milestones.map((milestone) => {
                                                    const statusLabel =
                                                        statusDict.milestone[
                                                            milestone.status as keyof typeof statusDict.milestone
                                                        ] || milestone.status.replace(/_/g, ' ').toLowerCase();
                                                    const statusTone = MILESTONE_TONE[milestone.status] || 'neutral';
                                                    const decided =
                                                        milestone.status === 'APPROVED' ||
                                                        milestone.status === 'REJECTED' ||
                                                        milestone.status === 'REVISION_NEEDED';
                                                    const dot =
                                                        milestone.status === 'APPROVED'
                                                            ? 'border-emerald-500 bg-emerald-500'
                                                            : milestone.status === 'REVISION_NEEDED' ||
                                                                milestone.status === 'REJECTED'
                                                              ? 'border-rose-500 bg-rose-500'
                                                              : milestone.status === 'IN_REVIEW'
                                                                ? 'border-violet-500 bg-violet-500'
                                                                : milestone.status === 'READY'
                                                                  ? 'border-amber-500 bg-amber-500'
                                                                  : 'border-zinc-300 bg-white';
                                                    const safeCoverUrl = safeHttpUrl(milestone.coverUrl);
                                                    return (
                                                        <li key={milestone.id} className="relative pl-7">
                                                            <span
                                                                className={cn(
                                                                    'absolute left-0 top-6 h-[15px] w-[15px] rounded-full border-2 ring-4 ring-white',
                                                                    dot
                                                                )}
                                                            />
                                                            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[border-color,box-shadow,transform] duration-300 hover:border-zinc-300 hover:shadow-[0_14px_36px_-20px_rgba(9,9,11,0.3)] motion-safe:hover:-translate-y-0.5">
                                                                {milestone.coverUrl && !safeCoverUrl && (
                                                                    <p className="break-all border-b border-zinc-100 bg-zinc-50 px-4 py-3 text-[11px] text-zinc-600">
                                                                        {milestone.coverUrl}
                                                                    </p>
                                                                )}
                                                                {safeCoverUrl && (
                                                                    <a
                                                                        href={safeCoverUrl}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="group relative block h-40 overflow-hidden border-b border-zinc-100 bg-zinc-50 sm:h-48"
                                                                    >
                                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                        <img
                                                                            src={safeCoverUrl}
                                                                            alt={milestone.title}
                                                                            loading="lazy"
                                                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                                                                        />
                                                                        <span className="absolute inset-0 flex items-center justify-center bg-zinc-950/0 transition-colors duration-300 group-hover:bg-zinc-950/25">
                                                                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-zinc-950 opacity-0 shadow-lg transition-opacity duration-300 group-hover:opacity-100">
                                                                                <ExternalLink className="h-3.5 w-3.5" />
                                                                            </span>
                                                                        </span>
                                                                    </a>
                                                                )}
                                                                <div className="space-y-3 p-4">
                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                        <StatusPill label={statusLabel} tone={statusTone} />
                                                                        <span className="rounded-full bg-zinc-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                                                                            {milestone.category}
                                                                        </span>
                                                                        <span className="ml-auto text-[10px] text-zinc-400">
                                                                            {formatDateTime(milestone.createdAt, locale)}
                                                                        </span>
                                                                    </div>
                                                                    <div>
                                                                        <div className="flex flex-wrap items-center gap-2">
                                                                            <h5 className="text-sm font-semibold leading-snug text-zinc-900">
                                                                                {milestone.title}
                                                                            </h5>
                                                                            {milestone.status === 'READY' && (
                                                                                <span
                                                                                    className={cn(
                                                                                        'rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em]',
                                                                                        milestone.viewedAt
                                                                                            ? 'border-zinc-200 bg-white text-zinc-400'
                                                                                            : 'border-amber-200 bg-amber-50 text-amber-700'
                                                                                    )}
                                                                                >
                                                                                    {milestone.viewedAt
                                                                                        ? t.projects.seen
                                                                                        : t.projects.unseen}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {milestone.description && (
                                                                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-zinc-500">
                                                                                {milestone.description}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                        <span className="text-[10px] text-zinc-400">
                                                                            {milestone.Creator?.username
                                                                                ? interpolate(t.projects.postedBy, { name: milestone.Creator.username })
                                                                                : t.projects.postedByTeam}
                                                                        </span>
                                                                        {!decided && milestone.status !== 'DRAFT' && (
                                                                            <div className="flex gap-2">
                                                                                <Button
                                                                                    size="sm"
                                                                                    onClick={() =>
                                                                                        setDecideModal({
                                                                                            open: true,
                                                                                            milestoneId: milestone.id,
                                                                                            action: 'APPROVE',
                                                                                        })
                                                                                    }
                                                                                    className="h-8 rounded-full bg-zinc-950 px-3.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                                                                                >
                                                                                    <ThumbsUp className="h-3 w-3" />
                                                                                    {t.projects.approve}
                                                                                </Button>
                                                                                <Button
                                                                                    size="sm"
                                                                                    variant="outline"
                                                                                    onClick={() =>
                                                                                        setDecideModal({
                                                                                            open: true,
                                                                                            milestoneId: milestone.id,
                                                                                            action: 'REQUEST_REVISION',
                                                                                        })
                                                                                    }
                                                                                    className="h-8 rounded-full border-zinc-200 px-3.5 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
                                                                                >
                                                                                    <ThumbsDown className="h-3 w-3" />
                                                                                    {t.projects.requestRevision}
                                                                                </Button>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </li>
                                                    );
                                                })}
                                            </ol>
                                        )}

                                        {/* Feedback */}
                                        {feedbackState !== 'eligible' ? (
                                            <div className="flex items-start gap-2.5 rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-3 text-xs leading-relaxed text-zinc-500">
                                                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
                                                <span>
                                                    {feedbackState === 'cancelled'
                                                        ? t.projects.feedbackCancelled
                                                        : t.projects.feedbackLocked}
                                                </span>
                                            </div>
                                        ) : feedbackSent[order.id] ? (
                                            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs leading-relaxed text-emerald-800">
                                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                                                <span>{t.projects.feedbackAlready}</span>
                                            </div>
                                        ) : (
                                            <div className="overflow-hidden rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setFeedbackOpen((state) => ({
                                                            ...state,
                                                            [order.id]: !state[order.id],
                                                        }))
                                                    }
                                                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                                                    aria-expanded={feedbackVisible}
                                                >
                                                    <span className="flex items-center gap-2 text-xs font-semibold text-zinc-600">
                                                        <MessageSquare className="h-3.5 w-3.5 text-zinc-400" />
                                                        {t.projects.feedbackCta}
                                                    </span>
                                                    <ChevronDown
                                                        className={cn(
                                                            'h-3.5 w-3.5 text-zinc-400 transition-transform duration-200',
                                                            feedbackVisible && 'rotate-180'
                                                        )}
                                                    />
                                                </button>
                                                {feedbackVisible && (
                                                    <div className="space-y-2 border-t border-dashed border-zinc-200 p-4">
                                                        <Textarea
                                                            aria-label={t.projects.feedbackCta}
                                                            placeholder={t.projects.feedbackPlaceholder}
                                                            value={feedback[order.id] || ''}
                                                            onChange={(event) =>
                                                                setFeedback((state) => ({
                                                                    ...state,
                                                                    [order.id]: event.target.value,
                                                                }))
                                                            }
                                                            className="min-h-[96px] rounded-xl border-zinc-200 bg-white text-sm shadow-none focus-visible:ring-zinc-950/20"
                                                        />
                                                        {feedbackErrors[order.id] && (
                                                            <p role="alert" className="text-xs font-medium text-rose-600">
                                                                {feedbackErrors[order.id]}
                                                            </p>
                                                        )}
                                                        <div className="flex justify-end">
                                                            <Button
                                                                type="button"
                                                                onClick={() => submitFeedback(order.id)}
                                                                className="h-9 rounded-full bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
                                                            >
                                                                <Send className="h-3 w-3" />
                                                                {t.projects.sendFeedback}
                                                            </Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </motion.article>
                            );
                        })
                    )}
                </section>

                {/* Sidebar */}
                <aside className="space-y-4 lg:sticky lg:top-24">
                    <motion.section
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
                        className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-bold tracking-tight">{t.requests.title}</h2>
                                <p className="mt-0.5 text-[11px] text-zinc-400">
                                    {requests.length === 0
                                        ? t.requests.subtitleNone
                                        : interpolate(t.requests.subtitleCount, {
                                              total: requests.length,
                                              open: openRequests.length,
                                          })}
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => setRequestOpen(true)}
                                title={t.newRequest}
                                className="h-8 w-8 rounded-full border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950"
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </Button>
                        </div>

                        <div className="mt-4 space-y-2.5">
                            {requests.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center">
                                    <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-zinc-100 text-zinc-400 ring-1 ring-zinc-200">
                                        <MessageCircle className="h-4 w-4" />
                                    </span>
                                    <p className="mt-2 text-xs font-semibold text-zinc-600">
                                        {t.requests.emptyTitle}
                                    </p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                                        {t.requests.emptyDescription}
                                    </p>
                                </div>
                            ) : (
                                requests.map((request) => {
                                    const metaLabel =
                                        statusDict.requestType[
                                            request.type as keyof typeof statusDict.requestType
                                        ] || request.type;
                                    const Icon = REQUEST_TYPE_ICON[request.type] || MessageSquare;
                                    const requestStatusLabel =
                                        statusDict.request[
                                            request.status as keyof typeof statusDict.request
                                        ] || request.status.toLowerCase();
                                    const requestTone = REQUEST_TONE[request.status] || 'neutral';
                                    const safeRequestDriveUrl = safeHttpUrl(request.driveUrl);
                                    const safeRequestCalendlyUrl = safeHttpUrl(request.calendlyEventUrl);
                                    return (
                                        <div
                                            key={request.id}
                                            className="rounded-2xl border border-zinc-100 bg-zinc-50/50 p-3.5"
                                        >

                                            <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                                                    <Icon className="h-3 w-3" />
                                                    {metaLabel}
                                                </span>
                                                <StatusPill label={requestStatusLabel} tone={requestTone} />
                                            </div>
                                            <p className="mt-2 text-xs font-semibold leading-snug text-zinc-900">
                                                {request.title}
                                            </p>
                                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
                                                {request.body}
                                            </p>
                                            {request.adminNote && (
                                                <div className="mt-2 rounded-xl border border-zinc-200 bg-white px-2.5 py-2">
                                                    <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-zinc-400">
                                                        {t.requests.teamNote}
                                                    </p>
                                                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                                                        {request.adminNote}
                                                    </p>
                                                </div>
                                            )}
                                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                                {request.driveUrl &&
                                                    (safeRequestDriveUrl ? (
                                                        <a
                                                            href={safeRequestDriveUrl}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 underline-offset-2 hover:underline"
                                                        >
                                                            <FolderOpen className="h-3 w-3" />
                                                            {t.requests.drive}
                                                        </a>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 break-all text-[10px] font-semibold text-zinc-600">
                                                            <FolderOpen className="h-3 w-3 shrink-0" />
                                                            {request.driveUrl}
                                                        </span>
                                                    ))}
                                                {request.calendlyEventUrl &&
                                                    (safeRequestCalendlyUrl ? (
                                                        <a
                                                            href={safeRequestCalendlyUrl}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-600 underline-offset-2 hover:underline"
                                                        >
                                                            <CalendarDays className="h-3 w-3" />
                                                            {t.requests.meeting}
                                                        </a>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 break-all text-[10px] font-semibold text-zinc-600">
                                                            <CalendarDays className="h-3 w-3 shrink-0" />
                                                            {request.calendlyEventUrl}
                                                        </span>
                                                    ))}
                                                <span className="ml-auto text-[10px] text-zinc-400">
                                                    {formatDate(request.createdAt, locale, { day: 'numeric', month: 'short' })}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </motion.section>

                    <motion.section
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.06, ease: 'easeOut' }}
                        className="relative overflow-hidden rounded-3xl bg-zinc-950 p-5 text-white shadow-[0_18px_50px_-30px_rgba(9,9,11,0.8)]"
                    >
                        <div
                            aria-hidden
                            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/5 blur-2xl"
                        />
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                            {t.help.eyebrow}
                        </p>
                        <h3 className="mt-2 text-lg font-bold tracking-tight">{t.help.title}</h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                            {t.help.description}
                        </p>
                        <a
                            href={WHATSAPP}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-zinc-950 transition-transform duration-200 motion-safe:hover:-translate-y-0.5"
                        >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {t.help.cta}
                            <ArrowUpRight className="h-3 w-3" />
                        </a>
                    </motion.section>
                </aside>
            </div>

            {/* New request dialog */}
            <Dialog open={requestOpen} onOpenChange={setRequestOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-zinc-200 p-0 shadow-2xl shadow-zinc-950/10 sm:max-w-lg">
                    <DialogHeader className="border-b border-zinc-100 px-4 py-5 text-left sm:px-6">
                        <DialogTitle className="text-lg font-bold tracking-tight">
                            {t.requestDialog.title}
                        </DialogTitle>
                        <p className="mt-1 text-xs text-zinc-500">{t.requestDialog.description}</p>
                    </DialogHeader>
                    <div className="space-y-4 px-4 py-5 sm:px-6">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="request-type" className="text-xs font-semibold text-zinc-600">
                                    {t.requestDialog.type}
                                </Label>
                                <Select
                                    value={requestForm.type}
                                    onValueChange={(value) => setRequestForm((state) => ({ ...state, type: value }))}
                                >
                                    <SelectTrigger
                                        id="request-type"
                                        className="h-10 rounded-xl border-zinc-200 bg-white text-sm shadow-none focus:ring-zinc-950/20"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-zinc-200">
                                        {REQUEST_TYPES.map((type) => (
                                            <SelectItem key={type} value={type} className="text-sm">
                                                {statusDict.requestType[type as keyof typeof statusDict.requestType]}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="request-order" className="text-xs font-semibold text-zinc-600">
                                    {t.requestDialog.linkProject}{' '}
                                    <span className="font-normal text-zinc-400">({dict.common.optional})</span>
                                </Label>
                                <Select
                                    value={requestForm.orderId || 'none'}
                                    onValueChange={(value) =>
                                        setRequestForm((state) => ({
                                            ...state,
                                            orderId: value === 'none' ? '' : value,
                                        }))
                                    }
                                >
                                    <SelectTrigger
                                        id="request-order"
                                        className="h-10 rounded-xl border-zinc-200 bg-white text-sm shadow-none focus:ring-zinc-950/20"
                                    >
                                        <SelectValue placeholder={t.requestDialog.noProject} />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-zinc-200">
                                        <SelectItem value="none" className="text-sm">
                                            {t.requestDialog.noProject}
                                        </SelectItem>
                                        {orders.map((order) => (
                                            <SelectItem key={order.id} value={order.id} className="text-sm">
                                                {order.Package?.name || order.packageName || `#${order.id.slice(-8)}`}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="request-title" className="text-xs font-semibold text-zinc-600">
                                {t.requestDialog.titleLabel}
                            </Label>
                            <Input
                                id="request-title"
                                placeholder={t.requestDialog.titlePlaceholder}
                                value={requestForm.title}
                                maxLength={200}
                                aria-invalid={Boolean(requestErrors.title)}
                                aria-describedby={requestErrors.title ? 'request-title-error' : undefined}
                                onChange={(event) => {
                                    setRequestForm((state) => ({ ...state, title: event.target.value }));
                                    if (requestErrors.title) {
                                        setRequestErrors((state) => ({ ...state, title: undefined }));
                                    }
                                }}
                                className="h-10 rounded-xl border-zinc-200 bg-white text-sm shadow-none focus-visible:ring-zinc-950/20"
                            />
                            {requestErrors.title && (
                                <p id="request-title-error" role="alert" className="text-[11px] font-medium text-rose-600">
                                    {requestErrors.title}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="request-body" className="text-xs font-semibold text-zinc-600">
                                {t.requestDialog.details}
                            </Label>
                            <Textarea
                                id="request-body"
                                placeholder={t.requestDialog.detailsPlaceholder}
                                value={requestForm.body}
                                maxLength={5000}
                                aria-invalid={Boolean(requestErrors.body)}
                                aria-describedby={requestErrors.body ? 'request-body-error' : undefined}
                                onChange={(event) => {
                                    setRequestForm((state) => ({ ...state, body: event.target.value }));
                                    if (requestErrors.body) {
                                        setRequestErrors((state) => ({ ...state, body: undefined }));
                                    }
                                }}
                                className="min-h-[110px] rounded-xl border-zinc-200 bg-white text-sm shadow-none focus-visible:ring-zinc-950/20"
                            />
                            {requestErrors.body && (
                                <p id="request-body-error" role="alert" className="text-[11px] font-medium text-rose-600">
                                    {requestErrors.body}
                                </p>
                            )}
                        </div>
                        {requestFormError && (
                            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                                {requestFormError}
                            </p>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-4 sm:px-6">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setRequestOpen(false)}
                            className="h-9 rounded-full border-zinc-200 bg-white px-4 text-xs font-semibold"
                        >
                            {dict.common.cancel}
                        </Button>
                        <Button
                            type="button"
                            onClick={submitRequest}
                            disabled={sendingRequest}
                            className="h-9 rounded-full bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
                        >
                            {sendingRequest ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <Send className="h-3.5 w-3.5" />
                            )}
                            {t.requestDialog.send}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Decision dialog */}
            <Dialog
                open={decideModal.open}
                onOpenChange={(open) => setDecideModal((state) => ({ ...state, open }))}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-zinc-200 p-0 shadow-2xl shadow-zinc-950/10 sm:max-w-md">
                    <DialogHeader className="border-b border-zinc-100 px-4 py-5 text-left sm:px-6">
                        <span
                            className={cn(
                                'mb-3 grid h-10 w-10 place-items-center rounded-full',
                                decideModal.action === 'APPROVE'
                                    ? 'bg-emerald-50 text-emerald-600'
                                    : 'bg-amber-50 text-amber-600'
                            )}
                        >
                            {decideModal.action === 'APPROVE' ? (
                                <ThumbsUp className="h-4 w-4" />
                            ) : (
                                <ThumbsDown className="h-4 w-4" />
                            )}
                        </span>
                        <DialogTitle className="text-lg font-bold tracking-tight">
                            {decideModal.action === 'APPROVE'
                                ? t.decideDialog.approveTitle
                                : t.decideDialog.revisionTitle}
                        </DialogTitle>
                        {decideMilestone && (
                            <p className="mt-1 text-xs text-zinc-500">
                                {decideMilestone.title}
                                {decideMilestone.category ? ` · ${decideMilestone.category}` : ''}
                            </p>
                        )}
                    </DialogHeader>
                    <div className="px-4 py-5 sm:px-6">
                        <Label htmlFor="decide-note" className="text-xs font-semibold text-zinc-600">
                            {decideModal.action === 'APPROVE'
                                ? t.decideDialog.approveNote
                                : t.decideDialog.revisionNote}
                        </Label>
                        <Textarea
                            id="decide-note"
                            placeholder={
                                decideModal.action === 'APPROVE'
                                    ? t.decideDialog.approvePlaceholder
                                    : t.decideDialog.revisionPlaceholder
                            }
                            value={decideNote}
                            onChange={(event) => setDecideNote(event.target.value)}
                            className="mt-1.5 min-h-[100px] rounded-xl border-zinc-200 bg-white text-sm shadow-none focus-visible:ring-zinc-950/20"
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-4 sm:px-6">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                setDecideModal({ open: false, milestoneId: null, action: 'APPROVE' })
                            }
                            className="h-9 rounded-full border-zinc-200 bg-white px-4 text-xs font-semibold"
                        >
                            {dict.common.cancel}
                        </Button>
                        <Button
                            type="button"
                            onClick={submitDecide}
                            disabled={loadingDecide}
                            className={cn(
                                'h-9 rounded-full px-4 text-xs font-semibold text-white',
                                decideModal.action === 'APPROVE'
                                    ? 'bg-emerald-600 hover:bg-emerald-700'
                                    : 'bg-zinc-950 hover:bg-zinc-800'
                            )}
                        >
                            {loadingDecide && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {decideModal.action === 'APPROVE'
                                ? t.decideDialog.approve
                                : t.decideDialog.sendRevision}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
