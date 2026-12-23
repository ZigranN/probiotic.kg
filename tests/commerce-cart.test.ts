import { beforeEach, describe, expect, it, vi } from "vitest";
import { cartItemKey, useCartStore } from "@/lib/store/cartStore";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { order: { create: mocks.create } } }));
vi.mock("@/lib/auth/authorization", () => ({ getAuthorization: vi.fn() }));
vi.mock("@/lib/email", () => ({ sendOrderConfirmation: vi.fn() }));
import { POST } from "@/app/api/orders/route";

describe("variant cart", () => {
    beforeEach(() => useCartStore.getState().clearCart());

    it("keeps variants separate and updates only the selected line", () => {
        const base = { id: "product", slug: "product", name: "Product", image: "", quantity: 1 };
        useCartStore.getState().addItem({ ...base, variantId: "one", sku: "ONE", price: 650 });
        useCartStore.getState().addItem({ ...base, variantId: "two", sku: "TWO", price: 2800 });
        const items = useCartStore.getState().items;
        expect(items).toHaveLength(2);
        useCartStore.getState().updateQty(cartItemKey(items[0]), 1);
        expect(useCartStore.getState().getTotalPrice()).toBe(4100);
        useCartStore.getState().removeItem(cartItemKey(items[1]));
        expect(useCartStore.getState().items).toHaveLength(1);
    });

    it("blocks direct checkout requests before any database write", async () => {
        const request = new NextRequest("https://example.test/api/orders", { method: "POST", body: "{}" });
        const response = await POST(request);
        expect(response.status).toBe(503);
        expect(mocks.create).not.toHaveBeenCalled();
    });
});