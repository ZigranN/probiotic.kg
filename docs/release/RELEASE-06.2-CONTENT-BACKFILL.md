# Product content backfill plan

Do not run automatically or against production without approval and a backup.

1. Export a reviewed inventory of product IDs, slugs and current content fields without altering images, prices or variants. Match static content by exact slug and verify identity manually; report unmatched and ambiguous records.
2. Compare each static field with its database counterpart and record proposed changes and conflicts. Never overwrite populated fields or assume an empty value is missing.
3. Treat null and empty values as ambiguous, not automatically missing. Obtain explicit owner approval for each proposed value; the existing fields do not distinguish legacy values from administrator edits. A provenance table is not required for this reviewed one-time approach.
4. On an isolated copy, apply only individually approved missing fields with conditional updates and verify IDs, slugs, images, prices and variants remain unchanged. Review conflict and rollback reports before any production action.

No backfill has been executed. See `RELEASE-06.2A-CONTENT-COMPARISON.md` and the approval-gated SQL proposal for the limited reviewed candidates. Dedicated product pages with hardcoded content require separate review.