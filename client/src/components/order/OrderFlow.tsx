"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { PackageCard } from "./PackageCard";
import { OrderSummary } from "./OrderSummary";
import { PublicService } from "@/services/public.service";
import { CurrencyToggle } from "@/components/ui/CurrencyToggle";
import { TurnstileWidget, turnstileEnabled } from "@/components/forms/TurnstileWidget";
import { useSession } from "@/components/providers/SessionProvider";
import { useDictionary, useLocale } from "@/i18n/provider";
import { localePath } from "@/i18n/config";
import { getResponseMessage } from "@/lib/utils";
import {
    resolveSubmissionKey,
    submissionFingerprint,
    type SubmissionKeyState,
} from "@/lib/portal-rules";
import { toast } from "sonner";
import { useWhatsappNumber } from "@/hooks/use-whatsapp";
import { resolveWhatsappHref } from "@/lib/public-content";

// ─── Types ──────────────────────────────────────────────────────────────

interface PackageData {
    id: number;
    name: string;
    slug: string;
    price: number | string;
    discountPrice?: number | string | null;
    features: string[];
    isActive: boolean;
    description?: string;
}

interface FormState {
    packageId: number | null;
    name: string;
    countryCode: string;
    whatsapp: string;
    businessName: string;
    briefDescription: string;
    agreedToTerms: boolean;
}

const COUNTRY_CODES = [
    { code: "+62", label: "🇮🇩 +62", country: "Indonesia" },
    { code: "+60", label: "🇲🇾 +60", country: "Malaysia" },
    { code: "+65", label: "🇸🇬 +65", country: "Singapore" },
    { code: "+1", label: "🇺🇸 +1", country: "USA" },
    { code: "+44", label: "🇬🇧 +44", country: "UK" },
    { code: "+61", label: "🇦🇺 +61", country: "Australia" },
    { code: "+81", label: "🇯🇵 +81", country: "Japan" },
    { code: "+82", label: "🇰🇷 +82", country: "South Korea" },
    { code: "+91", label: "🇮🇳 +91", country: "India" },
] as const;

interface FormErrors {
    name?: string;
    whatsapp?: string;
    briefDescription?: string;
    agreedToTerms?: string;
}

interface OrderFlowProps {
    packages: PackageData[];
    /** The public catalog request failed; explain instead of showing an empty list. */
    packagesUnavailable?: boolean;
}

