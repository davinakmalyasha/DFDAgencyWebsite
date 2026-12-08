/**
 * Pure helpers for public catalog data. Dependency-free so tests can compile
 * this module on its own.
 */

export interface PromoLike {
    id: number;
    text: string;
    linkUrl?: string | null;
    packageId?: number | null;
    isActive?: boolean;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
}

export interface ArticleLike {
    id: number;
    title: string;
    slug: string;
    isPublished?: boolean;
    publishedAt?: string | Date | null;
    createdAt?: string | Date | null;
}

/** Single fallback number, used only when the settings API omits/fails. */
export const FALLBACK_WHATSAPP_NUMBER = '62895324350359';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isPromo(value: unknown): value is PromoLike {
    return isRecord(value) && typeof value.text === 'string' && typeof value.id === 'number';
}

/**
 * The public endpoint returns a single promo or null. Older cached shapes
 * (an array from the admin route) are tolerated so a deploy transition does
 * not blank the banner.
 */
export function normalizePromo(payload: unknown): PromoLike | null {
    if (Array.isArray(payload)) {
        const active = payload.find((item) => isPromo(item) && item.isActive !== false);
        return isPromo(active) ? active : null;
    }
    if (isPromo(payload) && payload.isActive !== false) return payload;
    return null;
}

/** Keep only genuinely published articles, newest first when dates exist. */
export function publishedArticles<T extends ArticleLike>(articles: T[] | null | undefined): T[] {
    if (!Array.isArray(articles)) return [];
    return articles
        .filter((article) => article && article.isPublished === true)
        .sort((a, b) => {
            const aDate = new Date(a.publishedAt || a.createdAt || 0).getTime();
            const bDate = new Date(b.publishedAt || b.createdAt || 0).getTime();
            return bDate - aDate;
        });
}

/** Only absolute http(s) URLs may reach an href from settings/content. */
export function safeHttpUrl(value: string | null | undefined): string | null {
    const raw = String(value || '').trim();
    if (!raw) return null;
    try {
        const url = new URL(raw);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
        return null;
    }
}

/** Build a wa.me link, returning null when the stored number is unusable. */
export function whatsappHref(number: string | null | undefined, message?: string): string | null {
    const digits = String(number || '').replace(/\D/g, '');
    if (digits.length < 6) return null;
    const query = message ? `?text=${encodeURIComponent(message)}` : '';
    return `https://wa.me/${digits}${query}`;
}

/** Digits-only WhatsApp number: configured value when usable, else fallback. */
export function resolveWhatsappNumber(number: string | null | undefined): string {
    const digits = String(number || '').replace(/\D/g, '');
    return digits.length >= 6 ? digits : FALLBACK_WHATSAPP_NUMBER;
}

/**
 * wa.me href from a (possibly settings-provided) number, falling back to
 * FALLBACK_WHATSAPP_NUMBER. Manual tap-to-chat links stay; only the source
 * of the number is centralized here.
 */
export function resolveWhatsappHref(number: string | null | undefined, message?: string): string {
    return whatsappHref(resolveWhatsappNumber(number), message) as string;
}

/** Fallback used only when the settings request fails or omits a field. */
export const FALLBACK_CONTACT = {
    whatsappNumber: FALLBACK_WHATSAPP_NUMBER,
    email: 'davinyasa06@gmail.com',
    address: 'Jakarta, Indonesia',
    instagramLink: '',
    linkedinLink: 'https://www.linkedin.com/in/davin-yasa-974ba82a1/',
} as const;
