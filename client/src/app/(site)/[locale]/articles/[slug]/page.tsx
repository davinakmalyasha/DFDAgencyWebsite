import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Eye, RefreshCw } from 'lucide-react';
import type { Article } from '@dfd/shared';
import { Navbar } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';
import { ShareButtons } from '@/components/landing/ShareButtons';
import { PublicService } from '@/services/public.service';
import { getDictionary } from '@/i18n/messages';
import { defaultLocale, isLocale, localePath, type Locale } from '@/i18n/config';
import { formatDate } from '@/i18n/format';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

type PageProps = { params: Promise<{ locale: string; slug: string }> };

async function loadArticle(slug: string): Promise<{ article: Article | null; failed: boolean }> {
    try {
        return { article: await PublicService.getArticle(slug), failed: false };
    } catch {
        return { article: null, failed: true };
    }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { locale: raw, slug } = await params;
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const dict = getDictionary(locale);
    try {
        const article = await PublicService.getArticle(slug);
        if (!article) return { title: dict.articles.notFoundTitle };
        const description =
            article.seoDescription || article.content.replace(/\s+/g, ' ').slice(0, 160);
        return {
            title: article.seoTitle || article.title,
            description,
            alternates: {
                canonical: `/${locale}/articles/${slug}`,
                languages: {
                    en: `/en/articles/${slug}`,
                    id: `/id/articles/${slug}`,
                    'x-default': `/en/articles/${slug}`,
                },
            },
            openGraph: {
                title: article.seoTitle || article.title,
                description,
                type: 'article',
                images: article.thumbnailUrl ? [article.thumbnailUrl] : [],
            },
        };
    } catch {
        return { title: dict.articles.notFoundTitle };
    }
}

export default async function ArticlePage({ params }: PageProps) {
    const { locale: raw, slug } = await params;
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const dict = getDictionary(locale);
    const t = dict.articles;

    const [{ article, failed }, settings] = await Promise.all([
        loadArticle(slug),
        PublicService.getSettingsSafe(),
    ]);

    if (!article && !failed) notFound();

    if (!article) {
        return (
            <main className="min-h-screen bg-zinc-50 font-sans">
                <Navbar />
                <div className="mx-auto w-[90%] max-w-3xl pb-24 pt-28 sm:pt-32">
                    <Link
                        href={localePath(locale, '/articles')}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500 hover:text-zinc-950"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                        {t.back}
                    </Link>
                    <div className="mt-8 rounded-3xl border border-rose-200 bg-white px-6 py-14 text-center">
                        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500">
                            <RefreshCw className="h-5 w-5" aria-hidden />
                        </span>
                        <h1 className="mt-4 text-2xl font-black tracking-tight text-zinc-950">
                            {t.unavailableTitle}
                        </h1>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                            {t.unavailableDescription}
                        </p>
                        <Link
                            href={localePath(locale, `/articles/${slug}`)}
                            className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white hover:bg-zinc-800"
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                            {dict.publicErrors.retry}
                        </Link>
                    </div>
                </div>
                <Footer settings={settings} />
            </main>
        );
    }

    const shareUrl = `${SITE_URL}${localePath(locale, `/articles/${article.slug}`)}`;
    const shareText = article.title;
    const publishedAt = article.publishedAt || article.createdAt;

    return (
        <main className="min-h-screen bg-zinc-50 font-sans">
            <Navbar />
            <article className="mx-auto w-[90%] max-w-3xl pb-24 pt-28 sm:pt-32">
                <Link
                    href={localePath(locale, '/articles')}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500 hover:text-zinc-950"
                >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                    {t.back}
                </Link>

                <header className="mt-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                        <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3 w-3" aria-hidden />
                            {formatDate(publishedAt, locale, {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                            })}
                        </span>
                        {typeof article.views === 'number' && (
                            <span className="inline-flex items-center gap-1.5">
                                <Eye className="h-3 w-3" aria-hidden />
                                {article.views}
                            </span>
                        )}
                    </div>
                    <h1 className="mt-4 text-3xl font-black tracking-tighter text-zinc-950 sm:text-5xl">
                        {article.title}
                    </h1>
                    {article.seoDescription && (
                        <p className="mt-4 text-base leading-relaxed text-zinc-500">
                            {article.seoDescription}
                        </p>
                    )}
                </header>

                {article.thumbnailUrl && (
                    <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-3xl border border-zinc-200 bg-zinc-100">
                        <Image
                            src={article.thumbnailUrl}
                            alt={article.title}
                            fill
                            sizes="(max-width: 768px) 90vw, 768px"
                            className="object-cover"
                            priority
                        />
                    </div>
                )}

                <div className="mt-10 whitespace-pre-wrap text-[15px] leading-relaxed text-zinc-700">
                    {article.content}
                </div>

                {Array.isArray(article.tags) && article.tags.length > 0 && (
                    <div className="mt-10 flex flex-wrap gap-2">
                        {article.tags.map((tag) => (
                            <span
                                key={tag}
                                className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500"
                            >
                                {tag}
                            </span>
                        ))}
                    </div>
                )}

                <div className="mt-10 rounded-3xl border border-zinc-200 bg-white p-5">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                        {dict.project.share}
                    </p>
                    <div className="mt-3">
                        <ShareButtons
                            url={shareUrl}
                            text={shareText}
                            whatsappPhone={settings?.whatsappNumber}
                        />
                    </div>
                </div>
            </article>
            <Footer settings={settings} />
        </main>
    );
}
