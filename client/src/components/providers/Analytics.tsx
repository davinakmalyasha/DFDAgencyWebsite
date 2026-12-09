'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

/**
 * GA/Pixel are marketing measurement only: never load them on the client,
 * order, or admin shells (login lives under client). The [locale] layout
 * wraps every site route, so gate here by pathname segments.
 */
export function Analytics({ gaId, pixelId }: { gaId: string; pixelId: string }) {
    const pathname = usePathname() || '';
    const segments = pathname.split('/').filter(Boolean);
    const isPrivateRoute =
        segments[0] === 'admin' || segments.includes('client') || segments.includes('order');

    if (isPrivateRoute || (!gaId && !pixelId)) return null;

    return (
        <>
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
        </>
    );
}
