-- Только чтение. Результаты содержат метаданные и slug, но не данные клиентов.
-- Выполняется оператором только после подтверждения базы и разрешений.
SELECT current_database() AS database_name, current_schema() AS current_schema;

SELECT table_name, table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

SELECT table_name, ordinal_position, column_name, data_type, udt_schema, udt_name,
       character_maximum_length, numeric_precision, numeric_scale, datetime_precision,
       is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

SELECT n.nspname AS schema_name, t.typname AS enum_name, e.enumsortorder, e.enumlabel
FROM pg_catalog.pg_type t
JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
JOIN pg_catalog.pg_enum e ON e.enumtypid = t.oid
WHERE n.nspname = 'public'
ORDER BY t.typname, e.enumsortorder;

SELECT tablename, indexname, indexdef
FROM pg_catalog.pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

SELECT c.conrelid::regclass AS table_name, c.conname, c.contype,
       pg_catalog.pg_get_constraintdef(c.oid, true) AS definition
FROM pg_catalog.pg_constraint c
JOIN pg_catalog.pg_namespace n ON n.oid = c.connamespace
WHERE n.nspname = 'public' AND c.contype IN ('f', 'p', 'u')
ORDER BY c.conrelid::regclass::text, c.conname;

SELECT to_regclass('public."_prisma_migrations"') IS NOT NULL AS migrations_table_exists;

-- Если одной из шести таблиц нет, запрос завершится ошибкой, а не скроет расхождение.
SELECT 'Article' AS table_name, count(*) AS row_count FROM public."Article"
UNION ALL SELECT 'Order', count(*) FROM public."Order"
UNION ALL SELECT 'OrderItem', count(*) FROM public."OrderItem"
UNION ALL SELECT 'PartnershipLead', count(*) FROM public."PartnershipLead"
UNION ALL SELECT 'Product', count(*) FROM public."Product"
UNION ALL SELECT 'User', count(*) FROM public."User"
ORDER BY table_name;

SELECT "status", count(*) AS row_count FROM public."Order" GROUP BY "status" ORDER BY "status";
SELECT count(*) AS product_count FROM public."Product";
SELECT "slug" FROM public."Product" ORDER BY "slug";