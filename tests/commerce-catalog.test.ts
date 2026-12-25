import { describe, expect, it } from 'vitest';
import { catalog, legacyFlavors, preservedWithoutVariants } from '../src/lib/commerce/catalog-manifest';
import { validateArgumentBundle } from '../src/lib/commerce/catalog-validation';
import { deliveryMethods } from '../src/lib/commerce/delivery-rules';
import { planVariants } from '../src/lib/commerce/catalog-reconciliation';

const variants = catalog.flatMap(product => product.variants);

describe('offline commerce catalog', () => {
  it('has 16 unique SKUs and one default per product', () => {
    expect(variants).toHaveLength(16);
    expect(new Set(variants.map(v => v.sku)).size).toBe(16);
    for (const product of catalog) expect(product.variants.filter(v => v.isDefault)).toHaveLength(1);
  });
  it('matches approved prices and pack sizes', () => {
    expect(variants.map(v => [v.unitsPerPack, v.priceKgs])).toEqual([
      [1,650],[10,6025],[1,350],[10,2800],[20,5525],[40,10625],
      [1,200],[1,200],[50,6375],[50,7225],[1,2800],[1,2800],[1,2800],[1,2800],[4,10625],[2,1500],
    ]);
  });
  it('keeps both trillion packages on one product with soft default', () => {
    const product = catalog.find(p => p.slug === 'maxilin-trillion')!;
    const soft = product.variants.find(v => v.sku === 'MAX-TRI-SOFT-50')!;
    const box = product.variants.find(v => v.sku === 'MAX-TRI-BOX-50')!;
    expect(soft.isDefault).toBe(true); expect(soft.availability).toBe('IN_STOCK');
    expect(box.availability).toBe('OUT_OF_STOCK'); expect(box.priceKgs - soft.priceKgs).toBe(850);
  });
  it('validates mixed bundles, rejects foreign and invalid quantities', () => {
    expect(validateArgumentBundle([{ sku: 'ARG-MINT-01', quantity: 2 }, { sku: 'ARG-CLOVE-01', quantity: 2 }])).toBe(true);
    for (const quantity of [-1, 1.5, 0, 3]) expect(validateArgumentBundle([{ sku: 'ARG-MINT-01', quantity }])).toBe(false);
    expect(validateArgumentBundle([{ sku: 'OTHER', quantity: 4 }])).toBe(false);
  });
  it('calculates delivery over the whole basket at the threshold', () => {
    expect(deliveryMethods('KG', [4999])).toEqual(['PICKUP']);
    expect(deliveryMethods('KG', [5000])).toEqual(['PICKUP', 'FREE_DELIVERY']);
    expect(deliveryMethods('KG', [5001])).toEqual(['PICKUP', 'FREE_DELIVERY']);
    expect(deliveryMethods('KG', [2800, 2200])).toContain('FREE_DELIVERY');
    for (const total of [4999, 5000, 5001, 99999]) expect(deliveryMethods('RU', [total])).toEqual(['MANAGER']);
  });
  it('preserves legacy cards and does not overwrite existing variants', () => {
    expect(Object.keys(legacyFlavors)).toHaveLength(4);
    expect(preservedWithoutVariants).toEqual(['vitgrass', 'maxilin-candles-classic']);
    const existing = catalog.flatMap(p => p.variants.map(v => ({ sku: v.sku, productSlug: p.slug, priceKgs: 1, availability: 'PREORDER' })));
    expect(planVariants(existing)).toEqual({ create: [], conflicts: [] });
    expect(planVariants([{ ...existing[0], productSlug: 'other' }]).conflicts).toContain(existing[0].sku);
  });
  it('provides descriptions and positive price for new products', () => {
    for (const product of catalog.filter(p => !p.existing)) {
      expect(product.description).toBeTruthy();
      expect(product.variants.every(v => v.priceKgs > 0)).toBe(true);
    }
  });
  it('rejects duplicate snapshot SKUs instead of silently choosing a product', () => {
    const item = { sku: 'ARG-MINT-01', productSlug: 'l-arginine-sublingual-gel', priceKgs: 2800, availability: 'OUT_OF_STOCK' };
    expect(() => planVariants([item, { ...item, productSlug: 'another-product' }])).toThrow('Duplicate SKU');
  });
  it('produces deterministic plans and leaves unconfirmed availability unchanged', () => {
    const existing = [{ sku: 'ARG-MINT-01', productSlug: 'l-arginine-sublingual-gel', priceKgs: 3100, availability: 'PREORDER' }];
    const snapshot = structuredClone(existing);
    expect(planVariants(existing)).toEqual(planVariants(existing));
    expect(existing).toEqual(snapshot);
    expect(planVariants(existing).create.map(v => v.sku)).not.toContain('ARG-MINT-01');
  });
});