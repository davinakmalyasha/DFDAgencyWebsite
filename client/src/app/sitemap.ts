import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { PublicService } from '@/services/public.service';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const pages = [
        { path: '', priority: 1, changeFrequency: 'weekly' as const },
        { path: '/articles', priority: 0.7, changeFrequency: 'weekly' as const },
        { path: '/terms', priority: 0.3, changeFrequency: 'yearly' as const },
        { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' as const },
    ];

    const entries: MetadataRoute.Sitemap = pages.flatMap((page) =>
        (['en', 'id'] as const).map((locale) => ({
            url: `${SITE_URL}/${locale}${page.path}`,
            changeFrequency: page.changeFrequency,
            priority: page.priority,
            alternates: {
                languages: {
                    en: `${SITE_URL}/en${page.path}`,
                    id: `${SITE_URL}/id${page.path}`,
                },
            },
        }))
    );

    // Dynamic detail pages. Resilient by design: if the public API is down,
    // the sitemap falls back to the static entries above.
    const [articlesResult, projectsResult] = await Promise.allSettled([
        PublicService.getArticles(100),
        PublicService.getProjects(100),
    ]);

    const localized = (
        path: string,
        priority: number,
        changeFrequency: 'weekly' | 'monthly',
        updatedAt?: string | Date | null
    ) => {
        const parsed = updatedAt ? new Date(updatedAt) : null;
        const lastModified = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
        return (['en', 'id'] as const).map((locale) => ({
            url: `${SITE_URL}/${locale}${path}`,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency,
            priority,
            alternates: {
                languages: {
                    en: `${SITE_URL}/en${path}`,
                    id: `${SITE_URL}/id${path}`,
                },
            },
        }));
    };

    if (articlesResult.status === 'fulfilled') {
        for (const article of articlesResult.value) {
            if (article.slug) {
                entries.push(...localized(`/articles/${article.slug}`, 0.6, 'monthly', article.updatedAt));
            }
        }
    }

    if (projectsResult.status === 'fulfilled') {
        for (const project of projectsResult.value) {
            if (project.slug) {
                entries.push(...localized(`/p/${project.slug}`, 0.6, 'monthly', project.updatedAt));
            }
        }
    }

    return entries;
}
