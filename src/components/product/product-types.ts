export interface CartProduct {
    id: string;
    slug: string;
    name: string;
    priceKgs: number;
    images: unknown;
}

export function firstProductImage(images: unknown): { src: string; alt?: string } | null {
    if (!Array.isArray(images)) return null;
    const image: unknown = images[0];
    if (!image || typeof image !== "object" || !("src" in image) || typeof image.src !== "string") return null;
    return {
        src: image.src,
        alt: "alt" in image && typeof image.alt === "string" ? image.alt : undefined,
    };
}