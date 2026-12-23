import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync('docs/database/P1.2-commerce-additive.sql', 'utf8');
const statements = sql.replace(/--[^\n]*/g, '');

describe('commerce migration static structure', () => {
  it('uses a transaction and bounded waits', () => {
    expect(statements).toMatch(/^\s*BEGIN;/);
    expect(statements).toMatch(/COMMIT;\s*$/);
    expect(statements).toContain("SET LOCAL lock_timeout = '5s'");
    expect(statements).toContain("SET LOCAL statement_timeout = '60s'");
  });

  it('contains no destructive statements or seed', () => {
    expect(statements).not.toMatch(/\b(?:DROP\s+(?:TABLE|COLUMN|TYPE|CONSTRAINT)|TRUNCATE|DELETE\s+FROM|ALTER\s+COLUMN\s+\S+\s+TYPE|INSERT\s+INTO|UPDATE\s+"Product"\s+SET)\b/i);
  });

  it('creates expected models and enums', () => {
    for (const name of ['Brand', 'ProductCategory', 'ProductVariant', 'ProductImage', 'DeliverySettings']) {
      expect(statements).toContain(`CREATE TABLE "${name}"`);
    }
    for (const name of ['ProductAvailability', 'VariantKind']) {
      expect(statements).toContain(`CREATE TYPE "${name}" AS ENUM`);
    }
  });

  it('defines each required check', () => {
    for (const name of ['ProductVariant_units_positive_check', 'ProductVariant_price_nonnegative_check', 'ProductVariant_old_price_nonnegative_check', 'ProductVariant_stock_price_positive_check', 'ProductVariant_sku_nonblank_check', 'ProductVariant_name_nonblank_check', 'ProductCategory_no_self_parent_check', 'OrderItem_units_snapshot_positive_check', 'DeliverySettings_threshold_nonnegative_check', 'DeliverySettings_free_threshold_required_check', 'DeliverySettings_country_code_check']) {
      expect(statements).toContain(`CONSTRAINT "${name}" CHECK`);
    }
  });

  it('restricts uniqueness only to active defaults and primary images', () => {
    expect(statements).toContain('ON "ProductVariant"("productId") WHERE "isActive" = true AND "isDefault" = true');
    expect(statements).toContain('ON "ProductImage"("productId") WHERE "isPrimary" = true');
    expect(statements).toMatch(/CREATE UNIQUE INDEX "ProductVariant_active_default_unique"/);
    expect(statements).toMatch(/CREATE UNIQUE INDEX "ProductImage_primary_unique"/);
  });

  it('checks original product and order item snapshots in both directions', () => {
    expect(statements.match(/EXCEPT ALL/g)).toHaveLength(4);
    expect(statements).toContain('LOCK TABLE public."Product", public."OrderItem"');
  });
});

describe('order item ownership migration static structure', () => {
  const migration = readFileSync('docs/database/P1.3A.2-order-item-ownership.sql', 'utf8');
  const schema = readFileSync('prisma/schema.prisma', 'utf8');

  it('links variant and product identity through composite keys', () => {
    expect(migration).toContain('ON public."ProductVariant"("id", "productId")');
    expect(migration).toContain('ON public."Product"("id", "slug")');
    expect(migration).toContain('FOREIGN KEY ("variantId", "variantProductId")');
    expect(migration).toContain('FOREIGN KEY ("variantProductId", "productSlug")');
    expect(schema).toContain('@@unique([id, productId])');
    expect(schema).toContain('@@unique([id, slug])');
  });

  it('preserves nullable legacy variants and aborts on invalid history', () => {
    expect(migration).toContain('CHECK ("variantId" IS NULL OR "variantProductId" IS NOT NULL)');
    expect(migration).toContain('vp."id" IS DISTINCT FROM p."id"');
    expect(migration).toContain('WHERE i."variantId" = v."id"');
    expect(migration).not.toMatch(/\b(?:DELETE\s+FROM|TRUNCATE|DROP)\b/i);
    expect(schema).toMatch(/variantProductId\s+String\?/);
  });

  it('keeps set-null deletion and uses deferred ownership checks', () => {
    expect(schema).toMatch(/variant\s+ProductVariant\?\s+@relation\(fields: \[variantId\], references: \[id\], onDelete: SetNull\)/);
    expect(migration.match(/ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED/g)).toHaveLength(2);
    expect(migration).toContain('SET CONSTRAINTS ALL IMMEDIATE');
  });
});