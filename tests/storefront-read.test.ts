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
});