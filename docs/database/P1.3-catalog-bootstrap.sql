-- Только после независимой проверки и приёмки на изолированной копии.
-- Повторный запуск не изменяет цены и наличие; несовпадение цен блокирует его.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = pg_catalog, public;
SELECT pg_advisory_xact_lock(1345405235, 13001);

-- Блокировки также защищают от писателей, не использующих advisory lock.
LOCK TABLE public."Brand", public."ProductCategory", public."Product",
  public."ProductVariant" IN SHARE ROW EXCLUSIVE MODE;

-- Явно проверяем физические типы используемых колонок, включая enum и JSON.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('Brand','id','text'),('Brand','slug','text'),('Brand','name','text'),
      ('Brand','isActive','bool'),('Brand','sortOrder','int4'),('Brand','updatedAt','timestamp'),
      ('ProductCategory','id','text'),('ProductCategory','slug','text'),
      ('ProductCategory','name','text'),('ProductCategory','parentId','text'),('ProductCategory','updatedAt','timestamp'),
      ('Product','id','text'),('Product','slug','text'),('Product','name','text'),
      ('Product','category','Category'),('Product','description','text'),
      ('Product','shortBenefits','jsonb'),('Product','images','jsonb'),
      ('Product','priceKgs','int4'),('Product','oldPriceKgs','int4'),
      ('Product','inStock','bool'),('Product','isActive','bool'),
      ('Product','brandId','text'),('Product','productCategoryId','text'),('Product','updatedAt','timestamp'),
      ('ProductVariant','id','text'),('ProductVariant','productId','text'),
      ('ProductVariant','sku','text'),('ProductVariant','name','text'),
      ('ProductVariant','unitLabel','text'),('ProductVariant','unitsPerPack','int4'),
      ('ProductVariant','priceKgs','int4'),('ProductVariant','flavor','text'),
      ('ProductVariant','packagingType','text'),('ProductVariant','kind','VariantKind'),
      ('ProductVariant','availability','ProductAvailability'),('ProductVariant','isActive','bool'),
      ('ProductVariant','isDefault','bool'),('ProductVariant','updatedAt','timestamp')
    ) AS expected(t,c,typ)
    LEFT JOIN information_schema.columns a ON a.table_schema='public'
      AND a.table_name=expected.t AND a.column_name=expected.c
    WHERE a.udt_name IS DISTINCT FROM expected.typ
      OR (expected.typ IN ('Category','VariantKind','ProductAvailability') AND a.udt_schema <> 'public')
  ) THEN RAISE EXCEPTION 'Несовместимые таблицы или типы колонок каталога'; END IF;
  IF EXISTS (SELECT 1 FROM (VALUES
    ('ProductVariant','ProductVariant_productId_fkey'),
    ('Product','Product_brandId_fkey'),('Product','Product_productCategoryId_fkey')
  ) AS e(t,n) WHERE NOT EXISTS (
    SELECT 1 FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid
    JOIN pg_namespace s ON s.oid=r.relnamespace
    WHERE s.nspname='public' AND r.relname=e.t AND c.conname=e.n
      AND c.contype='f' AND c.convalidated
  )) THEN RAISE EXCEPTION 'Отсутствуют проверенные внешние ключи каталога'; END IF;
END $$;

CREATE TEMP TABLE bootstrap_products (
  slug text PRIMARY KEY, category_slug text, legacy_category text,
  name text, description text, initial_price integer, must_exist boolean NOT NULL
) ON COMMIT DROP;
INSERT INTO bootstrap_products VALUES
 ('maxilin-liquid','probiotics','PROBIOTIC','Максилин жидкий',NULL,NULL,true),
 ('maxilin-dry','probiotics','PROBIOTIC','Максилин Казахстанский — сухой кисломолочный',NULL,NULL,true),
 ('maxilin-trillion','probiotics','PROBIOTIC','Максилин Триллион — Шанхайский','Максилин Триллион в саше со вкусом яблока или маракуйи. Ассорти представлено в мягкой упаковке и твёрдой коробке.',6375,false),
 ('l-arginine-sublingual-gel','amino-acids','ACTIVES','L-Аргинин EnergyMax Group',NULL,NULL,true),
 ('probiotic-toothpaste-day-night','oral-care','ACTIVES','Пробиотическая зубная паста «День + Ночь»','Комплект для ежедневного ухода за полостью рта: одна дневная и одна ночная зубная паста.',1500,false),
 ('l-arginine-gvozdika',NULL,NULL,NULL,NULL,NULL,true),
 ('l-arginine-myata',NULL,NULL,NULL,NULL,NULL,true),
 ('l-arginine-tmin',NULL,NULL,NULL,NULL,NULL,true),
 ('l-arginine-tmin-gvozdika',NULL,NULL,NULL,NULL,NULL,true),
 ('vitgrass',NULL,NULL,NULL,NULL,NULL,true),
 ('maxilin-candles-classic',NULL,NULL,NULL,NULL,NULL,true);

