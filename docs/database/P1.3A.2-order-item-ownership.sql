-- Custom SQL: Prisma cannot express these overlapping, deferred foreign keys.
-- Preserve this script when generating future migrations; review drift explicitly.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

LOCK TABLE public."Product", public."ProductVariant", public."OrderItem" IN ACCESS EXCLUSIVE MODE;

-- Check under the same locks used for backfill and constraint installation.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public."OrderItem" i
    LEFT JOIN public."Product" p ON p."slug" = i."productSlug"
    LEFT JOIN public."ProductVariant" v ON v."id" = i."variantId"
    LEFT JOIN public."Product" vp ON vp."id" = v."productId"
    WHERE p."id" IS NULL OR (i."variantId" IS NOT NULL AND
      (v."id" IS NULL OR vp."id" IS NULL OR vp."id" IS DISTINCT FROM p."id"))
  ) THEN
    RAISE EXCEPTION 'Invalid historical order item product or variant ownership';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public."ProductVariant" v
    LEFT JOIN public."Product" p ON p."id" = v."productId"
    WHERE p."id" IS NULL
  ) THEN
    RAISE EXCEPTION 'Invalid historical variant product reference';
  END IF;
END $$;

ALTER TABLE public."OrderItem" ADD COLUMN "variantProductId" TEXT;
UPDATE public."OrderItem" i SET "variantProductId" = v."productId"
FROM public."ProductVariant" v WHERE i."variantId" = v."id";

CREATE UNIQUE INDEX "Product_id_slug_key" ON public."Product"("id", "slug");
CREATE UNIQUE INDEX "ProductVariant_id_productId_key" ON public."ProductVariant"("id", "productId");

ALTER TABLE public."OrderItem"
  ADD CONSTRAINT "OrderItem_variant_product_required_check"
    CHECK ("variantId" IS NULL OR "variantProductId" IS NOT NULL),
  ADD CONSTRAINT "OrderItem_variant_ownership_fkey"
    FOREIGN KEY ("variantId", "variantProductId")
    REFERENCES public."ProductVariant"("id", "productId")
    ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT "OrderItem_variant_product_slug_fkey"
    FOREIGN KEY ("variantProductId", "productSlug")
    REFERENCES public."Product"("id", "slug")
    ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- Force validation before COMMIT, including deferred checks.
SET CONSTRAINTS ALL IMMEDIATE;
COMMIT;