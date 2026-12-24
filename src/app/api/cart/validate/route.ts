import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { products as contentProducts } from "@/lib/content";

const schema = z.object({ items: z.array(z.object({
    slug: z.string().min(1).max(200),
    variantId: z.string().min(1).max(200).optional(),
    quantity: z.number().int().min(1).max(100),
}).strict()).min(1).max(50) }).strict();

export async function POST(request: Request) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Некорректная корзина" }, { status: 400 });
    try {
        const products = await prisma.product.findMany({
            where: { slug: { in: parsed.data.items.map(item => item.slug) }, isActive: true },
            select: { id: true, slug: true, name: true, priceKgs: true, inStock: true, images: true,
                saleVariants: { select: { id: true, sku: true, name: true, priceKgs: true, kind: true, availability: true, isActive: true } } },
        });
        const items = parsed.data.items.map(item => {
            const product = products.find(p => p.slug === item.slug);
            if (!product || !product.inStock) throw new Error("unavailable");
            const variant = item.variantId ? product.saleVariants.find(v => v.id === item.variantId) : undefined;
            if (item.variantId && (!variant || !variant.isActive || variant.kind !== "FIXED" || variant.availability !== "IN_STOCK")) throw new Error("unavailable");
            if (!item.variantId && (!product.inStock || product.saleVariants.length > 0)) throw new Error("unavailable");
            const price = variant?.priceKgs ?? product.priceKgs;
            if (!Number.isSafeInteger(price) || price <= 0) throw new Error("unavailable");
            const images = Array.isArray(product.images) ? product.images.flatMap(image => {
                if (typeof image === "string") return [image];
                if (image && typeof image === "object" && !Array.isArray(image) && typeof image.src === "string") return [image.src];
                return [];
            }) : contentProducts.find(p => p.slug === product.slug)?.images.map(image => image.src) ?? [];
            return { slug: product.slug, variantId: variant?.id, sku: variant?.sku, name: variant ? `${product.name} — ${variant.name}` : product.name, quantity: item.quantity, price, image: images[0] || null };
        });
        return NextResponse.json({ items, total: items.reduce((sum, item) => sum + item.price * item.quantity, 0) }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        if (error instanceof Error && error.message === "unavailable") return NextResponse.json({ error: "Товар или вариант недоступен. Обновите корзину." }, { status: 409 });
        return NextResponse.json({ error: "Каталог временно недоступен" }, { status: 503 });
    }
}