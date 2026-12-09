import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { CalendarDays, FileText, RefreshCw } from 'lucide-react';
import type { Article } from '@dfd/shared';
import { Navbar } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';
import { PublicService } from '@/services/public.service';
import { getDictionary } from '@/i18n/messages';
import { defaultLocale, isLocale, localePath, type Locale } from '@/i18n/config';
import { formatDate } from '@/i18n/format';

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { locale: raw } = await params;
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const dict = getDictionary(locale);
    return {
        title: dict.articles.all,
        description: dict.articles.description,
        alternates: {
            canonical: `/${locale}/articles`,
            languages: {
                en: '/en/articles',
                id: '/id/articles',
                'x-default': '/en/articles',
            },
        },
    };
}

export default async function ArticlesPage({ params }: PageProps) {
    const { locale: raw } = await params;
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const dict = getDictionary(locale);
    const t = dict.articles;

    const [articlesResult, settings] = await Promise.all([
        PublicService.getArticles(50)
            .then((articles) => ({ articles, failed: false }))
            .catch(() => ({ articles: [] as Article[], failed: true })),
        PublicService.getSettingsSafe(),
    ]);
    const { articles, failed } = articlesResult;

    return (
        <main className="min-h-screen bg-zinc-50 font-sans">
            <Navbar />
            <div className="mx-auto w-[90%] max-w-[1200px] pb-24 pt-28 sm:pt-32">
                <header className="max-w-2xl">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                        {t.eyebrow}
                    </span>
                    <h1 className="mt-3 text-4xl font-black tracking-tighter text-zinc-950 sm:text-5xl">
                        {t.all}
                    </h1>
                    <p className="mt-4 text-sm leading-relaxed text-zinc-500 sm:text-base">{t.description}</p>
                </header>

                {failed ? (
                    <div className="mt-12 rounded-3xl border border-rose-200 bg-white px-6 py-14 text-center">
                        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500">
                            <RefreshCw className="h-5 w-5" aria-hidden />
                        </span>
                        <h2 className="mt-4 text-xl font-bold tracking-tight text-zinc-950">
                            {t.unavailableTitle}
                        </h2>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                            {t.unavailableDescription}
                        </p>
                        <Link
                            href={localePath(locale, '/articles')}
                            className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white hover:bg-zinc-800"
                        >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                            {dict.publicErrors.retry}
                        </Link>
                    </div>
                ) : articles.length === 0 ? (
                    <div className="mt-12 rounded-3xl border border-dashed border-zinc-200 bg-white px-6 py-14 text-center">
                        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-zinc-50 text-zinc-400">
                            <FileText className="h-5 w-5" aria-hidden />
                        </span>
                        <h2 className="mt-4 text-xl font-bold tracking-tight text-zinc-950">{t.emptyTitle}</h2>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                            {t.emptyDescription}
                        </p>
                    </div>
                ) : (
                    <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {articles.map((article) => (
                            <article
                                key={article.id}
                                className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-40px_rgba(9,9,11,0.5)]"
                            >
                                {article.thumbnailUrl && (
                                    <Link
                                        href={localePath(locale, `/articles/${article.slug}`)}
                                        className="relative block aspect-[16/10] overflow-hidden bg-zinc-100"
                                    >
                                        <Image
                                            src={article.thumbnailUrl}
                                            alt={article.title}
                                            fill
                                            sizes="(max-width: 768px) 90vw, (max-width: 1200px) 45vw, 380px"
                                            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                        />
                                    </Link>
                                )}
                                <div className="flex flex-1 flex-col p-6">
                                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                                        <CalendarDays className="h-3 w-3" aria-hidden />
                                        <span>
                                            {formatDate(article.publishedAt || article.createdAt, locale, {
                                                day: 'numeric',
                                                month: 'short',
                                                year: 'numeric',
                                            })}
                                        </span>
                                    </div>
                                    <h2 className="mt-3 line-clamp-2 text-xl font-bold tracking-tight text-zinc-950">
                                        <Link
                                            href={localePath(locale, `/articles/${article.slug}`)}
                                            className="transition-colors hover:text-zinc-600"
                                        >
                                            {article.title}
                                        </Link>
                                    </h2>
                                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-zinc-500">
                                        {article.seoDescription ||
                                            article.content.replace(/\s+/g, ' ').slice(0, 180)}
                                    </p>
                                    <Link
                                        href={localePath(locale, `/articles/${article.slug}`)}
                                        className="mt-5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-950 hover:text-zinc-600"
                                    >
                                        {t.read} &rarr;
                                    </Link>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
            <Footer settings={settings} />
        </main>
    );
}
