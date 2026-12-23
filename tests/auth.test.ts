import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
    auth: vi.fn(),
    user: { findUnique: vi.fn() },
    order: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    product: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    email: vi.fn(),
    mkdir: vi.fn(),
    writeFile: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: mocks.user, order: mocks.order, product: mocks.product } }));
vi.mock("@/lib/email", () => ({ sendOrderConfirmation: mocks.email }));
vi.mock("fs/promises", () => ({ mkdir: mocks.mkdir, writeFile: mocks.writeFile }));

import * as orders from "@/app/api/orders/route";
import * as order from "@/app/api/orders/[id]/route";
import * as products from "@/app/api/admin/products/route";
import * as product from "@/app/api/admin/products/[id]/route";
import * as upload from "@/app/api/upload/route";

const context = { params: Promise.resolve({ id: "order-1" }) };
const productContext = { params: Promise.resolve({ id: "product-1" }) };
const origin = "https://shop.example";

function request(path: string, method = "GET", body?: unknown, requestOrigin: string | null = origin) {
    const headers = new Headers();
    if (requestOrigin !== null) headers.set("origin", requestOrigin);
    if (body !== undefined) headers.set("content-type", "application/json");
    return new NextRequest(`${origin}${path}`, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
}

function login(role: "USER" | "ADMIN", id = "user-1", sessionRole = role) {
    mocks.auth.mockResolvedValue({ user: { id, role: sessionRole } });
    mocks.user.findUnique.mockResolvedValue({ id, role });
}

function noWrites() {
    for (const fn of [mocks.order.create, mocks.order.update, mocks.order.delete, mocks.product.create, mocks.product.update, mocks.product.delete, mocks.mkdir, mocks.writeFile]) {
        expect(fn).not.toHaveBeenCalled();
    }
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue(null);
    mocks.user.findUnique.mockResolvedValue(null);
    mocks.order.findMany.mockResolvedValue([]);
    mocks.product.findMany.mockResolvedValue([]);
});

