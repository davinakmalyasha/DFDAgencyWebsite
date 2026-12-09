import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { localePath, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/messages";
import { safeHttpUrl } from "@/lib/public-content";
import type { Promo } from "@dfd/shared";

function isExternal(href: string) {
    return /^https?:\/\//i.test(href);
}

// Server component: no interactivity — locale and copy arrive as props from
// the (server) home page, keeping this section out of the client bundle.
export function PromoBanner({
    promo,
    locale,
    text,
}: {
    promo: Promo | null;
    locale: Locale;
    text: Dictionary["promo"];
}) {
    if (!promo || !promo.text.trim()) return null;

    const rawLink = promo.linkUrl?.trim() || "";
    const internalLink =
        rawLink.startsWith("/") && !rawLink.startsWith("//") ? rawLink : null;
    const href =
        safeHttpUrl(rawLink) ||
        internalLink ||
        (promo.packageId ? localePath(locale, `/order?package=${promo.packageId}`) : null);

    const body = (
        <>
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
            <span className="min-w-0 text-left text-sm font-medium text-white">{promo.text}</span>
            {href && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
                    {text.cta}
                    <ArrowUpRight className="h-3 w-3" aria-hidden />
                </span>
            )}
        </>
    );

    return (
        <section aria-label={text.label} className="bg-zinc-950 px-4 py-3 text-white">
            <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                <span className="rounded-full border border-white/20 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] text-zinc-300">
                    {text.label}
                </span>
                {href ? (
                    isExternal(href) ? (
                        <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1.5 hover:underline"
                        >
                            {body}
                        </a>
                    ) : (
                        <Link
                            href={href}
                            className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1.5 hover:underline"
                        >
                            {body}
                        </Link>
                    )
                ) : (
                    <span className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1.5">{body}</span>
                )}
            </div>
        </section>
    );
}
