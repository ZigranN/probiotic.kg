import { z } from 'zod';

const text = z.string().trim().min(1).max(10000);
const optionalText = z.string().max(10000).nullable().optional();
const list = z.array(text).max(100);
const price = z.union([
    z.number().int().min(0).max(2147483647),
    z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(2147483647)),
]);

export const productSchema = z.object({
    slug: text.max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: text.max(500),
    category: z.enum(['PROBIOTIC', 'CANDLES', 'ACTIVES']),
    productCategoryId: z.string().trim().min(1).max(200).nullable().optional(),
    brandId: z.string().trim().min(1).max(200).nullable().optional(),
    sortOrder: z.number().int().min(-2147483648).max(2147483647).optional(),
    heroTag: optionalText,
    form: optionalText,
    packInfo: optionalText,
    description: text,
    subtitle: optionalText,
    composition: optionalText,
    seoTitle: optionalText,
    seoDescription: optionalText,
    relatedSlugs: list.nullable().optional(),
    oldPriceKgs: z.union([price, z.literal('').transform(() => null), z.null()]).optional(),
    priceKgs: price,
    inStock: z.boolean().optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    shortBenefits: list,
    forWhom: list.nullable().optional(),
    keyNotes: list.nullable().optional(),
    howToUse: list.nullable().optional(),
    cautions: list.nullable().optional(),
    storage: list.nullable().optional(),
    images: z.array(z.object({ src: text.max(2048), alt: z.string().max(500) }).strict()).max(100),
}).strict();

export const productUpdateSchema = productSchema.partial().refine(value => Object.keys(value).length > 0);