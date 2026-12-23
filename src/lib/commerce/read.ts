import "server-only";
import { prisma } from "@/lib/prisma";
import { products, type Product } from "@/lib/content";

export type CommerceVariant = {
    id: string;
    sku: string;
    name: string;
    priceKgs: number;
    availability: "IN_STOCK" | "OUT_OF_STOCK" | "PREORDER";
    isDefault: boolean;
    kind: "FIXED" | "CONFIGURABLE_BUNDLE";
};

const select = {
    id: true, slug: true, name: true, description: true, images: true,
    category: true, heroTag: true, packInfo: true,
    priceKgs: true, oldPriceKgs: true, inStock: true, isActive: true,
    saleVariants: {
        orderBy: { sortOrder: "asc" as const },
        select: { id: true, sku: true, name: true, priceKgs: true, availability: true, isDefault: true, kind: true, isActive: true },
    },
} as const;

type Row = NonNullable<Awaited<ReturnType<typeof fetchProduct>>>;
async function fetchProduct(slug: string) {
    return prisma.product.findUnique({ where: { slug }, select });
}

function present(row: Row) {
    const original = products.find((item) => item.slug === row.slug);
    const images = Array.isArray(row.images) ? row.images.flatMap((image) => {
        if (typeof image === "string") return [{ src: image, alt: row.name }];
        if (image && typeof image === "object" && !Array.isArray(image) && typeof image.src === "string") {
            return [{ src: image.src, alt: typeof image.alt === "string" ? image.alt : row.name }];
        }
        return [];
    }) : [];
    const content: Product = original ?? {
        slug: row.slug, name: row.name, category: row.category === "CANDLES" ? "candles" : row.category === "ACTIVES" ? "actives" : "probiotic",
        description: row.description, shortBenefits: [], images, variants: [], availability: "check", priceKgs: row.priceKgs,
    };
    const variants = row.saleVariants.filter((variant) => variant.isActive && variant.kind === "FIXED");
    return { ...row, name: row.name, description: original?.description ?? row.description,
        images: images.length ? images : content.images, content: { ...content, name: row.name, images: images.length ? images : content.images },
        variants, displayPrice: variants.length ? Math.min(...variants.map((variant) => variant.priceKgs)) : row.priceKgs,
        available: row.inStock && (row.saleVariants.length === 0 || variants.some((variant) => variant.availability === "IN_STOCK")),
    };
}

export async function readCommerceProduct(slug: string) {
    const product = await fetchProduct(slug);
    return product?.isActive ? present(product) : null;
}

export async function readCommerceCatalog() {
    const rows = await prisma.product.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select });
    return rows.filter((row) => row.isActive).map(present);
}