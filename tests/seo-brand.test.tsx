import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/lib/env", () => ({}));
vi.mock("@/lib/commerce/read", () => ({ readCommerceCatalog: vi.fn() }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));
vi.mock("@/components/Providers", () => ({ Providers: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/Analytics", () => ({ Analytics: () => null }));
vi.mock("@/components/CookieConsent", () => ({ CookieConsent: () => null }));
vi.mock("@/components/AiChatWidget", () => ({ default: () => null }));

import RootLayout, { metadata as rootMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { seller } from "@/config/seller";

describe("SEO brand identity", () => {
    it("renders one WebSite entity linked to the legal seller", () => {
        const html = renderToStaticMarkup(<RootLayout><main /></RootLayout>);
        const scripts = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)];
        const graph = scripts.flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
        const websites = graph.filter((item: { "@type": string }) => item["@type"] === "WebSite");
        expect(websites).toHaveLength(1);
        expect(websites[0]).toMatchObject({ name: "MAXILIN — Максилин", url: "https://www.probiotic.kg/", alternateName: ["MAXILIN", "Максилин", "Максилин Кыргызстан", "probiotic.kg"], publisher: { "@id": "https://www.probiotic.kg/#organization" } });
        expect(graph.find((item: { "@type": string }) => item["@type"] === "Organization")).toMatchObject({ name: "ИП Мамытова Н.Т.", "@id": "https://www.probiotic.kg/#organization" });
        expect(seller.legalName).toBe("ИП Мамытова Н.Т.");
    });

    it("sets homepage metadata without a global homepage canonical", () => {
        expect(homeMetadata.title).toEqual({ absolute: "MAXILIN (Максилин) — купить пробиотики в Кыргызстане" });
        expect(homeMetadata.alternates?.canonical).toBe("/");
        expect(new URL(String(homeMetadata.alternates?.canonical), rootMetadata.metadataBase!).toString()).toBe("https://www.probiotic.kg/");
        expect(rootMetadata.alternates?.canonical).toBeUndefined();
        expect(rootMetadata.openGraph).toMatchObject({ siteName: "MAXILIN — Максилин" });
        expect(homeMetadata.openGraph).toMatchObject({ siteName: "MAXILIN — Максилин" });
    });
});