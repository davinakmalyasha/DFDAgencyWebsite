import dynamic from "next/dynamic";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { TechMarquee } from "@/components/landing/TechMarquee";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { PricingSection } from "@/components/landing/PricingSection";
import { ComparisonTable } from "@/components/landing/ComparisonTable";
import { Footer } from "@/components/landing/Footer";
import { PromoBanner } from "@/components/landing/PromoBanner";
import { ArticlesSection } from "@/components/landing/ArticlesSection";
import { PublicService } from "@/services/public.service";
import { getDictionary } from "@/i18n/messages";
import { defaultLocale, isLocale, localePath, type Locale } from "@/i18n/config";
import { resolveWhatsappHref } from "@/lib/public-content";
import type { Article, Package, Project, Promo, SiteSettings } from "@dfd/shared";

// Lazy load heavy components below the fold
const WorkflowSection = dynamic(() => import("@/components/landing/WorkflowSection").then(m => m.WorkflowSection));
const PortfolioMasonry = dynamic(() => import("@/components/landing/PortfolioMasonry").then(m => m.PortfolioMasonry));
const Testimonials = dynamic(() => import("@/components/landing/Testimonials").then(m => m.Testimonials));
const FaqAccordion = dynamic(() => import("@/components/landing/FaqAccordion").then(m => m.FaqAccordion));
const FinalCta = dynamic(() => import("@/components/landing/FinalCta").then(m => m.FinalCta));
const FloatingCTA = dynamic(() => import("@/components/landing/FloatingCTA").then(m => m.FloatingCTA));
const CustomCursor = dynamic(() => import("@/components/landing/CustomCursor").then(m => m.CustomCursor));

export const revalidate = 3600; // Refresh data every hour (ISR)

type PageProps = { params: Promise<{ locale: string }> };

export default async function Home({ params }: PageProps) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : defaultLocale;
  const dict = getDictionary(locale);

  let packagesData: Package[] = [];
  let projectsData: Project[] = [];
  let promo: Promo | null = null;
  let articles: Article[] = [];
  let settings: SiteSettings | null = null;
  let packagesFailed = false;
  let projectsFailed = false;

  const [packagesResult, projectsResult, promoResult, articlesResult, settingsResult] =
    await Promise.allSettled([
      PublicService.getPackages(),
      PublicService.getProjects(12),
      PublicService.getPromos(),
      PublicService.getArticles(3),
      PublicService.getSettingsSafe(),
    ]);

  if (packagesResult.status === "fulfilled") {
    packagesData = Array.isArray(packagesResult.value) ? packagesResult.value : [];
  } else {
    packagesFailed = true;
    console.error("Failed to fetch packages data:", packagesResult.reason);
  }

  if (projectsResult.status === "fulfilled") {
    projectsData = Array.isArray(projectsResult.value) ? projectsResult.value : [];
  } else {
    projectsFailed = true;
    console.error("Failed to fetch projects data:", projectsResult.reason);
  }

  if (promoResult.status === "fulfilled") {
    promo = promoResult.value;
  } else {
    console.error("Failed to fetch active promo:", promoResult.reason);
  }

  if (articlesResult.status === "fulfilled") {
    articles = articlesResult.value;
  } else {
    console.error("Failed to fetch articles:", articlesResult.reason);
  }

  if (settingsResult.status === "fulfilled") {
    settings = settingsResult.value;
  }

  const whatsapp = resolveWhatsappHref(settings?.whatsappNumber);

  return (
    <main className="min-h-screen bg-zinc-50 font-sans selection:bg-zinc-950 selection:text-white">
      <Navbar />
      <HeroSection />
      <PromoBanner promo={promo} locale={locale} text={dict.promo} />
      <div id="tech">
        <TechMarquee />
      </div>
      <div id="services">
        <FeaturesSection />
      </div>
      <div id="pricing">
        <PricingSection packages={packagesData} unavailable={packagesFailed} whatsappNumber={settings?.whatsappNumber} />
      </div>
      <ComparisonTable />
      <div id="workflow">
        <WorkflowSection />
      </div>
      <div id="portfolio">
        {projectsFailed ? (
          <section className="border-b border-zinc-200/50 bg-zinc-50 py-24 sm:py-32">
            <div className="mx-auto w-[90%] max-w-[1440px]">
              <div className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white px-6 py-14 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500">
                  <RefreshCw className="h-5 w-5" aria-hidden />
                </span>
                <h2 className="mt-4 text-2xl font-black tracking-tight text-zinc-950">
                  {dict.publicErrors.projectsUnavailableTitle}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-500">
                  {dict.publicErrors.projectsUnavailableDescription}
                </p>
                <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href={localePath(locale, "/#portfolio")}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white hover:bg-zinc-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                    {dict.publicErrors.retry}
                  </Link>
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-5 text-[13px] font-semibold text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                  >
                    {dict.publicErrors.contact}
                  </a>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <PortfolioMasonry projects={projectsData} />
        )}
      </div>
      <div id="testimonials">
        <Testimonials projects={projectsData} />
      </div>
      <ArticlesSection articles={articles} locale={locale} text={dict.articles} />
      <div id="faq">
        <FaqAccordion whatsappNumber={settings?.whatsappNumber} />
      </div>
      <FinalCta whatsappNumber={settings?.whatsappNumber} />
      <Footer settings={settings} />
      <FloatingCTA whatsappNumber={settings?.whatsappNumber} />
      <CustomCursor />
    </main>
  );
}