function newIdempotencyKey(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// ─── Stepper Steps ──────────────────────────────────────────────────────

const STEP_META = [
    { id: 1, shortLabel: "01", key: 0 },
    { id: 2, shortLabel: "02", key: 1 },
    { id: 3, shortLabel: "03", key: 2 },
] as const;

const slideVariants = {
    enter: (direction: number) => ({
        x: direction > 0 ? 80 : -80,
        opacity: 0,
    }),
    center: { x: 0, opacity: 1 },
    exit: (direction: number) => ({
        x: direction < 0 ? 80 : -80,
        opacity: 0,
    }),
};

// ─── Component ──────────────────────────────────────────────────────────

export function OrderFlow({ packages, packagesUnavailable = false }: OrderFlowProps) {
    const dict = useDictionary();
    const locale = useLocale();
    const t = dict.order;
    const searchParams = useSearchParams();
    const preselectedParam = searchParams.get("package");
    const preselectedPkg = useMemo(
        () => packages.find((p) => String(p.id) === preselectedParam || p.slug === preselectedParam),
        [packages, preselectedParam]
    );
    const preselectedId = preselectedPkg?.id ?? null;
    const { user } = useSession();
    const waNumber = useWhatsappNumber();

    const [step, setStep] = useState(1);
    const [direction, setDirection] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<FormErrors>({});
    const [shouldShake, setShouldShake] = useState(false);
    // A ref guards double-clicks that land before React re-renders the
    // disabled button, and the submission key survives retries.
    const inFlightRef = useRef(false);
    const submissionKeyRef = useRef<SubmissionKeyState | null>(null);
    // Lead bot signals: honeypot value, form-mount time, Turnstile token.
    const honeypotRef = useRef<HTMLInputElement | null>(null);
    const formStartedAtRef = useRef(0);
    useEffect(() => {
        if (!formStartedAtRef.current) formStartedAtRef.current = Date.now();
    }, []);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileEpoch, setTurnstileEpoch] = useState(0);

    const [form, setForm] = useState<FormState>({
        packageId: preselectedId,
        name: "",
        countryCode: "+62",
        whatsapp: "",
        businessName: "",
        briefDescription: "",
        agreedToTerms: false,
    });

    // Signed-in clients get a head start; the server still owns identity.
    // Adjusting state during render (guarded by a flag) is the documented
    // alternative to syncing it from an effect.
    const [hasSyncedUser, setHasSyncedUser] = useState(false);
    if (user && !hasSyncedUser) {
        setHasSyncedUser(true);
        if (!form.name) {
            setForm((prev) => (prev.name ? prev : { ...prev, name: user.username.replace(/_/g, ' ') }));
        }
    }

    // Auto-advance to step 2 if package was preselected via query param
    const initialStep = preselectedId ? 2 : 1;
    const [hasAutoAdvanced, setHasAutoAdvanced] = useState(false);
    if (initialStep === 2 && !hasAutoAdvanced && form.packageId) {
        setStep(2);
        setDirection(1);
        setHasAutoAdvanced(true);
    }

    const selectedPackage = useMemo(() => {
        const found = packages.find((p) => p.id === form.packageId);
        if (found) return found;
        if (form.packageId === 9999) {
            return {
                id: 9999,
                name: dict.pricing.customPlanName,
                slug: "custom",
                price: 0,
                discountPrice: null,
                features: [],
                description: dict.pricing.customPlanDescription,
            };
        }
        return undefined;
    }, [packages, form.packageId, dict.pricing.customPlanDescription, dict.pricing.customPlanName]);

    const updateField = useCallback(
        <K extends keyof FormState>(key: K, value: FormState[K]) => {
            setForm((prev) => ({ ...prev, [key]: value }));
            // Clear error on edit
            if (key in errors) {
                setErrors((prev) => ({ ...prev, [key]: undefined }));
            }
        },
        [errors]
    );

    // ─── Validation ─────────────────────────────────────────────────────

    const validateStep2 = useCallback((): boolean => {
        const newErrors: FormErrors = {};
        const name = form.name.trim();
        const brief = form.briefDescription.trim();

        if (!name || name.length < 2) {
            newErrors.name = t.errors.name;
        } else if (name.length > 120) {
            newErrors.name = t.errors.nameLong;
        }

        const localNumber = form.whatsapp.replace(/^0+/, "");
        if (!localNumber || !/^\d{6,15}$/.test(localNumber)) {
            newErrors.whatsapp = t.errors.whatsapp;
        }

        if (!brief || brief.length < 10) {
            newErrors.briefDescription = t.errors.brief;
        } else if (brief.length > 5000) {
            newErrors.briefDescription = t.errors.briefLong;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    }, [form.name, form.whatsapp, form.briefDescription, t.errors]);

    // ─── Submit ─────────────────────────────────────────────────────────

    const packageName = useCallback(
        (pkg: { slug: string; name: string } | undefined) =>
            pkg
                ? dict.pricing.packageNames[pkg.slug as keyof typeof dict.pricing.packageNames] || pkg.name
                : '',
        [dict]
    );

    const handleSubmit = useCallback(async () => {
        if (inFlightRef.current) return;
        if (!form.agreedToTerms) {
            setErrors({ agreedToTerms: t.errors.terms });
            return;
        }
        if (!form.packageId) return;

        if (!validateStep2()) {
            setShouldShake(true);
            setTimeout(() => setShouldShake(false), 500);
            return;
        }

        inFlightRef.current = true;
        setIsSubmitting(true);
        try {
            const name = form.name.trim();
            const brief = form.briefDescription.trim();
            const fullWhatsapp = form.countryCode + form.whatsapp.replace(/^0+/, "");
            const priceMatch = Number(selectedPackage?.discountPrice || selectedPackage?.price);
            const isCustom = priceMatch === 0;
            const localizedName = packageName(selectedPackage);

            // Custom work is a WhatsApp consultation, not a checkout. Capture
            // the lead for the CRM and hand the visitor to a human.
            if (isCustom) {
                if (turnstileEnabled && !turnstileToken) throw new Error(t.errors.captcha);
                // Same retry contract as orders: one key per payload fingerprint.
                const leadFingerprint = submissionFingerprint([
                    "lead",
                    name,
                    fullWhatsapp,
                    form.businessName.trim(),
                    brief,
                ]);
                const leadSubmission = resolveSubmissionKey(
                    submissionKeyRef.current,
                    leadFingerprint,
                    newIdempotencyKey
                );
                submissionKeyRef.current = leadSubmission;
                const lead = await PublicService.createLead({
                    name,
                    whatsapp: fullWhatsapp,
                    businessName: form.businessName.trim() || null,
                    message: brief,
                    website: honeypotRef.current?.value ?? "",
                    startedAt: formStartedAtRef.current,
                    ...(turnstileEnabled ? { turnstileToken } : {}),
                }, leadSubmission.key);
                if (!lead?.success) throw new Error(t.errors.inquiry);
                submissionKeyRef.current = null;
                setTurnstileToken("");
                setTurnstileEpoch((n) => n + 1);
                formStartedAtRef.current = Date.now();
                const message = `*CUSTOM PROJECT INQUIRY* 🤝\n\n*Package:* ${localizedName}\n*Client:* ${name}\n*WA:* ${fullWhatsapp}\n*Company:* ${form.businessName || "-"}\n\n*Brief:* ${brief}\n\nI would like to consult directly regarding a custom quote for my project.`;
                window.open(resolveWhatsappHref(waNumber, message), "_blank");
                toast.success(t.customInquirySent);
                return;
            }

            // Reuse the key while this exact payload is being retried. Editing
            // any field changes the fingerprint and becomes a new order.
            const fingerprint = submissionFingerprint([
                form.packageId,
                name,
                fullWhatsapp,
                form.businessName.trim(),
                brief,
            ]);
            const submission = resolveSubmissionKey(
                submissionKeyRef.current,
                fingerprint,
                newIdempotencyKey
            );
            submissionKeyRef.current = submission;

            const res = await PublicService.createOrder(
                {
                    packageId: form.packageId,
                    name,
                    whatsapp: fullWhatsapp,
                    businessName: form.businessName.trim() || null,
                    briefData: {
                        description: brief,
                    },
                    agreedToTerms: true as const,
                },
                submission.key
            );

            if (res.success && res.data) {
                submissionKeyRef.current = null;
                const portal = `${window.location.origin}${localePath(locale, '/client/dashboard')}`;
                const message = `*NEW PROJECT ORDER* 🚀\n\n*Package:* ${localizedName}\n*Client:* ${name}\n*WA:* ${fullWhatsapp}\n*Company:* ${form.businessName || "-"}\n\n*Brief:* ${brief}\n\n*Order ID:* ${res.data.id}\n*Portal:* ${portal}\n\nI am ready to proceed with payment.`;
                window.open(resolveWhatsappHref(waNumber, message), "_blank");
                window.setTimeout(() => {
                    if (res.data?.id) {
                        window.location.href = localePath(locale, `/order/success/${res.data.id}`);
                    }
                }, 500);
            } else {
                throw new Error(t.errors.order);
            }
        } catch (error: unknown) {
            const message =
                getResponseMessage(error) ||
                (error instanceof Error ? error.message : t.errors.general);
            toast.error(message);
        } finally {
            inFlightRef.current = false;
            setIsSubmitting(false);
        }
    }, [form, selectedPackage, validateStep2, t, locale, packageName, waNumber, turnstileToken]);

    // ─── Navigation ─────────────────────────────────────────────────────

    const goNext = useCallback(() => {
        if (isSubmitting || inFlightRef.current) return;
        if (step === 1 && !form.packageId) return;
        if (step === 2 && !validateStep2()) {
            setShouldShake(true);
            setTimeout(() => setShouldShake(false), 500);
            return;
        }
        if (step === 3) {
            if (!form.agreedToTerms) {
                setErrors({ agreedToTerms: t.errors.terms });
                return;
            }
            handleSubmit();
            return;
        }

        setDirection(1);
        setStep((s) => Math.min(s + 1, 3));
    }, [step, form.packageId, validateStep2, form.agreedToTerms, handleSubmit, isSubmitting, t.errors.terms]);

    const goBack = useCallback(() => {
        if (isSubmitting) return;
        setDirection(-1);
        setStep((s) => Math.max(s - 1, 1));
    }, [isSubmitting]);

    // ─── Render ─────────────────────────────────────────────────────────

    return (
        <div className="min-h-screen bg-zinc-50">
            {/* Header */}
            <div className="fixed top-0 left-0 right-0 z-50 bg-zinc-50/80 backdrop-blur-xl border-b border-zinc-200">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
                    {step === 1 ? (
                        <a href={localePath(locale, '/')} className="flex items-center gap-2 text-sm font-bold tracking-[0.15em] uppercase text-zinc-950 hover:text-zinc-600 transition-colors">
                            <ArrowLeft className="w-4 h-4" />
                            {dict.common.home}
                        </a>
                    ) : (
                        <button
                            onClick={goBack}
                            className="flex items-center gap-2 text-sm font-bold tracking-[0.15em] uppercase text-zinc-950 hover:text-zinc-600 transition-colors cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            {t.back}
                        </button>
                    )}

                    {/* Stepper Indicator */}
                    <div className="flex items-center gap-2">
                        {STEP_META.map((s, i) => (
                            <div key={s.id} className="flex items-center gap-2">
                                <div className={`flex items-center gap-2 rounded-full px-2 py-1.5 text-xs font-bold tracking-wider transition-all duration-300 sm:px-3 ${step >= s.id
                                    ? "bg-zinc-950 text-white"
                                    : "bg-zinc-200 text-zinc-500"
                                    }`}>
                                    <span>{s.shortLabel}</span>
                                    <span className="hidden sm:inline">{t.steps[s.key]}</span>
                                </div>
                                {i < STEP_META.length - 1 && (
                                    <div className={`w-8 h-0.5 transition-colors duration-300 ${step > s.id ? "bg-zinc-950" : "bg-zinc-200"
                                        }`} />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="px-4 pb-24 pt-24 sm:px-6 sm:pt-20">
                <div className="max-w-5xl mx-auto">
                    <AnimatePresence mode="wait" custom={direction}>
                        {step === 1 && (
                            <StepWrapper key="step1" direction={direction}>
                                <StepHeader
                                    title={t.choosePackageTitle}
                                    subtitle={t.choosePackageSubtitle}
                                />
                                <CurrencyToggle />
                                {packagesUnavailable && (
                                    <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-rose-200 bg-white p-5 text-center">
                                        <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-rose-50 text-rose-500">
                                            <AlertCircle className="h-5 w-5" aria-hidden />
                                        </span>
                                        <h2 className="mt-3 text-base font-bold tracking-tight text-zinc-950">
                                            {dict.publicErrors.packagesUnavailableTitle}
                                        </h2>
                                        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-zinc-500">
                                            {dict.publicErrors.packagesUnavailableDescription}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => window.location.reload()}
                                            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                                            {dict.publicErrors.retry}
                                        </button>
                                    </div>
                                )}
                                {!packagesUnavailable && packages.length === 0 && (
                                    <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-center">
                                        <h2 className="text-base font-bold tracking-tight text-zinc-950">
                                            {dict.pricing.emptyTitle}
                                        </h2>
                                        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-zinc-500">
                                            {dict.pricing.emptyDescription}
                                        </p>
                                    </div>
                                )}
                                <div className="space-y-4 mt-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {packages.filter(p => Number(p.discountPrice || p.price) > 0).map((pkg) => (
                                            <PackageCard
                                                key={pkg.id}
                                                pkg={pkg}
                                                isSelected={form.packageId === pkg.id}
                                                onSelect={(id) => updateField("packageId", id)}
                                            />
                                        ))}
                                    </div>

                                    {/* Elevated Bespoke Option (Database Driven or Static Fallback) */}
                                    {(() => {
                                        const dbCustom = packages.find(p => Number(p.discountPrice || p.price) === 0 || p.slug === 'custom');
                                        const pkg = dbCustom || {
                                            id: 9999,
                                            name: dict.pricing.customPlanName,
                                            slug: "custom",
                                            price: 0,
                                            discountPrice: null,
                                            features: [],
                                            description: dict.pricing.customPlanDescription
                                        };
                                        const customName =
                                            dict.pricing.packageNames[pkg.slug as keyof typeof dict.pricing.packageNames] ||
                                            pkg.name;
                                        const customDescription =
                                            dict.pricing.packageDescriptions[
                                                pkg.slug as keyof typeof dict.pricing.packageDescriptions
                                            ] ||
                                            pkg.description ||
                                            dict.pricing.customPlanDescription;

                                        return (
                                            <motion.button
                                                key={pkg.id}
                                                type="button"
                                                onClick={() => updateField("packageId", pkg.id)}
                                                whileHover={{ y: -4 }}
                                                whileTap={{ scale: 0.98 }}
                                                className={`relative w-full text-left rounded-3xl p-6 md:p-8 transition-all duration-500 border-2 overflow-hidden group cursor-pointer ${form.packageId === pkg.id
                                                        ? "border-zinc-950 bg-zinc-950 text-white shadow-[0_30px_60px_rgba(0,0,0,0.3)]"
                                                        : "border-zinc-200 bg-white text-zinc-950 hover:border-zinc-400 hover:shadow-xl"
                                                    }`}
                                            >
                                                {/* Accent Background for Bespoke */}
                                                <div className="absolute top-0 right-0 w-64 h-64 bg-zinc-100/50 rounded-full blur-3xl -mr-32 -mt-32 transition-colors group-hover:bg-zinc-200/50" />

                                                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-3 mb-4">
                                                            <div className={`p-2 rounded-lg ${form.packageId === pkg.id ? "bg-white/10" : "bg-zinc-100"}`}>
                                                                <Sparkles className={`w-5 h-5 ${form.packageId === pkg.id ? "text-white" : "text-zinc-950"}`} />
                                                            </div>
                                                            <span className={`text-[10px] font-black tracking-[0.3em] uppercase ${form.packageId === pkg.id ? "text-zinc-400" : "text-zinc-500"
                                                                }`}>
                                                                {t.customBadge}
                                                            </span>
                                                        </div>
                                                        <h3 className="text-2xl md:text-3xl font-black tracking-tighter mb-3">
                                                            {customName}
                                                        </h3>
                                                        <p className={`text-sm md:text-base max-w-xl leading-relaxed ${form.packageId === pkg.id ? "text-zinc-400" : "text-zinc-500"
                                                            }`}>
                                                            {customDescription}
                                                        </p>
                                                    </div>

                                                    <div className="flex flex-col items-center md:items-end gap-6 h-full justify-between">
                                                        <div className="text-center md:text-right">
                                                            <span className="text-2xl md:text-3xl font-black tracking-tighter block">{t.customQuote}</span>
                                                            <span className={`text-xs font-medium ${form.packageId === pkg.id ? "text-zinc-500" : "text-zinc-400"}`}>{t.basedOnScope}</span>
                                                        </div>
                                                        <div className={`px-8 py-3 rounded-full text-xs font-bold tracking-widest uppercase transition-all ${form.packageId === pkg.id
                                                                ? "bg-white text-zinc-950"
                                                                : "bg-zinc-950 text-white group-hover:scale-105"
                                                            }`}>
                                                            {form.packageId === pkg.id ? dict.pricing.selected : dict.pricing.selectCustom}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Feature Pill Tags */}
                                                <div className="relative z-10 mt-6 flex flex-wrap gap-2">
                                                    {pkg.features.map((f, i) => (
                                                        <span key={i} className={`px-3 py-1 rounded-full text-[10px] font-bold border ${form.packageId === pkg.id ? "bg-white/5 border-white/10 text-zinc-300" : "bg-zinc-50 border-zinc-200 text-zinc-600"}`}>
                                                            {dict.pricing.featureLabels[f as keyof typeof dict.pricing.featureLabels] || f}
                                                        </span>
                                                    ))}
                                                    {dict.pricing.customFeatures.map((f, i) => (
                                                        <span key={`extra-${i}`} className={`px-3 py-1 rounded-full text-[10px] font-bold border ${form.packageId === pkg.id
                                                                ? "bg-white/10 border-white/20 text-white"
                                                                : "bg-zinc-100 border-zinc-200 text-zinc-950"
                                                            }`}>
                                                            {f}
                                                        </span>
                                                    ))}
                                                </div>
                                            </motion.button>
                                        );
                                    })()}
                                </div>
                            </StepWrapper>
                        )}

                        {step === 2 && (
                            <StepWrapper key="step2" direction={direction}>
                                <StepHeader
                                    title={t.detailsTitle}
                                    subtitle={t.detailsSubtitle}
                                />
                                <motion.div
                                    animate={shouldShake ? { x: [-10, 10, -10, 10, 0] } : {}}
                                    className="max-w-xl mx-auto mt-10 space-y-6"
                                >
                                    <FormField
                                        label={t.yourName}
                                        required
                                        error={errors.name}
                                    >
                                        <input
                                            type="text"
                                            placeholder={t.namePlaceholder}
                                            value={form.name}
                                            onChange={(e) => updateField("name", e.target.value)}
                                            className={inputClass(errors.name)}
                                        />
                                    </FormField>

                                    <FormField
                                        label={t.whatsapp}
                                        required
                                        error={errors.whatsapp}
                                    >
                                        <div className="flex gap-2">
                                            <select
                                                value={form.countryCode}
                                                onChange={(e) => updateField("countryCode", e.target.value)}
                                                className={`w-28 flex-shrink-0 px-3 py-3 rounded-xl border-2 text-sm text-zinc-950 bg-white
                                                            outline-none transition-all duration-200 border-zinc-200 focus:border-zinc-950
                                                            hover:border-zinc-300 focus:ring-2 focus:ring-zinc-950/10 appearance-none`}
                                            >
                                                {COUNTRY_CODES.map((c) => (
                                                    <option key={c.code} value={c.code}>
                                                        {c.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <input
                                                type="tel"
                                                placeholder="0895324350359"
                                                value={form.whatsapp}
                                                onChange={(e) => updateField("whatsapp", e.target.value.replace(/[^\d]/g, ""))}
                                                className={inputClass(errors.whatsapp) + " flex-1"}
                                            />
                                        </div>
                                    </FormField>

                                    <FormField label={t.businessName} hint={t.businessOptional}>
                                        <input
                                            type="text"
                                            placeholder={t.businessPlaceholder}
                                            value={form.businessName}
                                            onChange={(e) => updateField("businessName", e.target.value)}
                                            className={inputClass()}
                                        />
                                    </FormField>

                                    <FormField
                                        label={t.brief}
                                        required
                                        error={errors.briefDescription}
                                        hint={t.briefHint}
                                    >
                                        <textarea
                                            rows={4}
                                            placeholder={t.briefPlaceholder}
                                            value={form.briefDescription}
                                            onChange={(e) => updateField("briefDescription", e.target.value)}
                                            className={inputClass(errors.briefDescription) + " resize-none"}
                                        />
                                    </FormField>
                                </motion.div>
                            </StepWrapper>
                        )}

                        {step === 3 && selectedPackage && (
                            <StepWrapper key="step3" direction={direction}>
                                <StepHeader
                                    title={t.reviewTitle}
                                    subtitle={t.reviewSubtitle}
                                />
                                <div className="max-w-xl mx-auto mt-10 space-y-6">
                                    <OrderSummary
                                        packageName={packageName(selectedPackage)}
                                        packagePrice={Number(selectedPackage.discountPrice || selectedPackage.price)}
                                        clientName={form.name}
                                        whatsapp={form.whatsapp}
                                        businessName={form.businessName || null}
                                        briefDescription={form.briefDescription}
                                    />

                                    {/* Terms Checkbox */}
                                    <label htmlFor="order-terms" className="flex items-start gap-3 cursor-pointer group">
                                        <div className="relative mt-0.5">
                                            <input
                                                id="order-terms"
                                                name="agreedToTerms"
                                                type="checkbox"
                                                checked={form.agreedToTerms}
                                                onChange={(e) => updateField("agreedToTerms", e.target.checked)}
                                                aria-invalid={Boolean(errors.agreedToTerms)}
                                                aria-describedby={errors.agreedToTerms ? "order-terms-error" : undefined}
                                                className="peer sr-only"
                                            />
                                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-950 peer-focus-visible:ring-offset-2 ${form.agreedToTerms
                                                ? "bg-zinc-950 border-zinc-950"
                                                : errors.agreedToTerms
                                                    ? "border-red-500"
                                                    : "border-zinc-300 group-hover:border-zinc-500"
                                                }`}>
                                                {form.agreedToTerms && (
                                                    <motion.div
                                                        initial={{ scale: 0 }}
                                                        animate={{ scale: 1 }}
                                                        transition={{ duration: 0.15 }}
                                                    >
                                                        <Check className="w-3.5 h-3.5 text-white" />
                                                    </motion.div>
                                                )}
                                            </div>
                                        </div>
                                        <span className="text-sm text-zinc-600 leading-relaxed">
                                            {t.agreeBefore}
                                            <a
                                                href={localePath(locale, '/terms')}
                                                target="_blank"
                                                className="font-semibold text-zinc-950 underline underline-offset-2 hover:text-zinc-600 transition-colors"
                                            >
                                                {dict.footer.terms}
                                            </a>{' '}
                                            {dict.auth.and}{' '}
                                            <a
                                                href={localePath(locale, '/privacy')}
                                                target="_blank"
                                                className="font-semibold text-zinc-950 underline underline-offset-2 hover:text-zinc-600 transition-colors"
                                            >
                                                {dict.footer.privacy}
                                            </a>
                                            {t.agreeAfter}
                                        </span>
                                    </label>

                                    {errors.agreedToTerms && (
                                        <p id="order-terms-error" role="alert" className="text-xs text-red-500 font-medium">
                                            {errors.agreedToTerms}
                                        </p>
                                    )}

                                    {/* Bot protection: honeypot humans never see/fill + Turnstile when configured */}
                                    <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
                                        <input ref={honeypotRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
                                    </div>
                                    <TurnstileWidget key={turnstileEpoch} onToken={setTurnstileToken} />

                                    {/* Security Badge */}
                                    <div className="flex items-center gap-2 text-zinc-400">
                                        <ShieldCheck className="w-4 h-4" />
                                        <span className="text-xs">
                                            {t.summary.secure}
                                        </span>
                                    </div>
                                </div>
                            </StepWrapper>
                        )}

                        {/* Step 4 Removed to route directly via WhatsApp checkout */}
                    </AnimatePresence>
                </div>
            </div>

            {/* Bottom Navigation */}
            <div className="fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
                <div className="max-w-6xl mx-auto px-4 pb-10 pt-6 flex items-center justify-between pointer-events-auto">
                    <div /> {/* Spacer to keep Continue button on the right */}

                    {step < 3 ? (
                        <button
                            onClick={goNext}
                            disabled={step === 1 && !form.packageId}
                            className="flex items-center gap-2 px-8 py-3 rounded-full bg-zinc-950 text-white text-sm font-bold
                                       hover:bg-zinc-800 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {t.continue}
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    ) : (
                        <button
                            onClick={goNext}
                            disabled={isSubmitting}
                            className="flex items-center gap-2 px-8 py-3 rounded-full bg-zinc-950 text-white text-sm font-bold
                                       hover:bg-zinc-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    {dict.pricing.processing}
                                </>
                            ) : (
                                <>
                                    {t.submit}
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Step Wrapper ───────────────────────────────────────────────────────

function StepWrapper({
    children,
    direction,
}: {
    children: React.ReactNode;
    direction: number;
}) {
    return (
        <motion.div
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
            {children}
        </motion.div>
    );
}

// ─── Step Header ────────────────────────────────────────────────────────

function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-zinc-950">
                {title}
            </h1>
            <p className="text-zinc-500 mt-3 text-lg">{subtitle}</p>
        </div>
    );
}

// ─── Form Field ─────────────────────────────────────────────────────────

function FormField({
    label,
    required,
    error,
    hint,
    children,
}: {
    label: string;
    required?: boolean;
    error?: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-2">
            <label className="flex items-center gap-1 text-sm font-bold text-zinc-950">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <div className="relative">
                {children}
            </div>
            <AnimatePresence mode="wait">
                {error ? (
                    <motion.p
                        key="error"
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="text-xs text-red-500 font-medium"
                    >
                        {error}
                    </motion.p>
                ) : hint ? (
                    <motion.p
                        key="hint"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="text-xs text-zinc-400"
                    >
                        {hint}
                    </motion.p>
                ) : null}
            </AnimatePresence>
        </div>
    );
}

// ─── Input Styles ───────────────────────────────────────────────────────

function inputClass(error?: string) {
    return `w-full px-4 py-3 rounded-xl border-2 text-sm text-zinc-950 bg-white 
            placeholder:text-zinc-400 outline-none transition-all duration-200
            focus:ring-2 focus:ring-zinc-950/10
            ${error
            ? "border-red-400 focus:border-red-500"
            : "border-zinc-200 focus:border-zinc-950 hover:border-zinc-300"
        }`;
}
