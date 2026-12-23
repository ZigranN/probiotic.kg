import { useSyncExternalStore } from "react";

const KEY = "cookie-consent";
const EVENT = "cookie-consent-change";
export const CONSENT_SERVER_SNAPSHOT = "__server_snapshot__";

function subscribe(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(EVENT, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(EVENT, callback);
    };
}

function snapshot(): string | null {
    try {
        return localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

export function useConsentSnapshot() {
    return useSyncExternalStore(subscribe, snapshot, () => CONSENT_SERVER_SNAPSHOT);
}

export function analyticsConsent(value: string | null): boolean {
    if (!value) return false;
    try {
        const parsed: unknown = JSON.parse(value);
        return parsed !== null && typeof parsed === "object" && "analytics" in parsed && parsed.analytics === true;
    } catch {
        return false;
    }
}

export function isValidConsent(value: string | null): boolean {
    if (!value) return false;
    try {
        const parsed: unknown = JSON.parse(value);
        return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed);
    } catch {
        return false;
    }
}

export function notifyConsentChanged() {
    window.dispatchEvent(new Event(EVENT));
}