export const GA_ID = process.env.NEXT_PUBLIC_GA_ID!;

declare global {
    interface Window {
        gtag: (...args: unknown[]) => void;
    }
}

export const trackEvent = (
    eventName: string,
    params?: Record<string, unknown>
) => {
    if (typeof window === "undefined") return;

    window.gtag?.("event", eventName, params);
};