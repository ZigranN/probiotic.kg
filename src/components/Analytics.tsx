"use client";

import Script from "next/script";
import { analyticsConsent, useConsentSnapshot } from "@/lib/cookie-consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

export function Analytics() {
    const analyticsAllowed = analyticsConsent(useConsentSnapshot());

    if (!GA_ID || !analyticsAllowed) {
        return null;
    }

    return (
        <>
            <Script
                id="google-analytics-library"
                src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
                strategy="afterInteractive"
            />

            <Script id="google-analytics-init" strategy="afterInteractive">
                {`
                    window.dataLayer = window.dataLayer || [];

                    function gtag() {
                        window.dataLayer.push(arguments);
                    }

                    gtag("js", new Date());

                    gtag("config", "${GA_ID}", {
                        page_path: window.location.pathname,
                        send_page_view: true
                    });
                `}
            </Script>
        </>
    );
}