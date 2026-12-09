import api from '@/lib/axios';
import { SERVER_API_BASE } from '@/lib/api-base';
import type { Article, Package, Project, Promo, SiteSettings } from '@dfd/shared';
import { normalizePromo, publishedArticles } from '@/lib/public-content';

/** A public read failed with a non-2xx response. */
export class PublicApiError extends Error {
    status: number;

    constructor(endpoint: string, status: number) {
        super(`Failed to fetch ${endpoint} (${status})`);
        this.name = 'PublicApiError';
        this.status = status;
    }
}

async function fetchWithCache<T>(
    endpoint: string,
    options?: { tags?: string[]; revalidate?: number }
): Promise<T> {
    const res = await fetch(`${SERVER_API_BASE}${endpoint}`, {
        next: {
            revalidate: options?.revalidate ?? 3600,
            tags: options?.tags,
        },
        headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new PublicApiError(endpoint, res.status);
    const json = await res.json();
    return json.data as T;
}

function newIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export interface CreateOrderPayload {
    packageId: number;
    name: string;
    whatsapp: string;
    businessName?: string | null;
    briefData?: Record<string, unknown>;
    agreedToTerms: true;
}

export interface CreateOrderResponse {
    success: boolean;
    message: string;
    data: {
        id: string;
        isDuplicate?: boolean;
    } | null;
    error: string | null;
}

export const PublicService = {
    getPackages: async (revalidate = 3600): Promise<Package[]> => {
        const packages = await fetchWithCache<Package[] | null>('/packages', {
            tags: ['public-packages'],
            revalidate,
        });
        return Array.isArray(packages) ? packages : [];
    },
    getProjects: async (limit = 100): Promise<Project[]> => {
        const projects = await fetchWithCache<Project[] | null>(`/projects?limit=${limit}`, {
            tags: ['public-projects'],
        });
        return Array.isArray(projects) ? projects : [];
    },
    getProject: async (slug: string): Promise<Project | null> => {
        try {
            return await fetchWithCache<Project>(
                `/projects/${encodeURIComponent(slug)}`,
                { tags: [`public-project-${slug}`] }
            );
        } catch (error) {
            if (error instanceof PublicApiError && error.status === 404) return null;
            throw error;
        }
    },
    /** The backend returns one active promo (or null), not a list. */
    getPromos: async (): Promise<Promo | null> => {
        const promo = await fetchWithCache<Promo | Promo[] | null>('/promos/active', {
            tags: ['public-promo'],
            revalidate: 300,
        });
        return normalizePromo(promo) as Promo | null;
    },
    /** The public route hides drafts; we still filter defensively. */
    getArticles: async (limit = 50): Promise<Article[]> => {
        const articles = await fetchWithCache<Article[] | null>(`/articles?limit=${limit}`, {
            tags: ['public-articles'],
        });
        return publishedArticles(articles ?? []) as Article[];
    },
    getArticle: async (slug: string): Promise<Article | null> => {
        try {
            return await fetchWithCache<Article>(
                `/articles/${encodeURIComponent(slug)}`,
                { tags: [`public-article-${slug}`] }
            );
        } catch (error) {
            if (error instanceof PublicApiError && error.status === 404) return null;
            throw error;
        }
    },
    getSettings: async (): Promise<SiteSettings> => {
        return fetchWithCache<SiteSettings>('/settings', {
            tags: ['public-settings'],
            revalidate: 60,
        });
    },
    /** Settings must never be able to take down a public page. */
    getSettingsSafe: async (): Promise<SiteSettings | null> => {
        try {
            return await PublicService.getSettings();
        } catch {
            return null;
        }
    },
    /**
     * `idempotencyKey` belongs to one submission attempt (same contract as
     * createOrder): reuse it when retrying the same lead payload so a flaky
     * network cannot create duplicates.
     */
    createLead: async (data: Record<string, unknown>, idempotencyKey?: string) => {
        const res = await api.post('/leads', data, {
            headers: {
                'Idempotency-Key': idempotencyKey?.trim() || newIdempotencyKey(),
            },
        });
        return res.data;
    },
    /**
     * `idempotencyKey` belongs to one submission attempt: reuse it when
     * retrying the same order, generate a new one when the order changes.
     */
    createOrder: async (
        data: CreateOrderPayload,
        idempotencyKey?: string
    ): Promise<CreateOrderResponse> => {
        const res = await api.post('/orders', data, {
            headers: {
                'Idempotency-Key': idempotencyKey?.trim() || newIdempotencyKey(),
            },
        });
        return res.data;
    },
};
