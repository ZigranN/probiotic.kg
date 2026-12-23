-- REVIEW ONLY: never run without explicit field-by-field owner approval and backup.
-- Proposed values are copied from src/lib/content.ts; NULL may be an intentional clear.
-- Change approved to true only for individually reviewed rows. No prices, images,
-- other content fields, variants or relations are modified. Repeat after success is
-- a no-op; a value changed after review aborts rather than being overwritten.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE public."Product" IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE reviewed_content (
  id text NOT NULL, slug text NOT NULL, expected_title text,
  proposed_title text NOT NULL, approved boolean NOT NULL,
  PRIMARY KEY (id, slug)
) ON COMMIT DROP;

INSERT INTO reviewed_content VALUES
  ('e33ddbc3-ee95-4200-bc44-9e6310e95e52', 'maxilin-liquid', NULL,
   'Максилин жидкий — Lactobacillus acidophilus 2585 | probiotic.kg', false),
  ('6df3649c-5a6f-435a-952e-72d6e75203ad', 'maxilin-dry', NULL,
   'Максилин сухой 20 саше — штамм 2585 | probiotic.kg', false);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM reviewed_content WHERE approved) THEN
    RAISE EXCEPTION 'No content values have been approved';
  END IF;
  IF EXISTS (
    SELECT 1 FROM reviewed_content r
    LEFT JOIN public."Product" p ON p.id = r.id AND p.slug = r.slug
    WHERE r.approved AND (p.id IS NULL OR
      (p."seoTitle" IS DISTINCT FROM r.expected_title AND p."seoTitle" IS DISTINCT FROM r.proposed_title))
  ) THEN
    RAISE EXCEPTION 'Product identity or reviewed SEO title changed; stop and review';
  END IF;
END $$;

UPDATE public."Product" p SET "seoTitle" = r.proposed_title
FROM reviewed_content r
WHERE r.approved AND p.id = r.id AND p.slug = r.slug
  AND p."seoTitle" IS NOT DISTINCT FROM r.expected_title
  AND p."seoTitle" IS DISTINCT FROM r.proposed_title;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM reviewed_content r LEFT JOIN public."Product" p
    ON p.id = r.id AND p.slug = r.slug
    WHERE r.approved AND (p.id IS NULL OR p."seoTitle" IS DISTINCT FROM r.proposed_title)) THEN
    RAISE EXCEPTION 'Content postcondition failed';
  END IF;
END $$;
COMMIT;