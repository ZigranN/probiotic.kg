import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/commerce/read", () => ({ readCommerceProduct: vi.fn(async (slug: string) => slug === "missing" ? null : ({ content: { slug, name: "Товар", description: "Описание", images: [] } })) }));
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findMany: vi.fn(async () => [{ slug: "example", updatedAt: new Date(0) }]) } } }));

import { metadata as about } from "@/app/about/page";
import { metadata as delivery } from "@/app/delivery/page";
import { metadata as docs } from "@/app/docs/page";
import { metadata as faq } from "@/app/faq/layout";
import { metadata as info } from "@/app/info/layout";
import { metadata as offer } from "@/app/offer/page";
import { metadata as policy } from "@/app/policy/page";
import { generateMetadata } from "@/app/product/[slug]/page";
import { metadata as superprobiotic } from "@/app/maxilin/superprobiotic/page";
import sitemap from "@/app/sitemap";

describe("canonical metadata", () => {
    it.each([[about, "/about"], [delivery, "/delivery"], [docs, "/docs"], [faq, "/faq"], [info, "/info"], [offer, "/offer"], [policy, "/policy"]] as const)("sets a distinct canonical for %s", (metadata, path) => {
        expect(metadata.alternates?.canonical).toBe(path);
        expect(new URL(String(metadata.alternates?.canonical), "https://www.probiotic.kg/?utm_source=facebook").toString()).toBe(`https://www.probiotic.kg${path}`);
    });

    it("uses the product identity, independent of query parameters", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ slug: "example" }) });
        expect(metadata.alternates?.canonical).toBe("/product/example");
        expect(new URL(String(metadata.alternates?.canonical), "https://www.probiotic.kg/?utm_medium=paid_social").search).toBe("");
    });

    it("does not assign a canonical to a missing product", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ slug: "missing" }) });
        expect(metadata.alternates?.canonical).toBeUndefined();
        expect(metadata.robots).toMatchObject({ index: false, follow: false });
    });

    it("uses the dedicated canonical for the Superprobiotic product", async () => {
        const metadata = await generateMetadata({ params: Promise.resolve({ slug: "maxilin-superprobiotic-50" }) });
        expect(metadata.alternates?.canonical).toBe("/maxilin/superprobiotic");
    });

    it("keeps Superprobiotic title and social metadata consistent", () => {
        const title = "MAXILIN Superprobiotics — Максилин Триллион";
        expect(superprobiotic.title).toEqual({ absolute: title });
        expect(superprobiotic.openGraph).toMatchObject({ title, siteName: "MAXILIN — Максилин" });
        expect(superprobiotic.twitter).toMatchObject({ title });
        expect(superprobiotic.alternates?.canonical).toBe("/maxilin/superprobiotic");
    });

    it("excludes private routes from the sitemap", async () => {
        const urls = (await sitemap()).map(item => new URL(item.url).pathname);
        expect(urls).toContain("/product/example");
        expect(urls.some(path => /^\/(admin|dashboard|auth|cart|api)(\/|$)/.test(path))).toBe(false);
    });
});