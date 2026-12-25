import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AddToCartSection from "@/components/product/AddToCartSection";
import ProductCard from "@/components/product/ProductCard";
import { cartItemKey, useCartStore } from "@/lib/store/cartStore";

const db = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { product: db } }));
import { readCommerceProduct } from "@/lib/commerce/read";
import { POST } from "@/app/api/cart/validate/route";

const variant = { id: "v1", sku: "SKU1", name: "Pack", unitLabel: "капсул", unitsPerPack: 30, priceKgs: 200, availability: "IN_STOCK" as const, isDefault: true, kind: "FIXED" as const, isActive: true };
const row = { id: "p", slug: "product", name: "Product", description: "Description", images: [], category: "ACTIVES", priceKgs: 100, oldPriceKgs: null, inStock: true, isActive: true, saleVariants: [variant] };

beforeEach(() => { db.findMany.mockReset(); db.findUnique.mockReset(); useCartStore.getState().clearCart(); });

describe("storefront variants", () => {
    it("only counts active fixed purchasable prices and carries pack details", async () => {
        db.findUnique.mockResolvedValue({ ...row, saleVariants: [variant, { ...variant, id: "v2", priceKgs: 300 }, { ...variant, id: "v3", priceKgs: 50, isActive: false }, { ...variant, id: "v4", priceKgs: 75, availability: "OUT_OF_STOCK" }] });
        const product = await readCommerceProduct(row.slug);
        expect(product).toMatchObject({ displayPrice: 200, priceVaries: true, available: true, variants: [expect.objectContaining({ unitLabel: "капсул", unitsPerPack: 30 }), expect.anything(), expect.anything()] });
        expect(renderToStaticMarkup(<ProductCard product={{ ...product!, priceKgs: product!.displayPrice }} />)).toContain("от 200");
        db.findUnique.mockResolvedValue({ ...row, saleVariants: [variant, { ...variant, id: "v2", priceKgs: 200 }] });
        const samePrice = await readCommerceProduct(row.slug);
        expect(samePrice?.priceVaries).toBe(false);
        expect(renderToStaticMarkup(<ProductCard product={{ ...samePrice!, priceKgs: samePrice!.displayPrice }} />)).not.toContain("от 200");
    });

    it("selects an available variant over an unavailable default and shows pack units", () => {
        const html = renderToStaticMarkup(<AddToCartSection product={row} variants={[{ ...variant, availability: "OUT_OF_STOCK" }, { ...variant, id: "v2", isDefault: false }]} />);
        expect(html).toContain("30 капсул");
        expect(html).toMatch(/value="v2" selected/);
        expect(html).toContain("Количество упаковок");
    });

    it("keeps variants distinct and adds the requested quantity within server limits", () => {
        const item = { id: "p", slug: "product", name: "Product", image: "", price: 200, quantity: 3, variantId: "v1", sku: "SKU1" };
        useCartStore.getState().addItem(item);
        useCartStore.getState().addItem({ ...item, quantity: 2 });
        useCartStore.getState().addItem({ ...item, variantId: "v2", sku: "SKU2" });
        expect(useCartStore.getState().items.map(i => [i.variantId, i.quantity])).toEqual([["v1", 5], ["v2", 3]]);
        useCartStore.getState().updateQty(cartItemKey(item), 200);
        expect(useCartStore.getState().items[0].quantity).toBe(100);
        useCartStore.getState().addItem({ ...item, quantity: 0 });
        expect(useCartStore.getState().items[0].quantity).toBe(100);
    });

    it("validates variant ownership, availability, quantity and current price on the server", async () => {
        db.findMany.mockResolvedValue([row]);
        const request = (variantId: string, quantity: number) => new Request("http://localhost/api/cart/validate", { method: "POST", body: JSON.stringify({ items: [{ slug: row.slug, variantId, quantity }] }) });
        expect(await (await POST(request("v1", 3))).json()).toMatchObject({ total: 600, items: [{ variantId: "v1", sku: "SKU1", quantity: 3, price: 200 }] });
        expect((await POST(request("other", 1))).status).toBe(409);
        expect((await POST(request("v1", 101))).status).toBe(400);
        db.findMany.mockResolvedValue([{ ...row, saleVariants: [{ ...variant, isActive: false }] }]);
        expect((await POST(request("v1", 1))).status).toBe(409);
    });
});