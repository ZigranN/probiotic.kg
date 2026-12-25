import "server-only";
import { prisma } from "@/lib/prisma";
import { products, type Product } from "@/lib/content";

export type CommerceVariant = {
    id: string;
    sku: string;
    name: string;
    unitLabel: string;
    unitsPerPack: number;
    priceKgs: number;
    availability: "IN_STOCK" | "OUT_OF_STOCK" | "PREORDER";
    isDefault: boolean;
    kind: "FIXED" | "CONFIGURABLE_BUNDLE";
};

const select = {
    id: true, slug: true, name: true, description: true, images: true,
    category: true, productCategory: { select: { id: true, name: true, isActive: true } }, heroTag: true, packInfo: true, subtitle: true, composition: true,
    shortBenefits: true, howToUse: true, cautions: true, faq: true, seoTitle: true, seoDescription: true, relatedSlugs: true,
    priceKgs: true, oldPriceKgs: true, inStock: true, isActive: true,
    saleVariants: {
        orderBy: { sortOrder: "asc" as const },
        select: { id: true, sku: true, name: true, unitLabel: true, unitsPerPack: true, priceKgs: true, availability: true, isDefault: true, kind: true, isActive: true },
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
    const pricedVariants = variants.filter((variant) => variant.priceKgs > 0);
    const availableVariants = pricedVariants.filter((variant) => variant.availability === "IN_STOCK");
    const strings = (value: unknown, fallback: string[] | undefined) => Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string") : fallback;
    const faq = Array.isArray(row.faq) ? row.faq.flatMap((item) => {
        if (item && typeof item === "object" && !Array.isArray(item)
            && typeof item.question === "string" && typeof item.answer === "string") {
            return [{ question: item.question, answer: item.answer }];
        }
        return [];
    }) : [];
    const merged = { ...content, name: row.name, description: row.description,
        subtitle: row.subtitle ?? content.subtitle, composition: row.composition ?? content.composition,
        shortBenefits: strings(row.shortBenefits, content.shortBenefits) ?? [],
        howToUse: strings(row.howToUse, content.howToUse), cautions: strings(row.cautions, content.cautions),
        relatedSlugs: strings(row.relatedSlugs, content.relatedSlugs),
        seoTitle: row.seoTitle ?? content.seoTitle, seoDescription: row.seoDescription ?? content.seoDescription, faq,
        images: Array.isArray(row.images) ? images : content.images };
    return { ...row, name: row.name, description: row.description,
        images: merged.images, content: merged,
        oldPriceKgs: row.saleVariants.length ? null : row.oldPriceKgs,
        variants, displayPrice: (availableVariants.length ? availableVariants : pricedVariants).length
            ? Math.min(...(availableVariants.length ? availableVariants : pricedVariants).map((variant) => variant.priceKgs))
            : row.saleVariants.length ? 0 : row.priceKgs,
        priceVaries: new Set((availableVariants.length ? availableVariants : pricedVariants).map((variant) => variant.priceKgs)).size > 1,
        available: row.inStock && (row.saleVariants.length === 0 ? row.priceKgs > 0 : availableVariants.length > 0),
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