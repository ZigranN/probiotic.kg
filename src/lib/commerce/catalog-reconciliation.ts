import { catalog } from './catalog-manifest';

export type ExistingVariant = { sku: string; productSlug: string; priceKgs: number; availability: string };

// Pure planning only: existing values are never overwritten.
export function planVariants(existing: readonly ExistingVariant[]) {
  const bySku = new Map<string, ExistingVariant>();
  for (const item of existing) {
    if (bySku.has(item.sku)) throw new Error(`Duplicate SKU in catalog snapshot: ${item.sku}`);
    bySku.set(item.sku, item);
  }
  const create: { productSlug: string; sku: string; priceKgs: number }[] = [];
  const conflicts: string[] = [];
  for (const product of catalog) for (const variant of product.variants) {
    const found = bySku.get(variant.sku);
    if (found && found.productSlug !== product.slug) conflicts.push(variant.sku);
    else if (!found) create.push({ productSlug: product.slug, sku: variant.sku, priceKgs: variant.priceKgs });
  }
  return { create, conflicts };
}