-- SKU принадлежит основной карточке; legacy-карточки не переименовываются.
CREATE TEMP TABLE bootstrap_legacy (slug text PRIMARY KEY, flavor text UNIQUE NOT NULL, sku text UNIQUE NOT NULL) ON COMMIT DROP;
INSERT INTO bootstrap_legacy VALUES
 ('l-arginine-gvozdika','clove','ARG-CLOVE-01'),('l-arginine-myata','mint','ARG-MINT-01'),
 ('l-arginine-tmin','cumin','ARG-CUMIN-01'),('l-arginine-tmin-gvozdika','cumin-clove','ARG-CUMIN-CLOVE-01');

CREATE TEMP TABLE bootstrap_variants (
  sku text PRIMARY KEY, slug text NOT NULL, name text NOT NULL, unit_label text NOT NULL,
  units integer NOT NULL, price integer NOT NULL, flavor text, packaging text,
  kind text NOT NULL, availability text NOT NULL, default_variant boolean NOT NULL
) ON COMMIT DROP;
INSERT INTO bootstrap_variants VALUES
 ('MAX-LIQ-500','maxilin-liquid','1 бутылка, 500 мл','бутылка',1,650,NULL,NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-LIQ-500-X10','maxilin-liquid','10 бутылок по 500 мл, 5 литров','бутылка',10,6025,NULL,NULL,'FIXED','OUT_OF_STOCK',true),
 ('MAX-DRY-01','maxilin-dry','1 саше','саше',1,350,NULL,NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-DRY-10','maxilin-dry','10 саше','саше',10,2800,NULL,NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-DRY-20','maxilin-dry','20 саше','саше',20,5525,NULL,NULL,'FIXED','OUT_OF_STOCK',true),
 ('MAX-DRY-40','maxilin-dry','40 саше','саше',40,10625,NULL,NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-TRI-APPLE-01','maxilin-trillion','1 саше — яблоко','саше',1,200,'Яблоко',NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-TRI-PASSION-01','maxilin-trillion','1 саше — маракуйя','саше',1,200,'Маракуйя',NULL,'FIXED','OUT_OF_STOCK',false),
 ('MAX-TRI-SOFT-50','maxilin-trillion','Ассорти, мягкая упаковка','саше',50,6375,'Яблоко и маракуйя','Мягкая упаковка','FIXED','IN_STOCK',true),
 ('MAX-TRI-BOX-50','maxilin-trillion','Ассорти, твёрдая коробка','саше',50,7225,'Яблоко и маракуйя','Твёрдая коробка','FIXED','OUT_OF_STOCK',false),
 ('ARG-CUMIN-01','l-arginine-sublingual-gel','Тмин','штука',1,2800,'Тмин',NULL,'FIXED','OUT_OF_STOCK',false),
 ('ARG-CUMIN-CLOVE-01','l-arginine-sublingual-gel','Тмин и гвоздика','штука',1,2800,'Тмин и гвоздика',NULL,'FIXED','OUT_OF_STOCK',false),
 ('ARG-CLOVE-01','l-arginine-sublingual-gel','Гвоздика','штука',1,2800,'Гвоздика',NULL,'FIXED','OUT_OF_STOCK',false),
 ('ARG-MINT-01','l-arginine-sublingual-gel','Мята','штука',1,2800,'Мята',NULL,'FIXED','OUT_OF_STOCK',false),
 ('ARG-MIX-04','l-arginine-sublingual-gel','Соберите свой набор','штука',4,10625,NULL,NULL,'CONFIGURABLE_BUNDLE','OUT_OF_STOCK',true),
 ('PASTE-DAY-NIGHT-02','probiotic-toothpaste-day-night','День + Ночь, 2 тюбика','тюбик',2,1500,NULL,NULL,'FIXED','OUT_OF_STOCK',true);

-- Сохраняем идентификаторы всех исходных продуктов, включая legacy и посторонние.
CREATE TEMP TABLE bootstrap_before ON COMMIT DROP AS
SELECT p."id", p."slug", to_jsonb(p) - ARRAY['brandId','productCategoryId','updatedAt'] AS data
FROM public."Product" p;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM bootstrap_products e LEFT JOIN public."Product" p ON p."slug"=e.slug
    GROUP BY e.slug,e.must_exist HAVING count(p."id") > 1 OR (e.must_exist AND count(p."id") <> 1))
    OR EXISTS (SELECT 1 FROM public."ProductVariant" v JOIN bootstrap_variants e ON e.sku=v."sku"
      GROUP BY v."sku" HAVING count(*) <> 1) THEN
    RAISE EXCEPTION 'Отсутствует обязательная карточка либо неоднозначный slug/SKU';
  END IF;
  IF EXISTS (SELECT 1 FROM bootstrap_products e JOIN public."Product" p ON p."slug"=e.slug
    WHERE NOT e.must_exist AND (p."name" IS DISTINCT FROM e.name OR p."category"::text IS DISTINCT FROM e.legacy_category)) THEN
    RAISE EXCEPTION 'Неоднозначная идентичность новой карточки';
  END IF;
  IF EXISTS (SELECT 1 FROM public."ProductVariant" v JOIN bootstrap_variants e ON e.sku=v."sku"
    LEFT JOIN public."Product" p ON p."id"=v."productId"
    WHERE p."slug" IS DISTINCT FROM e.slug OR v."priceKgs" IS DISTINCT FROM e.price
      OR v."unitsPerPack" IS DISTINCT FROM e.units OR v."kind"::text IS DISTINCT FROM e.kind
      OR v."flavor" IS DISTINCT FROM e.flavor OR v."packagingType" IS DISTINCT FROM e.packaging) THEN
    RAISE EXCEPTION 'Конфликт владельца, цены или состава SKU; требуется ручная сверка';
  END IF;
  IF EXISTS (SELECT 1 FROM bootstrap_legacy l LEFT JOIN public."Product" p ON p."slug"=l.slug
    LEFT JOIN bootstrap_variants v ON v.sku=l.sku AND v.slug='l-arginine-sublingual-gel'
    WHERE p."id" IS NULL OR v.sku IS NULL) THEN
    RAISE EXCEPTION 'Не удалось однозначно разрешить legacy-карточки вкусов';
  END IF;
