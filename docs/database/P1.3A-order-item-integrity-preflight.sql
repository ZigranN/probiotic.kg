-- READ ONLY. A nonzero count blocks a future constraint migration.
-- Does not reveal customer or order content.
SELECT count(*) AS mismatched_order_item_count
FROM public."OrderItem" oi
JOIN public."ProductVariant" v ON v."id" = oi."variantId"
JOIN public."Product" p ON p."id" = v."productId"
WHERE oi."productSlug" IS DISTINCT FROM p."slug";

SELECT count(*) AS legacy_items_without_variant
FROM public."OrderItem" WHERE "variantId" IS NULL;

SELECT count(*) AS orphaned_variant_references
FROM public."OrderItem" oi LEFT JOIN public."ProductVariant" v ON v."id" = oi."variantId"
WHERE oi."variantId" IS NOT NULL AND v."id" IS NULL;

SELECT count(*) AS orphaned_order_item_products
FROM public."OrderItem" i LEFT JOIN public."Product" p ON p."slug" = i."productSlug"
WHERE p."id" IS NULL;

SELECT count(*) AS orphaned_variant_products
FROM public."ProductVariant" v LEFT JOIN public."Product" p ON p."id" = v."productId"
WHERE p."id" IS NULL;

-- The separate P1.3A.2 SQL rechecks under locks; this report cannot replace it.