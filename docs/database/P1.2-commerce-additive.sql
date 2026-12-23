-- Черновик для независимой проверки; до применения необходим baseline и backup.
-- Prisma не управляет дополнительными CHECK и частичными индексами: сохранять при миграциях.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = public, pg_catalog;

DO $$
DECLARE n text;
BEGIN
  FOREACH n IN ARRAY ARRAY['Product', 'OrderItem'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
      WHERE s.nspname = 'public' AND c.relname = n AND c.relkind = 'r') THEN
      RAISE EXCEPTION 'Отсутствует исходная таблица public.%', n;
    END IF;
  END LOOP;
END $$;

LOCK TABLE public."Product", public."OrderItem" IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE n text;
BEGIN
  FOREACH n IN ARRAY ARRAY['Brand','ProductCategory','ProductVariant','ProductImage','DeliverySettings'] LOOP
    IF to_regclass(format('public.%I', n)) IS NOT NULL OR EXISTS
      (SELECT 1 FROM pg_type t JOIN pg_namespace s ON s.oid=t.typnamespace WHERE s.nspname='public' AND t.typname=n) THEN
      RAISE EXCEPTION 'Конфликт объекта public.%', n;
    END IF;
  END LOOP;
  FOREACH n IN ARRAY ARRAY['ProductAvailability','VariantKind'] LOOP
    IF EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace s ON s.oid=t.typnamespace WHERE s.nspname='public' AND t.typname=n) THEN
      RAISE EXCEPTION 'Конфликт типа public.%', n;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM information_schema.columns c JOIN (VALUES
    ('Product','brandId'),('Product','productCategoryId'),('Product','isActive'),('Product','isFeatured'),('Product','sortOrder'),
    ('OrderItem','variantId'),('OrderItem','skuSnapshot'),('OrderItem','variantNameSnapshot'),('OrderItem','unitLabelSnapshot'),('OrderItem','unitsPerPackSnapshot'),('OrderItem','configurationSnapshot')
  ) AS v(t,col) ON c.table_schema='public' AND c.table_name=v.t AND c.column_name=v.col) THEN
    RAISE EXCEPTION 'Новая колонка уже существует; требуется сверка';
  END IF;
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
    AND (table_name,column_name) IN (('Product','id'),('OrderItem','id'))
    AND data_type='text' AND is_nullable='NO') <> 2 THEN
    RAISE EXCEPTION 'Несовместимые исходные идентификаторы';
  END IF;
END $$;

-- Снимки видны только в этой транзакции и не выводят содержимое данных.
CREATE TEMP TABLE p12_product_before ON COMMIT DROP AS SELECT to_jsonb(p) AS row_data FROM public."Product" p;
CREATE TEMP TABLE p12_orderitem_before ON COMMIT DROP AS SELECT to_jsonb(i) AS row_data FROM public."OrderItem" i;

-- Далее SQL, сформированный Prisma 6.19.2 сравнением двух локальных схем.
-- CreateEnum
CREATE TYPE "ProductAvailability" AS ENUM ('IN_STOCK', 'OUT_OF_STOCK', 'PREORDER');

-- CreateEnum
CREATE TYPE "VariantKind" AS ENUM ('FIXED', 'CONFIGURABLE_BUNDLE');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "brandId" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "productCategoryId" TEXT,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "configurationSnapshot" JSONB,
ADD COLUMN     "skuSnapshot" TEXT,
ADD COLUMN     "unitLabelSnapshot" TEXT,
ADD COLUMN     "unitsPerPackSnapshot" INTEGER,
ADD COLUMN     "variantId" TEXT,
ADD COLUMN     "variantNameSnapshot" TEXT;

-- CreateTable
CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "logoUrl" TEXT,
    "websiteUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductCategory" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "parentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unitLabel" TEXT NOT NULL,
    "unitsPerPack" INTEGER NOT NULL DEFAULT 1,
    "flavor" TEXT,
    "packagingType" TEXT,
    "kind" "VariantKind" NOT NULL DEFAULT 'FIXED',
    "priceKgs" INTEGER NOT NULL,
    "oldPriceKgs" INTEGER,
    "availability" "ProductAvailability" NOT NULL DEFAULT 'OUT_OF_STOCK',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverySettings" (
    "id" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "freeShippingThresholdKgs" INTEGER,
    "pickupAvailable" BOOLEAN NOT NULL DEFAULT false,
    "freeShippingAvailable" BOOLEAN NOT NULL DEFAULT false,
    "carrierUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliverySettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");