END $$;

-- Существующие бренд и категории должны иметь однозначную идентичность.
DO $$
BEGIN
  IF (SELECT count(*) FROM public."Brand" WHERE "slug"='energymax') > 1
    OR EXISTS (SELECT 1 FROM public."Brand" WHERE "slug"='energymax' AND "name" <> 'EnergyMax Group')
    OR EXISTS (SELECT 1 FROM public."ProductCategory" WHERE "slug" IN
      ('probiotics','amino-acids','oral-care','functional-nutrition','suppositories')
      GROUP BY "slug" HAVING count(*) > 1)
    OR EXISTS (SELECT 1 FROM public."ProductCategory" c JOIN (VALUES
      ('probiotics','Пробиотики'),('amino-acids','Аминокислоты'),('oral-care','Уход за полостью рта'),
      ('functional-nutrition','Функциональное питание'),('suppositories','Свечи')) e(slug,name)
      ON c."slug"=e.slug WHERE c."name" IS DISTINCT FROM e.name OR c."parentId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Конфликт идентичности бренда или категории';
  END IF;
END $$;

INSERT INTO public."Brand" ("id","slug","name","isActive","sortOrder","updatedAt")
SELECT gen_random_uuid()::text,'energymax','EnergyMax Group',true,10,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM public."Brand" WHERE "slug"='energymax');
INSERT INTO public."ProductCategory" ("id","slug","name","updatedAt")
SELECT gen_random_uuid()::text,e.slug,e.name,CURRENT_TIMESTAMP FROM (VALUES
 ('probiotics','Пробиотики'),('amino-acids','Аминокислоты'),('oral-care','Уход за полостью рта'),
 ('functional-nutrition','Функциональное питание'),('suppositories','Свечи')) e(slug,name)