describe("P0.2 authorization: handler contracts", () => {
    it("bounds and paginates order lists", async () => {
        login("ADMIN");
        expect((await orders.GET(request("/api/orders?page=2"))).status).toBe(200);
        expect(mocks.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 100, skip: 100 }));
        expect((await orders.GET(request("/api/orders?page=0"))).status).toBe(400);
    });
    it("AUTH-01 guest cannot list orders", async () => {
        expect((await orders.GET(request("/api/orders"))).status).toBe(401);
        expect(mocks.order.findMany).not.toHaveBeenCalled(); noWrites();
    });
    it("AUTH-10 user can list only own orders, ignoring userId", async () => {
        login("USER");
        expect((await orders.GET(request("/api/orders?userId=other"))).status).toBe(200);
        expect(mocks.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "user-1" } }));
    });
    it("admin can list all orders", async () => {
        login("ADMIN");
        expect((await orders.GET(request("/api/orders"))).status).toBe(200);
        expect(mocks.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
    });
    it("admin can filter orders", async () => {
        login("ADMIN");
        expect((await orders.GET(request("/api/orders?userId=other"))).status).toBe(200);
        expect(mocks.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "other" } }));
    });
    it("AUTH-02 guest cannot read an order", async () => {
        expect((await order.GET(request("/api/orders/order-1"), context)).status).toBe(401);
        expect(mocks.order.findFirst).not.toHaveBeenCalled(); noWrites();
    });
    it("AUTH-03 owner can read own order", async () => {
        login("USER"); mocks.order.findFirst.mockResolvedValue({ id: "order-1", userId: "user-1" });
        expect((await order.GET(request("/api/orders/order-1"), context)).status).toBe(200);
        expect(mocks.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1", userId: "user-1" } }));
    });
    it("AUTH-04 another user's order is not disclosed", async () => {
        login("USER"); mocks.order.findFirst.mockResolvedValue(null);
        expect((await order.GET(request("/api/orders/order-1"), context)).status).toBe(404);
        expect(mocks.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1", userId: "user-1" } })); noWrites();
    });
    it("AUTH-07 admin can read another user's order", async () => {
        login("ADMIN"); mocks.order.findFirst.mockResolvedValue({ id: "order-1", userId: "other" });
        expect((await order.GET(request("/api/orders/order-1"), context)).status).toBe(200);
        expect(mocks.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1" } }));
    });
    it("guest cannot change order status", async () => {
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "CONFIRMED" }), context)).status).toBe(401); noWrites();
    });
    it("AUTH-05 user cannot change order status", async () => {
        login("USER");
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "CONFIRMED" }), context)).status).toBe(403); noWrites();
    });
    it("AUTH-08 admin can change order status", async () => {
        login("ADMIN"); mocks.order.findUnique.mockResolvedValue({ id: "order-1" }); mocks.order.update.mockResolvedValue({ id: "order-1", status: "PROCESSING" });
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "PROCESSING" }), context)).status).toBe(200);
        expect(mocks.order.update).toHaveBeenCalledOnce();
    });
    it("guest cannot cancel order", async () => {
        expect((await order.DELETE(request("/api/orders/order-1", "DELETE"), context)).status).toBe(401); noWrites();
    });
    it("AUTH-06 user cannot cancel order", async () => {
        login("USER"); expect((await order.DELETE(request("/api/orders/order-1", "DELETE"), context)).status).toBe(403); noWrites();
    });
    it("admin can cancel order", async () => {
        login("ADMIN"); mocks.order.findUnique.mockResolvedValue({ id: "order-1", status: "PENDING" }); mocks.order.update.mockResolvedValue({ id: "order-1", status: "CANCELLED" });
        expect((await order.DELETE(request("/api/orders/order-1", "DELETE"), context)).status).toBe(200);
        expect(mocks.order.update).toHaveBeenCalledOnce();
    });
    it("guest cannot access administrative product reads", async () => {
        expect((await products.GET(request("/api/admin/products"))).status).toBe(401);
        expect((await product.GET(request("/api/admin/products/product-1"), productContext)).status).toBe(401);
        expect(mocks.product.findMany).not.toHaveBeenCalled(); expect(mocks.product.findUnique).not.toHaveBeenCalled(); noWrites();
    });
    it("user cannot access administrative product reads", async () => {
        login("USER");
        expect((await products.GET(request("/api/admin/products"))).status).toBe(403);
        expect((await product.GET(request("/api/admin/products/product-1"), productContext)).status).toBe(403); noWrites();
    });
    it("admin can read products", async () => {
        login("ADMIN"); mocks.product.findUnique.mockResolvedValue({ id: "product-1" });
        expect((await products.GET(request("/api/admin/products"))).status).toBe(200);
        expect((await product.GET(request("/api/admin/products/product-1"), productContext)).status).toBe(200);
    });
    it("user cannot mutate products or upload", async () => {
        login("USER");
        expect((await products.POST(request("/api/admin/products", "POST", {}))).status).toBe(403);
        expect((await product.PATCH(request("/api/admin/products/product-1", "PATCH", {}), productContext)).status).toBe(403);
        expect((await product.DELETE(request("/api/admin/products/product-1", "DELETE"), productContext)).status).toBe(403);
        expect((await upload.POST(request("/api/upload", "POST"))).status).toBe(403); noWrites();
    });
    it("guest cannot mutate products or upload", async () => {
        expect((await products.POST(request("/api/admin/products", "POST", {}))).status).toBe(401);
        expect((await product.PATCH(request("/api/admin/products/product-1", "PATCH", {}), productContext)).status).toBe(401);
        expect((await product.DELETE(request("/api/admin/products/product-1", "DELETE"), productContext)).status).toBe(401);
        expect((await upload.POST(request("/api/upload", "POST"))).status).toBe(401); noWrites();
    });
    it("AUTH-20 foreign and missing origins cannot mutate or write", async () => {
        login("ADMIN");
        for (const badOrigin of ["https://evil.example", null]) {
            expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "CONFIRMED" }, badOrigin), context)).status).toBe(403);
            expect((await order.DELETE(request("/api/orders/order-1", "DELETE", undefined, badOrigin), context)).status).toBe(403);
            expect((await products.POST(request("/api/admin/products", "POST", {}, badOrigin))).status).toBe(403);
            expect((await product.PATCH(request("/api/admin/products/product-1", "PATCH", {}, badOrigin), productContext)).status).toBe(403);
            expect((await product.DELETE(request("/api/admin/products/product-1", "DELETE", undefined, badOrigin), productContext)).status).toBe(403);
            expect((await upload.POST(request("/api/upload", "POST", undefined, badOrigin))).status).toBe(403);
        }
        noWrites();
    });
    it("AUTH-19 stale admin claim cannot override database role", async () => {
        login("USER", "user-1", "ADMIN");
        expect((await products.GET(request("/api/admin/products"))).status).toBe(403);
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "CONFIRMED" }), context)).status).toBe(403); noWrites();
    });
    it("AUTH-18 deleted user cannot access orders or admin API", async () => {
        login("ADMIN"); mocks.user.findUnique.mockResolvedValue(null);
        expect((await orders.GET(request("/api/orders"))).status).toBe(401);
        expect((await products.GET(request("/api/admin/products"))).status).toBe(401); noWrites();
    });
    it.each([[false, null], [true, "user-1"]] as const)("checkout uses server identity (signed in: %s)", async (signedIn, userId) => {
        if (signedIn) login("USER");
        mocks.product.findMany.mockResolvedValue([{ slug: "item", name: "Item", priceKgs: 100, inStock: true }]);
        mocks.order.create.mockResolvedValue({ id: "order-1", totalPrice: 200, items: [] });
        const body = { name: "Test User", phone: "+996555123456", email: "test@example.com", userId: "victim", cart: [{ slug: "item", quantity: 2, price: 1 }] };
        expect((await orders.POST(request("/api/orders", "POST", body))).status).toBe(201);
        expect(mocks.order.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId, totalPrice: 200 }) }));
    });
    it("AUTH-09 invalid status is rejected without a write", async () => {
        login("ADMIN");
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "INVALID" }), context)).status).toBe(400);
        noWrites();
    });
    it("AUTH-11 role in body cannot grant admin permissions", async () => {
        login("USER");
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "PROCESSING", role: "ADMIN" }), context)).status).toBe(403);
        noWrites();
    });
    it("AUTH-12 guest checkout creates an unowned order", async () => {
        mocks.product.findMany.mockResolvedValue([{ slug: "item", name: "Item", priceKgs: 100, inStock: true }]);
        mocks.order.create.mockResolvedValue({ id: "order-1", totalPrice: 100, items: [] });
        const body = { name: "Test User", phone: "+996555123456", cart: [{ slug: "item", quantity: 1 }] };
        expect((await orders.POST(request("/api/orders", "POST", body))).status).toBe(201);
        expect(mocks.order.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: null }) }));
    });
    it("AUTH-13 checkout uses database price rather than client price", async () => {
        mocks.product.findMany.mockResolvedValue([{ slug: "item", name: "Item", priceKgs: 100, inStock: true }]);
        mocks.order.create.mockResolvedValue({ id: "order-1", totalPrice: 200, items: [] });
        const body = { name: "Test User", phone: "+996555123456", cart: [{ slug: "item", quantity: 2, price: 1 }] };
        expect((await orders.POST(request("/api/orders", "POST", body))).status).toBe(201);
        expect(mocks.order.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ totalPrice: 200, items: { create: [expect.objectContaining({ price: 100, quantity: 2 })] } }) }));
    });
    it.each([[false, 100], [true, 0]])("AUTH-14 checkout rejects unavailable or zero-priced products (stock: %s, price: %s)", async (inStock, priceKgs) => {
        mocks.product.findMany.mockResolvedValue([{ slug: "item", name: "Item", priceKgs, inStock }]);
        const body = { name: "Test User", phone: "+996555123456", cart: [{ slug: "item", quantity: 1 }] };
        expect((await orders.POST(request("/api/orders", "POST", body))).status).toBe(409);
        noWrites();
    });
    it("AUTH-15 user cannot create a product", async () => {
        login("USER");
        expect((await products.POST(request("/api/admin/products", "POST", {}))).status).toBe(403);
        noWrites();
    });
    it("AUTH-16 user cannot update a product", async () => {
        login("USER");
        expect((await product.PATCH(request("/api/admin/products/product-1", "PATCH", { name: "Updated" }), productContext)).status).toBe(403);
        noWrites();
    });
    it("AUTH-17 guest cannot upload", async () => {
        expect((await upload.POST(request("/api/upload", "POST"))).status).toBe(401);
        noWrites();
    });
    it.each(["auth", "database"])("AUTH-21 %s failure fails closed without writing", async (failure) => {
        login("ADMIN");
        if (failure === "auth") mocks.auth.mockRejectedValue(new Error("auth failure"));
        else mocks.user.findUnique.mockRejectedValue(new Error("database failure"));
        expect((await order.PATCH(request("/api/orders/order-1", "PATCH", { status: "PROCESSING" }), context)).status).toBe(500);
        noWrites();
    });
    it("AUTH-22 guest orders are never selected with a null userId", async () => {
        login("USER");
        const guestOrder = { id: "order-1", userId: null };
        mocks.order.findMany.mockImplementation(async ({ where }) => where.userId === guestOrder.userId ? [guestOrder] : []);
        const response = await orders.GET(request("/api/orders?userId="));
        expect(response.status).toBe(200);
        expect((await response.json()).orders).toEqual([]);
        expect(mocks.order.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "user-1" } }));
        mocks.order.findFirst.mockImplementation(async ({ where }) => where.userId === guestOrder.userId ? guestOrder : null);
        expect((await order.GET(request("/api/orders/order-1"), context)).status).toBe(404);
        expect(mocks.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "order-1", userId: "user-1" } }));
        noWrites();
    });
    it("rejects an image with an invalid signature without writing", async () => {
        login("ADMIN");
        const data = new FormData();
        data.set("file", new Blob(["not a PNG"], { type: "image/png" }), "image.png");
        const req = new NextRequest(`${origin}/api/upload`, { method: "POST", headers: { origin }, body: data });
        expect((await upload.POST(req)).status).toBe(400);
        noWrites();
    });
    it("admin can create, update and deactivate products without deleting them", async () => {
        login("ADMIN");
        mocks.product.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: "product-1" });
        mocks.product.create.mockResolvedValue({ id: "product-1" });
        mocks.product.update.mockResolvedValue({ id: "product-1" });
        const body = { slug: "item", name: "Item", category: "PROBIOTIC", description: "Description", priceKgs: 100, shortBenefits: ["Benefit"], images: [{ src: "/item.png", alt: "Item" }] };
        expect((await products.POST(request("/api/admin/products", "POST", body))).status).toBe(200);
        expect((await product.PATCH(request("/api/admin/products/product-1", "PATCH", { name: "Updated" }), productContext)).status).toBe(200);
        expect((await product.DELETE(request("/api/admin/products/product-1", "DELETE"), productContext)).status).toBe(200);
        expect(mocks.product.create).toHaveBeenCalledOnce();
        expect(mocks.product.update).toHaveBeenCalledTimes(2);
        expect(mocks.product.update).toHaveBeenLastCalledWith({ where: { id: "product-1" }, data: { isActive: false } });
        expect(mocks.product.delete).not.toHaveBeenCalled();
    });
    it("admin can upload an image without writing to disk in tests", async () => {
        login("ADMIN");
        const data = new FormData();
        data.set("file", new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" }), "image.png");
        const req = new NextRequest(`${origin}/api/upload`, { method: "POST", headers: { origin }, body: data });
        expect((await upload.POST(req)).status).toBe(200);
        expect(mocks.writeFile).toHaveBeenCalledOnce();
    });
});