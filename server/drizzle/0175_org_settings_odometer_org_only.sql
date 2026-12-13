-- The org-only CHECK, extended to the odometer rollback tolerance.
--
-- 0035 wrote `org_settings_org_only_fields_chk`: a branch override row may
-- not carry a legal-entity field (invoice text, locale, display prefixes),
-- because the organization has one legal entity and one set of wording. The
-- contract says the same: `branchSettingsPatch` has none of them.
--
-- 0097 (CC-04) then added `odometer_rollback_tolerance_km` — "how far a
-- reading may fall below the vehicle's peak before it is a rollback" — to the
-- table and to `orgSettingsPatch`, but not to `branchSettingsPatch`. The
-- column is org-only by contract and was never covered by the CHECK, because
-- the CHECK predates the column. So the database said a branch override could
-- carry its own rollback tolerance while the contract said it could not.
--
-- The route hid it: `routes/org-settings.ts` parses a branch override with
-- `branchSettingsPatch`, which has no such field, so the value could never
-- be written through the API. But the database is the boundary, and the gap
-- was one import, one migration or one direct write away from a branch row
-- with its own tolerance beside the organization's — two answers to "how far
-- may this reading fall", and only one of them read by the code.
--
-- The constraint is replaced rather than extended: a CHECK cannot be altered
-- in place, and dropping it inside this transaction leaves no window in which
-- the column is unguarded.

ALTER TABLE "org_settings" DROP CONSTRAINT IF EXISTS "org_settings_org_only_fields_chk";
--> statement-breakpoint
-- A branch override that carries one is carrying a field that does not belong
-- to it, and the organization keeps the value. Repaired before the constraint
-- goes on, so this migration cannot fail on the very rows the old CHECK let
-- through — and so the repair is a fact rather than a rollback.
UPDATE "org_settings" SET "odometer_rollback_tolerance_km" = NULL
  WHERE "branch_id" IS NOT NULL AND "odometer_rollback_tolerance_km" IS NOT NULL;
ALTER TABLE "org_settings" ADD CONSTRAINT "org_settings_org_only_fields_chk" CHECK (branch_id IS NULL OR (
  invoice_terms IS NULL AND invoice_terms_ar IS NULL AND invoice_footer IS NULL AND invoice_footer_ar IS NULL
  AND default_language IS NULL AND timezone IS NULL AND calendar IS NULL AND display_prefixes IS NULL
  AND odometer_rollback_tolerance_km IS NULL));
--> statement-breakpoint