WHERE NOT EXISTS (SELECT 1 FROM public."ProductCategory" c WHERE c."slug"=e.slug);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM bootstrap_products e JOIN public."Product" p ON p."slug"=e.slug
    JOIN public."Brand" b ON b."slug"='energymax'
    JOIN public."ProductCategory" c ON c."slug"=e.category_slug
    WHERE (p."brandId" IS NOT NULL AND p."brandId" <> b."id")
       OR (p."productCategoryId" IS NOT NULL AND p."productCategoryId" <> c."id")) THEN
    RAISE EXCEPTION 'Существующая карточка связана с другим брендом или категорией';
  END IF;
END $$;

-- Новые карточки скрыты до перехода витрины; картинки не выдумываются.
INSERT INTO public."Product" ("id","slug","name","category","description","shortBenefits","images",
  "priceKgs","inStock","isActive","brandId","productCategoryId","updatedAt")
SELECT gen_random_uuid()::text,e.slug,e.name,e.legacy_category::public."Category",e.description,
  '[]'::jsonb,'[]'::jsonb,e.initial_price,false,false,b."id",c."id",CURRENT_TIMESTAMP
FROM bootstrap_products e JOIN public."Brand" b ON b."slug"='energymax'
JOIN public."ProductCategory" c ON c."slug"=e.category_slug
WHERE NOT e.must_exist AND NOT EXISTS (SELECT 1 FROM public."Product" p WHERE p."slug"=e.slug);

-- Только пустые отношения основных карточек; цены, тексты и изображения не меняются.
UPDATE public."Product" p SET "brandId"=COALESCE(p."brandId",b."id"),
  "productCategoryId"=COALESCE(p."productCategoryId",c."id"), "updatedAt"=CURRENT_TIMESTAMP
FROM bootstrap_products e, public."Brand" b, public."ProductCategory" c
WHERE p."slug"=e.slug AND e.category_slug IS NOT NULL AND b."slug"='energymax'
  AND c."slug"=e.category_slug AND (p."brandId" IS NULL OR p."productCategoryId" IS NULL);

-- Отсутствие подтверждения наличия означает OUT_OF_STOCK, не утверждение об остатках.
INSERT INTO public."ProductVariant" ("id","productId","sku","name","unitLabel","unitsPerPack",
  "priceKgs","flavor","packagingType","kind","availability","isDefault","updatedAt")
SELECT gen_random_uuid()::text,p."id",e.sku,e.name,e.unit_label,e.units,e.price,e.flavor,e.packaging,
  e.kind::public."VariantKind",e.availability::public."ProductAvailability",e.default_variant,CURRENT_TIMESTAMP
FROM bootstrap_variants e JOIN public."Product" p ON p."slug"=e.slug
WHERE NOT EXISTS (SELECT 1 FROM public."ProductVariant" v WHERE v."sku"=e.sku);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM bootstrap_products e LEFT JOIN public."Product" p ON p."slug"=e.slug
    GROUP BY e.slug HAVING count(p."id") <> 1)
    OR EXISTS (SELECT 1 FROM bootstrap_variants e LEFT JOIN public."ProductVariant" v ON v."sku"=e.sku
      LEFT JOIN public."Product" p ON p."id"=v."productId"
      GROUP BY e.sku,e.slug,e.price HAVING count(v."id") <> 1
        OR count(*) FILTER (WHERE p."slug"=e.slug AND v."priceKgs"=e.price) <> 1) THEN
    RAISE EXCEPTION 'Не выполнены постусловия идентичности, SKU или цены';
  END IF;
  IF EXISTS (SELECT 1 FROM bootstrap_products e JOIN public."Product" p ON p."slug"=e.slug
    LEFT JOIN public."Brand" b ON b."id"=p."brandId"
    LEFT JOIN public."ProductCategory" c ON c."id"=p."productCategoryId"
    WHERE e.category_slug IS NOT NULL AND (b."slug" IS DISTINCT FROM 'energymax' OR c."slug" IS DISTINCT FROM e.category_slug)) THEN
    RAISE EXCEPTION 'Неверная связь бренда или категории';
  END IF;
  IF EXISTS (SELECT 1 FROM bootstrap_before old LEFT JOIN public."Product" p ON p."id"=old."id"
    WHERE p."id" IS NULL OR p."slug" IS DISTINCT FROM old."slug"
      OR (to_jsonb(p) - ARRAY['brandId','productCategoryId','updatedAt']) IS DISTINCT FROM old.data) THEN
    RAISE EXCEPTION 'Изменены исходные данные товара';
  END IF;
END $$;
COMMIT;