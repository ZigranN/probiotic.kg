import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { product: db } }));
import { readCommerceCatalog, readCommerceProduct } from "@/lib/commerce/read";

const row = { id: "1", slug: "new-product", name: "New", description: "Description", images: [], category: "ACTIVES", heroTag: null, packInfo: null, priceKgs: 500, oldPriceKgs: null, inStock: true, isActive: true, saleVariants: [{ id: "v", sku: "SKU", name: "Pack", priceKgs: 777, availability: "IN_STOCK", isDefault: true, kind: "FIXED", isActive: true }] };
beforeEach(() => { db.findMany.mockReset(); db.findUnique.mockReset(); });
describe("public commerce reads", () => {
    it("uses current database variant prices and includes new active products", async () => {
        db.findMany.mockResolvedValue([row, { ...row, id: "2", isActive: false }]);
        const result = await readCommerceCatalog();
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({ slug: "new-product", displayPrice: 777, available: true });
        expect(db.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
        db.findUnique.mockResolvedValue(row);
        expect(await readCommerceProduct("new-product")).toMatchObject({ content: { name: "New", description: "Description" }, displayPrice: 777 });
    });
    it("respects product and variant availability and excludes inactive products", async () => {
        db.findUnique.mockResolvedValueOnce({ ...row, inStock: false }).mockResolvedValueOnce({ ...row, saleVariants: [{ ...row.saleVariants[0], availability: "OUT_OF_STOCK" }] }).mockResolvedValueOnce({ ...row, isActive: false });
        expect((await readCommerceProduct("new-product"))?.available).toBe(false);
        expect((await readCommerceProduct("new-product"))?.available).toBe(false);
        expect(await readCommerceProduct("new-product")).toBeNull();
        db.findUnique.mockResolvedValueOnce({ ...row, saleVariants: [{ ...row.saleVariants[0], isActive: false }] });
        expect((await readCommerceProduct("new-product"))?.available).toBe(false);
    });
    it("propagates database failures instead of returning manifest prices", async () => {
        db.findMany.mockRejectedValue(new Error("unavailable"));
        await expect(readCommerceCatalog()).rejects.toThrow("unavailable");
    });
    it("prefers saved images and respects an explicitly empty gallery", async () => {
        const known = { ...row, slug: 'maxilin-liquid' };
        db.findUnique.mockResolvedValueOnce({ ...known, images: [{ src: '/new.jpg', alt: 'New' }] })
            .mockResolvedValueOnce({ ...known, images: [] }).mockResolvedValueOnce({ ...known, images: null });
        expect((await readCommerceProduct(known.slug))?.content.images).toEqual([{ src: '/new.jpg', alt: 'New' }]);
        expect((await readCommerceProduct(known.slug))?.content.images).toEqual([]);
        expect((await readCommerceProduct(known.slug))?.content.images.length).toBeGreaterThan(0);
    });
    it("uses saved content, preserves null fallbacks, and respects explicit clears", async () => {
        db.findUnique.mockResolvedValueOnce({ ...row, slug: 'maxilin-liquid', description: 'Edited', composition: '', howToUse: [], cautions: ['Caution'], seoTitle: 'SEO', shortBenefits: ['Benefit'] });
        const content = (await readCommerceProduct('maxilin-liquid'))?.content;
        expect(content).toMatchObject({ description: 'Edited', composition: '', howToUse: [], cautions: ['Caution'], seoTitle: 'SEO', shortBenefits: ['Benefit'] });
        db.findUnique.mockResolvedValueOnce({ ...row, slug: 'maxilin-liquid', composition: null });
        expect((await readCommerceProduct('maxilin-liquid'))?.content.composition).toBeTruthy();
        db.findUnique.mockResolvedValueOnce({ ...row, composition: 'New composition', howToUse: ['Instruction'] });
        expect((await readCommerceProduct(row.slug))?.content).toMatchObject({ composition: 'New composition', howToUse: ['Instruction'] });
    });
    it("uses database FAQ without reviving static FAQ and retains cautions", async () => {
        const known = { ...row, slug: 'maxilin-liquid', cautions: ['Противопоказание'], faq: [{ question: 'Вопрос', answer: 'Ответ' }, { question: 1 }] };
        db.findUnique.mockResolvedValueOnce(known).mockResolvedValueOnce({ ...known, faq: null });
        expect((await readCommerceProduct(known.slug))?.content).toMatchObject({ cautions: ['Противопоказание'], faq: [{ question: 'Вопрос', answer: 'Ответ' }] });
        expect((await readCommerceProduct(known.slug))?.content.faq).toEqual([]);
    });
});