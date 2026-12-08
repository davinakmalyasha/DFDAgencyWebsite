"use client";

import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";
import { useCurrency } from "@/hooks/useCurrency";
import { useDictionary, useLocale } from "@/i18n/provider";
import { localePath } from "@/i18n/config";
import { useWhatsappNumber } from "@/hooks/use-whatsapp";
import { resolveWhatsappHref } from "@/lib/public-content";

export interface PricingPackage {
    id?: number | string;
    name?: string | null;
    slug?: string | null;
    price: number | string;
    discountPrice?: number | string | null;
    description?: string | null;
    features?: unknown;
}

function featureName(feature: unknown): string {
    if (typeof feature === 'string') return feature;
    if (feature && typeof feature === 'object' && 'name' in feature) {
        const name = (feature as { name?: unknown }).name;
        if (typeof name === 'string') return name;
    }
    return '';
}

export function PricingSection({
    packages = [],
    unavailable = false,
    whatsappNumber,
}: {
    packages?: PricingPackage[];
    /** The public catalog request failed; never pretend the list is empty. */
    unavailable?: boolean;
    whatsappNumber?: string | null;
}) {
    const dict = useDictionary();
    const locale = useLocale();
    const sectionRef = useRef<HTMLElement>(null);
    const { scrollYProgress } = useScroll({
        target: sectionRef,
        offset: ["start end", "start 30%"]
    });

    const router = useRouter();
    const whatsappNumberValue = useWhatsappNumber(whatsappNumber);
    const [loadingId, setLoadingId] = useState<string | null>(null);

    // Animate background from zinc-50 (#fafafa) to near-black (#09090b)
    const backgroundColor = useTransform(scrollYProgress, [0, 1], ["#fafafa", "#09090b"]);
    // Animate header text from black (#09090b) to white (#ffffff)
    const textColor = useTransform(scrollYProgress, [0, 1], ["#09090b", "#ffffff"]);

    const handlePlanSelect = (planSlug: string) => {
        // Custom plans go through the order flow first: it captures the lead
        // (POST /leads) before handing off to a human on WhatsApp, instead of
        // opening a chat with no record.
        setLoadingId(planSlug);
        const target = planSlug || 'custom';
        const next = encodeURIComponent(localePath(locale, `/order?package=${target}`));
        router.push(`${localePath(locale, '/start')}?next=${next}`);
    };

    const displayPackages = packages && packages.length > 0 ? packages : [];

    const { formatPrice } = useCurrency();

    const retry = () => {
        window.location.reload();
    };

    return (
        <motion.section ref={sectionRef} style={{ backgroundColor, color: textColor }} className="py-32 transition-colors duration-300">
            <div className="mx-auto w-[90%] max-w-[1440px]">
                {/* Header */}
                <div className="text-center max-w-2xl mx-auto mb-20">
                    <motion.h2 style={{ color: textColor }} className="text-4xl md:text-5xl font-black tracking-tighter mb-6">
                        {dict.pricing.title}
                    </motion.h2>
                    <p className="text-zinc-500 text-lg leading-relaxed">
                        {dict.pricing.description}
                    </p>
                </div>

                <CurrencyToggle />

                {/* Pricing Cards Container */}
                {unavailable ? (
                    <div className="mx-auto max-w-2xl rounded-3xl border border-zinc-200 bg-white px-6 py-12 text-center text-zinc-950">
                        <h3 className="text-xl font-bold tracking-tight">
                            {dict.publicErrors.packagesUnavailableTitle}
                        </h3>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                            {dict.publicErrors.packagesUnavailableDescription}
                        </p>
                        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                            <button
                                type="button"
                                onClick={retry}
                                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white hover:bg-zinc-800"
                            >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                                {dict.publicErrors.retry}
                            </button>
                            <a
                                href={resolveWhatsappHref(whatsappNumberValue)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-5 text-[13px] font-semibold text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                            >
                                {dict.publicErrors.contact}
                            </a>
                        </div>
                    </div>
                ) : displayPackages.length === 0 ? (
                    <div className="mx-auto max-w-2xl rounded-3xl border border-dashed border-zinc-300 bg-white/90 px-6 py-12 text-center text-zinc-950">
                        <h3 className="text-xl font-bold tracking-tight">{dict.pricing.emptyTitle}</h3>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                            {dict.pricing.emptyDescription}
                        </p>
                    </div>
                ) : (
                <div className="relative">
                    <div className="flex lg:grid lg:grid-cols-4 gap-4 px-4 lg:px-0 overflow-x-auto lg:overflow-visible snap-x snap-mandatory scrollbar-hide pb-12 lg:pb-0">
                        {displayPackages.map((plan, i) => {
                            const finalPrice = plan.discountPrice ? plan.discountPrice : plan.price;
                            const isCustom = plan.slug === 'custom' || finalPrice === 0 || finalPrice === '0' || finalPrice === null;
                            const isFeatured = i === 2 || plan.slug === 'ecosystem'; // Highlight the 3rd or specific plan
                            const badge = dict.pricing.commercialChoice;
                            const buttonText = isCustom ? dict.pricing.contactUs : dict.pricing.startProject;
                            const slug = String(plan.slug || '');
                            const localizedName =
                                dict.pricing.packageNames[slug as keyof typeof dict.pricing.packageNames] ||
                                String(plan.name);
                            const localizedDescription =
                                dict.pricing.packageDescriptions[
                                    slug as keyof typeof dict.pricing.packageDescriptions
                                ] ||
                                (plan.description as string) ||
                                dict.pricing.defaultDescription;

                            return (
                            <div
                                key={plan.id || i}
                                className={`flex-shrink-0 w-[85vw] sm:w-[45vw] lg:w-auto snap-center relative bg-white text-zinc-950 rounded-2xl p-6 md:p-8 flex flex-col ${isFeatured ? "lg:scale-105 shadow-2xl z-10 border-4 border-zinc-200" : "scale-100 opacity-90 hover:opacity-100 border border-zinc-100"
                                    } transition-all duration-300`}
                            >
                                {isFeatured && (
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-zinc-950 text-white px-4 py-1 rounded-full text-[10px] font-black tracking-widest uppercase shadow-md">
                                        {badge}
                                    </div>
                                )}

                                <h3 className="text-xs font-bold tracking-widest uppercase text-zinc-500 mb-6">
                                    {localizedName}
                                </h3>

                                <div className="flex items-baseline gap-1">
                                    <span className="text-4xl font-black tracking-tighter">
                                        {isCustom ? dict.pricing.custom : formatPrice(finalPrice)}
                                    </span>
                                </div>
                                
                                {plan.discountPrice && plan.price !== plan.discountPrice && !isCustom && (
                                    <div className="flex items-baseline gap-1 mb-6">
                                        <span className="text-sm font-bold tracking-tighter line-through text-zinc-500">
                                            {formatPrice(plan.price)}
                                        </span>
                                        <span className="text-green-600 text-xs font-bold tracking-widest uppercase ml-1">{dict.pricing.discount}</span>
                                    </div>
                                )}
                                {!plan.discountPrice && !isCustom && (
                                    <div className="h-6 mb-6"></div> // Spacer to keep heights aligned
                                )}

                                <p className="text-sm text-zinc-600 mb-8 h-10">
                                    {localizedDescription}
                                </p>

                                <div className="flex flex-col gap-4 mb-10 mt-auto">
                                    {(Array.isArray(plan.features) ? plan.features : []).map((feature, j) => {
                                        const featureText = featureName(feature);
                                        if (!featureText) return null;
                                        const localizedFeature =
                                            dict.pricing.featureLabels[
                                                featureText as keyof typeof dict.pricing.featureLabels
                                            ] || featureText;
                                        return (
                                        <div key={j} className="flex items-start gap-3">
                                            <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${isFeatured ? "text-zinc-950" : "text-zinc-500"}`} />
                                            <span className="text-sm font-medium text-zinc-700 leading-tight">{localizedFeature}</span>
                                        </div>
                                    )})}
                                </div>

                                <button
                                    onClick={() => handlePlanSelect(slug)}
                                    disabled={loadingId !== null}
                                    className={`w-full py-4 rounded-xl font-bold transition-all duration-300 flex items-center justify-center gap-2 ${isFeatured
                                        ? "bg-zinc-950 text-white hover:bg-zinc-800 hover:scale-105 shadow-xl"
                                        : "bg-white text-zinc-950 border-2 border-zinc-200 hover:border-zinc-900 hover:bg-zinc-50"
                                        } ${loadingId !== null ? "opacity-50 cursor-not-allowed" : ""}`}
                                >
                                    {loadingId === slug ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            {dict.pricing.processing}
                                        </>
                                    ) : buttonText}
                                </button>
                            </div>
                            );
                        })}
                    </div>
                </div>
                )}
            </div>
        </motion.section>
    );
}
