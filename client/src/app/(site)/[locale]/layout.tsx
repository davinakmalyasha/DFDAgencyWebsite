import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import '../../globals.css';

import { SmoothScrolling } from '@/components/providers/SmoothScrolling';
import { SessionProvider } from '@/components/providers/SessionProvider';
import { LocaleProvider } from '@/i18n/provider';
import { Toaster } from '@/components/ui/sonner';
import { NetworkStatus } from '@/components/ui/network-status';
import { ChatProvider } from '@/components/chat/ChatProvider';
import { ChatPanel, ChatWidget } from '@/components/chat/ChatPanel';
import { getDictionary } from '@/i18n/messages';
import {
    defaultLocale,
    isLocale,
    locales,
    openGraphLocale,
    type Locale,
} from '@/i18n/config';
import { SITE_URL } from '@/lib/site';
import { PublicService } from '@/services/public.service';
import Script from 'next/script';

const plusJakartaSans = Plus_Jakarta_Sans({
    subsets: ['latin'],
    variable: '--font-plus-jakarta',
});

type LayoutProps = {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps): Promise<Metadata> {
    const { locale: raw } = await params;
    const locale: Locale = isLocale(raw) ? raw : defaultLocale;
    const dict = getDictionary(locale);
    const other: Locale = locale === 'en' ? 'id' : 'en';

    return {
        metadataBase: new URL(SITE_URL),
        title: {
            default: dict.meta.title,
            template: `%s | DFD Agency`,
        },
        description: dict.meta.description,
        keywords: dict.meta.keywords,
        authors: [{ name: 'DFD Agency' }],
        creator: 'DFD Agency',
        alternates: {
            canonical: `/${locale}`,
            languages: {
                en: '/en',
                id: '/id',
                'x-default': '/en',
            },
        },
        openGraph: {
            type: 'website',
            locale: openGraphLocale[locale],
            alternateLocale: openGraphLocale[other],
            url: `/${locale}`,
            siteName: 'DFD Agency',
            title: dict.meta.ogTitle,
            description: dict.meta.ogDescription,
            images: [
                {
                    url: '/og-image.png',
                    width: 1200,
                    height: 630,
                    alt: 'DFD Agency Preview',
                },
            ],
        },
        twitter: {
            card: 'summary_large_image',
            title: dict.meta.twitterTitle,
            description: dict.meta.twitterDescription,
            images: ['/og-image.png'],
        },
        robots: {
            index: true,
            follow: true,
        },
    };
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
    const { locale: raw } = await params;
    if (!isLocale(raw)) notFound();
    const locale = raw;

    // Analytics IDs come from the public settings API only. Absent/invalid
    // values render nothing — never hardcode an ID here.
    const settings = await PublicService.getSettingsSafe();
    const gaIdRaw = settings?.googleAnalyticsId?.trim() || '';
    const gaId = /^[A-Za-z0-9-_]+$/.test(gaIdRaw) ? gaIdRaw : '';
    const pixelIdRaw = settings?.metaPixelId?.trim() || '';
    const pixelId = /^\d+$/.test(pixelIdRaw) ? pixelIdRaw : '';

    return (
        <html lang={locale}>
            <head>
                <link rel="preconnect" href="https://res.cloudinary.com" />
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
            </head>
            <body className={`${plusJakartaSans.variable} font-sans antialiased bg-zinc-50 text-zinc-950`}>
                {gaId && (
                    <>
                        <Script
                            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
                            strategy="afterInteractive"
                        />
                        <Script id="google-analytics" strategy="afterInteractive">
                            {`
                                window.dataLayer = window.dataLayer || [];
                                function gtag(){dataLayer.push(arguments);}
                                gtag('js', new Date());
                                gtag('config', '${gaId}');
                            `}
                        </Script>
                    </>
                )}
                {pixelId && (
                    <Script id="meta-pixel" strategy="afterInteractive">
                        {`
                            !function(f,b,e,v,n,t,s)
                            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                            n.queue=[];t=b.createElement(e);t.async=!0;
                            t.src=v;s=b.getElementsByTagName(e)[0];
                            s.parentNode.insertBefore(t,s)}(window, document,'script',
                            'https://connect.facebook.net/en_US/fbevents.js');
                            fbq('init', '${pixelId}');
                            fbq('track', 'PageView');
                        `}
                    </Script>
                )}
                <LocaleProvider locale={locale}>
                    <SessionProvider>
                        <SmoothScrolling>
                            {children}
                        </SmoothScrolling>
                        <Toaster position="top-right" />
                        <NetworkStatus />
                        <ChatProvider>
                            <ChatPanel />
                            <ChatWidget />
                        </ChatProvider>
                    </SessionProvider>
                </LocaleProvider>
            </body>
        </html>
    );
}
