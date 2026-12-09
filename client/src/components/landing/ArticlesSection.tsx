import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, CalendarDays } from "lucide-react";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/messages";
import { interpolate } from "@/i18n/interpolate";
import { formatDate } from "@/i18n/format";
import type { Article } from "@dfd/shared";

// Server component: no interactivity — locale and copy arrive as props from
// the (server) home page, keeping this section out of the client bundle.
export function ArticlesSection({
    articles,
    locale,
    text: t,
}: {
    articles: Article[];
    locale: Locale;
    text: Dictionary["articles"];
}) {
    if (articles.length === 0) return null;

    return (
        <section className="border-b border-zinc-200/50 bg-white py-24 sm:py-32">
            <div className="mx-auto w-[90%] max-w-[1440px]">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <span className="mb-4 block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                            {t.eyebrow}
                        </span>
                        <h2 className="text-4xl font-black tracking-tighter text-zinc-950 sm:text-5xl">
                            {t.title}
                        </h2>
                        <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-500 sm:text-base">
                            {t.description}
                        </p>
                    </div>
                    <Link
                        href={localePath(locale, '/articles')}
                        className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-950 underline-offset-4 hover:underline"
                    >
                        {t.all}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                </div>

                <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {articles.slice(0, 3).map((article) => (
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
                                        sizes="(max-width: 768px) 90vw, (max-width: 1200px) 45vw, 420px"
                                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                    />
                                </Link>
                            )}
                            <div className="flex flex-1 flex-col p-6">
                                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
                                    <CalendarDays className="h-3 w-3" aria-hidden />
                                    <span>
                                        {interpolate(t.published, {
                                            date: formatDate(
                                                article.publishedAt || article.createdAt,
                                                locale,
                                                { day: 'numeric', month: 'short', year: 'numeric' }
                                            ),
                                        })}
                                    </span>
                                </div>
                                <h3 className="mt-3 line-clamp-2 text-xl font-bold tracking-tight text-zinc-950">
                                    <Link
                                        href={localePath(locale, `/articles/${article.slug}`)}
                                        className="transition-colors hover:text-zinc-600"
                                    >
                                        {article.title}
                                    </Link>
                                </h3>
                                <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-zinc-500">
                                    {article.seoDescription || article.content.replace(/\s+/g, ' ').slice(0, 180)}
                                </p>
                                <Link
                                    href={localePath(locale, `/articles/${article.slug}`)}
                                    className="mt-5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-950"
                                >
                                    {t.read}
                                    <ArrowUpRight className="h-3 w-3" aria-hidden />
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
