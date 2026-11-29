import { Suspense } from "react";
import { OrderFlow } from "@/components/order/OrderFlow";
import type { Metadata } from "next";
import { PublicService } from "@/services/public.service";
import { getDictionary } from "@/i18n/messages";
import { defaultLocale, isLocale } from "@/i18n/config";

interface PackageData {
    id: number;
    name: string;
    slug: string;
    price: number | string;
    discountPrice?: number | string | null;
    features: string[];
    isActive: boolean;
}

type PageProps = { params: Promise<{ locale: string }> };

export const revalidate = 60;

async function getPackages(): Promise<{ packages: PackageData[]; failed: boolean }> {
    try {
        const packages = await PublicService.getPackages(60);
        return {
            packages: packages.map((pkg) => ({
                id: pkg.id,
                name: pkg.name,
                slug: pkg.slug,
                price: pkg.price,
                discountPrice: pkg.discountPrice,
                features: Array.isArray(pkg.features)
                    ? pkg.features.filter((feature): feature is string => typeof feature === "string")
                    : [],
                isActive: pkg.isActive ?? true,
            })),
            failed: false,
        };
    } catch {
        return { packages: [], failed: true };
    }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { locale: raw } = await params;
    const dict = getDictionary(isLocale(raw) ? raw : defaultLocale);
    return {
        title: `${dict.order.choosePackageTitle} — DFD Agency`,
        description: dict.order.choosePackageSubtitle,
        robots: { index: false, follow: false },
    };
}

export default async function OrderPage() {
    const { packages, failed } = await getPackages();

    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-zinc-50">
                    <div className="w-6 h-6 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <OrderFlow packages={packages} packagesUnavailable={failed} />
        </Suspense>
    );
}
