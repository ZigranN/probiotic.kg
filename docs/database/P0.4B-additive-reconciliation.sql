-- ЧЕРНОВИК ДЛЯ РУЧНОЙ ПРОВЕРКИ НА ИЗОЛИРОВАННОЙ КОПИИ.
-- Не выполнять в production. Предварительно сравнить полный baseline и backup.
-- При любой ошибке выполнить ROLLBACK; не продолжать частичное применение.
BEGIN;

-- Это не полная проверка baseline: обязательна независимая сверка всех
-- колонок, индексов, ограничений, владельцев и типов по migration-strategy.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Article','Order','OrderItem','PartnershipLead','Product','User'] LOOP
    IF to_regclass(format('public.%I', t)) IS NULL THEN
      RAISE EXCEPTION 'Отсутствует ожидаемая таблица public.%', t;
    END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['Account','Session','VerificationToken','Address','Review'] LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      RAISE EXCEPTION 'Объект public.% уже существует: нужна повторная сверка', t;
    END IF;
  END LOOP;
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('Product','subtitle'),('Product','composition'),('Product','dosageNote'),
      ('Product','features'),('Product','badges'),('Product','tags'),
      ('Product','faq'),('Product','imageBg'),('Product','variants'),
      ('Product','relatedSlugs'),('Product','seoTitle'),('Product','seoDescription'),
      ('Order','customerEmail'),('Order','city'),('Order','street'),
      ('Order','building'),('Order','apartment'),('Order','deliveryNotes'),
      ('Order','paymentDetails'),('Order','updatedAt'),
      ('User','emailVerified'),('User','image')
    ) AS expected(table_name, column_name)
    JOIN information_schema.columns c ON c.table_schema = 'public'
      AND c.table_name = expected.table_name AND c.column_name = expected.column_name
  ) THEN
    RAISE EXCEPTION 'Ожидаемая отсутствующая колонка уже существует: нужна повторная сверка';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
      AND table_name='Order' AND column_name='status' AND data_type='text'
      AND is_nullable='NO' AND column_default IN ('''NEW''::text', '''NEW'''))
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
      AND table_name='Order' AND column_name='createdAt'
      AND data_type='timestamp without time zone' AND datetime_precision=3 AND is_nullable='NO')
    OR (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
      AND (table_name, column_name) IN (('User','id'),('Product','id'))
      AND data_type='text' AND is_nullable='NO') <> 2 THEN
    RAISE EXCEPTION 'Неожиданная структура базовых колонок';
  END IF;
END $$;

ALTER TABLE public."Product"
  ADD COLUMN "subtitle" TEXT,
  ADD COLUMN "composition" TEXT,
  ADD COLUMN "dosageNote" TEXT,
  ADD COLUMN "features" JSONB,
  ADD COLUMN "badges" JSONB,
  ADD COLUMN "tags" JSONB,
  ADD COLUMN "faq" JSONB,
  ADD COLUMN "imageBg" TEXT,
  ADD COLUMN "variants" JSONB,
  ADD COLUMN "relatedSlugs" JSONB,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT;

ALTER TABLE public."User"
  ADD COLUMN "emailVerified" TIMESTAMP(3),
  ADD COLUMN "image" TEXT;

ALTER TABLE public."Order"
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "city" TEXT,
  ADD COLUMN "street" TEXT,
  ADD COLUMN "building" TEXT,
  ADD COLUMN "apartment" TEXT,
  ADD COLUMN "deliveryNotes" TEXT,
  ADD COLUMN "paymentDetails" TEXT;

-- Идентификаторы cuid/uuid генерирует Prisma, не PostgreSQL.
CREATE TABLE public."Account" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" TEXT NOT NULL,
  "provider" TEXT NOT NULL, "providerAccountId" TEXT NOT NULL,
  "refresh_token" TEXT, "access_token" TEXT, "expires_at" INTEGER,
  "token_type" TEXT, "scope" TEXT, "id_token" TEXT, "session_state" TEXT,
  CONSTRAINT "Account_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON public."Account"("provider", "providerAccountId");
CREATE INDEX "Account_userId_idx" ON public."Account"("userId");

CREATE TABLE public."Session" (
  "id" TEXT NOT NULL, "sessionToken" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Session_sessionToken_key" ON public."Session"("sessionToken");
CREATE INDEX "Session_userId_idx" ON public."Session"("userId");

-- В Prisma у VerificationToken нет primary key: два уникальных индекса.
CREATE TABLE public."VerificationToken" (
  "identifier" TEXT NOT NULL, "token" TEXT NOT NULL, "expires" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "VerificationToken_token_key" ON public."VerificationToken"("token");
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON public."VerificationToken"("identifier", "token");

CREATE TABLE public."Address" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "label" TEXT, "city" TEXT NOT NULL,
  "street" TEXT NOT NULL, "building" TEXT NOT NULL, "apartment" TEXT,
  "entrance" TEXT, "floor" TEXT, "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Address_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Address_userId_idx" ON public."Address"("userId");

CREATE TABLE public."Review" (
  "id" TEXT NOT NULL, "productId" TEXT NOT NULL, "userId" TEXT,
  "name" TEXT NOT NULL, "rating" INTEGER NOT NULL, "text" TEXT NOT NULL,
  "images" JSONB, "isApproved" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES public."Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "Review_productId_idx" ON public."Review"("productId");
CREATE INDEX "Review_userId_idx" ON public."Review"("userId");
CREATE INDEX "Review_isApproved_idx" ON public."Review"("isApproved");
COMMIT;

-- ОТДЕЛЬНЫЙ ЭТАП: только после согласования окна записи, backup и проверки.
-- Ниже намеренно закомментировано; не запускать вместе с аддитивной частью.
-- На изолированной копии выполнять целиком в транзакции с блокировкой записи:
-- BEGIN;
-- LOCK TABLE public."Order" IN ACCESS EXCLUSIVE MODE;
-- ALTER TABLE public."Order" ADD COLUMN "updatedAt" TIMESTAMP(3);
-- UPDATE public."Order" SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL;
-- DO $$ BEGIN
--   IF EXISTS (SELECT 1 FROM public."Order" WHERE "updatedAt" IS NULL) THEN
--     RAISE EXCEPTION 'Обнаружен NULL в Order.updatedAt';
--   END IF;
-- END $$;
-- ALTER TABLE public."Order" ALTER COLUMN "updatedAt" SET NOT NULL;
-- COMMIT;
-- Исторический updatedAt равен createdAt как приближение, а не реальное время
-- последнего изменения. В дальнейшем @updatedAt обновляется Prisma, не триггером;
-- внешние SQL-писатели должны отдельно поддерживать это поле.