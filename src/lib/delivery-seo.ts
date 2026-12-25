import { kyrgyzstanDelivery } from "./commerce/delivery-rules";

export const deliverySummary = `По Кыргызстану доставка бесплатная при заказе от ${kyrgyzstanDelivery.freeShippingThresholdKgs} сом; при меньшей сумме доступен самовывоз. За пределами Кыргызстана бесплатная доставка не предоставляется, условия согласуются с менеджером.`;

type OfferCommerce = {
    inStock: boolean;
    priceKgs: number;
    variants: { sku: string; priceKgs: number; availability: "IN_STOCK" | "OUT_OF_STOCK" | "PREORDER"; isDefault: boolean }[];
};

export function productOffer(commerce: OfferCommerce, url: string, currency: string) {
    const variant = commerce.variants.find((item) => item.isDefault) ?? commerce.variants[0];
    const price = variant?.priceKgs ?? commerce.priceKgs;
    if (price <= 0) return undefined;

    const availability = !commerce.inStock ? "OutOfStock" : variant
        ? { IN_STOCK: "InStock", OUT_OF_STOCK: "OutOfStock", PREORDER: "PreOrder" }[variant.availability]
        : undefined;

    return {
        "@type": "Offer",
        url,
        price: String(price),
        priceCurrency: currency,
        ...(variant ? { sku: variant.sku } : {}),
        ...(availability ? { availability: `https://schema.org/${availability}` } : {}),
    };
}