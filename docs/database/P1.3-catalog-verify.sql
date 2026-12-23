-- Только чтение: не раскрывает данные покупателей.
SELECT count(*) AS products FROM public."Product";
SELECT "slug", "id", "inStock" FROM public."Product" ORDER BY "slug";
SELECT p."slug", v."sku", v."priceKgs", v."availability", v."isDefault"
FROM public."ProductVariant" v JOIN public."Product" p ON p."id" = v."productId"
ORDER BY p."slug", v."sku";
SELECT "slug", "name" FROM public."Brand" ORDER BY "slug";
SELECT "slug", "name" FROM public."ProductCategory" ORDER BY "slug";
SELECT "countryCode", "freeShippingThresholdKgs", "pickupAvailable", "freeShippingAvailable"
FROM public."DeliverySettings" ORDER BY "countryCode";

-- BLOCKING: returns only canonical identities that are missing.
WITH expected(slug) AS (VALUES
 ('maxilin-liquid'),('maxilin-dry'),('maxilin-trillion'),
 ('l-arginine-sublingual-gel'),('probiotic-toothpaste-day-night'),
 ('l-arginine-gvozdika'),('l-arginine-myata'),('l-arginine-tmin'),
 ('l-arginine-tmin-gvozdika'),('vitgrass'),('maxilin-candles-classic')
)
SELECT e.slug AS missing_product FROM expected e
LEFT JOIN public."Product" p ON p."slug" = e.slug WHERE p."id" IS NULL;

-- BLOCKING: missing SKU or SKU assigned to a different canonical product.
-- Price changes may be intentional administrator changes: report as warnings.
WITH expected(sku, slug, price) AS (VALUES
 ('MAX-LIQ-500','maxilin-liquid',650),('MAX-LIQ-500-X10','maxilin-liquid',6025),
 ('MAX-DRY-01','maxilin-dry',350),('MAX-DRY-10','maxilin-dry',2800),
 ('MAX-DRY-20','maxilin-dry',5525),('MAX-DRY-40','maxilin-dry',10625),
 ('MAX-TRI-APPLE-01','maxilin-trillion',200),('MAX-TRI-PASSION-01','maxilin-trillion',200),
 ('MAX-TRI-SOFT-50','maxilin-trillion',6375),('MAX-TRI-BOX-50','maxilin-trillion',7225),
 ('ARG-CUMIN-01','l-arginine-sublingual-gel',2800),('ARG-CUMIN-CLOVE-01','l-arginine-sublingual-gel',2800),
 ('ARG-CLOVE-01','l-arginine-sublingual-gel',2800),('ARG-MINT-01','l-arginine-sublingual-gel',2800),
 ('ARG-MIX-04','l-arginine-sublingual-gel',10625),('PASTE-DAY-NIGHT-02','probiotic-toothpaste-day-night',1500)
)
SELECT e.sku, e.slug AS expected_product, p."slug" AS actual_product,
       e.price AS initial_price, v."priceKgs" AS actual_price,
       CASE WHEN v."id" IS NULL THEN 'BLOCKING: missing SKU'
            WHEN p."slug" IS DISTINCT FROM e.slug THEN 'BLOCKING: wrong product'
            WHEN v."priceKgs" <> e.price THEN 'WARNING: changed price'
            ELSE 'OK' END AS result
FROM expected e LEFT JOIN public."ProductVariant" v ON v."sku" = e.sku
LEFT JOIN public."Product" p ON p."id" = v."productId" ORDER BY e.sku;

-- BLOCKING: independent foreign keys do not enforce this invariant.
SELECT count(*) AS mismatched_order_items
FROM public."OrderItem" oi JOIN public."ProductVariant" v ON v."id" = oi."variantId"
JOIN public."Product" p ON p."id" = v."productId"
WHERE oi."productSlug" <> p."slug";

SELECT "sku", count(*) AS occurrences FROM public."ProductVariant"
GROUP BY "sku" HAVING count(*) > 1;

-- WARNING: OUT_OF_STOCK for unconfirmed SKUs is a fail-closed default, not stock evidence.
SELECT "sku", "availability" FROM public."ProductVariant"
WHERE "sku" IN ('MAX-LIQ-500','MAX-LIQ-500-X10','MAX-DRY-01','MAX-DRY-10',
 'MAX-DRY-20','MAX-DRY-40','MAX-TRI-APPLE-01','MAX-TRI-PASSION-01',
 'ARG-CUMIN-01','ARG-CUMIN-CLOVE-01','ARG-CLOVE-01','ARG-MINT-01',
 'ARG-MIX-04','PASTE-DAY-NIGHT-02') ORDER BY "sku";

-- WARNING: absence of image records does not establish whether JSON images are usable.
SELECT p."slug", p."images", count(i."id") AS image_records
FROM public."Product" p LEFT JOIN public."ProductImage" i ON i."productId" = p."id"
WHERE p."slug" IN ('maxilin-trillion','probiotic-toothpaste-day-night')
GROUP BY p."id", p."slug", p."images";

-- BLOCKING: inspect canonical brand/category associations before accepting bootstrap.
SELECT p."slug", b."slug" AS brand, c."slug" AS category
FROM public."Product" p LEFT JOIN public."Brand" b ON b."id" = p."brandId"
LEFT JOIN public."ProductCategory" c ON c."id" = p."productCategoryId"
WHERE p."slug" IN ('maxilin-liquid','maxilin-dry','maxilin-trillion',
 'l-arginine-sublingual-gel','probiotic-toothpaste-day-night') ORDER BY p."slug";