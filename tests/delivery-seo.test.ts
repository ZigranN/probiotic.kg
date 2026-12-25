import { describe, expect, it, vi } from "vitest";
import { deliverySummary, productOffer } from "../src/lib/delivery-seo";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { product: { findMany } } }));

describe("delivery SEO", () => {
    it("describes the threshold and international delivery consistently", () => {
        expect(deliverySummary).toContain("от 5000 сом");
        expect(deliverySummary).toContain("при меньшей сумме доступен самовывоз");
        expect(deliverySummary).toContain("За пределами Кыргызстана бесплатная доставка не предоставляется");
    });
    it("uses the selected variant rather than another available variant", () => {
        const offer = productOffer({ inStock: true, priceKgs: 100, variants: [
            { sku: "default", priceKgs: 200, availability: "OUT_OF_STOCK", isDefault: true },
            { sku: "other", priceKgs: 300, availability: "IN_STOCK", isDefault: false },
        ] }, "https://example.com/product/test", "KGS");
        expect(offer).toMatchObject({ price: "200", sku: "default", availability: "https://schema.org/OutOfStock" });
        expect(offer).not.toHaveProperty("shippingDetails");
    });

    it("does not invent availability or publish invalid prices", () => {
        expect(productOffer({ inStock: true, priceKgs: 100, variants: [] }, "url", "KGS")).not.toHaveProperty("availability");
        expect(productOffer({ inStock: true, priceKgs: 0, variants: [] }, "url", "KGS")).toBeUndefined();
    });

    it("builds product URLs from active database records and preserves canonical exclusions", async () => {
        const updatedAt = new Date("2025-01-01T00:00:00Z");
        findMany.mockResolvedValue([{ slug: "new-product", updatedAt }, { slug: "maxilin-superprobiotic-50", updatedAt }]);
        const { default: sitemap } = await import("../src/app/sitemap");
        const entries = await sitemap();
        expect(findMany).toHaveBeenCalledWith({ where: { isActive: true }, select: { slug: true, updatedAt: true } });
        expect(entries).toContainEqual(expect.objectContaining({ url: expect.stringMatching(/\/product\/new-product$/), lastModified: updatedAt }));
        expect(entries.some((entry) => entry.url.endsWith("/product/maxilin-superprobiotic-50"))).toBe(false);
        expect(entries.some((entry) => entry.url.endsWith("/product"))).toBe(true);
    });
});