-- CreateIndex
CREATE INDEX "Brand_isActive_sortOrder_idx" ON "Brand"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ProductCategory_slug_key" ON "ProductCategory"("slug");

-- CreateIndex
CREATE INDEX "ProductCategory_parentId_idx" ON "ProductCategory"("parentId");

-- CreateIndex
CREATE INDEX "ProductCategory_isActive_sortOrder_idx" ON "ProductCategory"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_isActive_sortOrder_idx" ON "ProductVariant"("productId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "ProductImage_productId_sortOrder_idx" ON "ProductImage"("productId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "DeliverySettings_countryCode_key" ON "DeliverySettings"("countryCode");

-- CreateIndex
CREATE INDEX "Product_brandId_idx" ON "Product"("brandId");

-- CreateIndex
CREATE INDEX "Product_productCategoryId_idx" ON "Product"("productCategoryId");

-- CreateIndex
CREATE INDEX "Product_isActive_sortOrder_idx" ON "Product"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Product_isFeatured_idx" ON "Product"("isFeatured");

-- CreateIndex
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem"("variantId");

-- AddForeignKey
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ProductCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_productCategoryId_fkey" FOREIGN KEY ("productCategoryId") REFERENCES "ProductCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_units_positive_check" CHECK ("unitsPerPack" > 0),
  ADD CONSTRAINT "ProductVariant_price_nonnegative_check" CHECK ("priceKgs" >= 0),
  ADD CONSTRAINT "ProductVariant_old_price_nonnegative_check" CHECK ("oldPriceKgs" IS NULL OR "oldPriceKgs" >= 0),
  ADD CONSTRAINT "ProductVariant_stock_price_positive_check" CHECK (NOT ("isActive" AND "availability" = 'IN_STOCK') OR "priceKgs" > 0),
  ADD CONSTRAINT "ProductVariant_sku_nonblank_check" CHECK ("sku" ~ '[^[:space:]]'),
  ADD CONSTRAINT "ProductVariant_name_nonblank_check" CHECK ("name" ~ '[^[:space:]]');
ALTER TABLE "ProductCategory" ADD CONSTRAINT "ProductCategory_no_self_parent_check" CHECK ("parentId" IS NULL OR "parentId" <> "id");
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_units_snapshot_positive_check" CHECK ("unitsPerPackSnapshot" IS NULL OR "unitsPerPackSnapshot" > 0);
ALTER TABLE "DeliverySettings"
  ADD CONSTRAINT "DeliverySettings_threshold_nonnegative_check" CHECK ("freeShippingThresholdKgs" IS NULL OR "freeShippingThresholdKgs" >= 0),
  ADD CONSTRAINT "DeliverySettings_free_threshold_required_check" CHECK (NOT "freeShippingAvailable" OR "freeShippingThresholdKgs" IS NOT NULL),
  ADD CONSTRAINT "DeliverySettings_country_code_check" CHECK ("countryCode" COLLATE "C" ~ '^[A-Z]{2}$');

CREATE UNIQUE INDEX "ProductVariant_active_default_unique" ON "ProductVariant"("productId") WHERE "isActive" = true AND "isDefault" = true;
CREATE UNIQUE INDEX "ProductImage_primary_unique" ON "ProductImage"("productId") WHERE "isPrimary" = true;

DO $$
DECLARE n text;
BEGIN
  FOREACH n IN ARRAY ARRAY['Brand','ProductCategory','ProductVariant','ProductImage','DeliverySettings'] LOOP
    IF to_regclass(format('public.%I',n)) IS NULL THEN RAISE EXCEPTION 'Нет таблицы %', n; END IF;
  END LOOP;
  FOREACH n IN ARRAY ARRAY['ProductAvailability','VariantKind'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace s ON s.oid=t.typnamespace WHERE s.nspname='public' AND t.typname=n AND t.typtype='e') THEN
      RAISE EXCEPTION 'Нет enum %', n;
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM information_schema.columns c JOIN (VALUES
    ('Product','brandId'),('Product','productCategoryId'),('Product','isActive'),('Product','isFeatured'),('Product','sortOrder'),
    ('OrderItem','variantId'),('OrderItem','skuSnapshot'),('OrderItem','variantNameSnapshot'),('OrderItem','unitLabelSnapshot'),('OrderItem','unitsPerPackSnapshot'),('OrderItem','configurationSnapshot')
  ) v(t,col) ON c.table_schema='public' AND c.table_name=v.t AND c.column_name=v.col) <> 11 THEN
    RAISE EXCEPTION 'Не все новые колонки созданы';
  END IF;
  IF (SELECT count(*) FROM pg_constraint c JOIN pg_namespace s ON s.oid=c.connamespace WHERE s.nspname='public' AND c.contype='f' AND c.conname = ANY(ARRAY[
    'ProductCategory_parentId_fkey','Product_brandId_fkey','Product_productCategoryId_fkey',
    'ProductVariant_productId_fkey','ProductImage_productId_fkey','OrderItem_variantId_fkey'])) <> 6 THEN
    RAISE EXCEPTION 'Отсутствует внешний ключ';
  END IF;
  IF (SELECT count(*) FROM pg_constraint c JOIN pg_namespace s ON s.oid=c.connamespace WHERE s.nspname='public' AND c.contype='c' AND c.convalidated AND c.conname = ANY(ARRAY[
    'ProductVariant_units_positive_check','ProductVariant_price_nonnegative_check','ProductVariant_old_price_nonnegative_check',
    'ProductVariant_stock_price_positive_check','ProductVariant_sku_nonblank_check','ProductVariant_name_nonblank_check',
    'ProductCategory_no_self_parent_check','OrderItem_units_snapshot_positive_check','DeliverySettings_threshold_nonnegative_check',
    'DeliverySettings_free_threshold_required_check','DeliverySettings_country_code_check'])) <> 11 THEN
    RAISE EXCEPTION 'Отсутствует CHECK';
  END IF;
  IF (SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace s ON s.oid=c.relnamespace
    WHERE s.nspname='public' AND c.relname IN ('ProductVariant_active_default_unique','ProductImage_primary_unique')
    AND i.indisunique AND i.indisvalid AND i.indpred IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'Отсутствует частичный уникальный индекс';
  END IF;
  IF EXISTS ((SELECT row_data FROM p12_product_before EXCEPT ALL SELECT to_jsonb(p) - ARRAY['brandId','productCategoryId','isActive','isFeatured','sortOrder'] FROM public."Product" p)
    UNION ALL (SELECT to_jsonb(p) - ARRAY['brandId','productCategoryId','isActive','isFeatured','sortOrder'] FROM public."Product" p EXCEPT ALL SELECT row_data FROM p12_product_before))
    OR EXISTS ((SELECT row_data FROM p12_orderitem_before EXCEPT ALL SELECT to_jsonb(i) - ARRAY['variantId','skuSnapshot','variantNameSnapshot','unitLabelSnapshot','unitsPerPackSnapshot','configurationSnapshot'] FROM public."OrderItem" i)
    UNION ALL (SELECT to_jsonb(i) - ARRAY['variantId','skuSnapshot','variantNameSnapshot','unitLabelSnapshot','unitsPerPackSnapshot','configurationSnapshot'] FROM public."OrderItem" i EXCEPT ALL SELECT row_data FROM p12_orderitem_before)) THEN
    RAISE EXCEPTION 'Исходные товары или позиции заказов изменились';
  END IF;
  IF EXISTS (SELECT 1 FROM public."Product" WHERE NOT "isActive" OR "isFeatured" OR "sortOrder" <> 0 OR "brandId" IS NOT NULL OR "productCategoryId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Неожиданные значения новых полей товаров';
  END IF;
END $$;

COMMIT;
