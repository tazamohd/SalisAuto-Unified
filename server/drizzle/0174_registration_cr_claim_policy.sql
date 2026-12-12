-- 0174 — who holds a commercial registration number is a recorded fact, not a
-- side effect of submitting it.
--
-- 0173 made every submitted CR number exclusive. The Security Review (finding
-- #17) is right that this lets one tenant lock out the real owner by submitting
-- the number first, and that a platform rejection did not release it. This
-- migration separates *claiming* a number from *holding* it.
--
--   * `cr_number_hold` — this registration currently holds its number. The one
--     unique index is on holders, so the database still refuses two holders and
--     still holds under a race. Whether a submission becomes a holder is the
--     server's `CR_CLAIM_POLICY`:
--       first_claim   a submission holds at once (what 0173 did).
--       verified_only a submission holds nothing; the number is held only once
--                     an operator verifies the legal-registration state. Default.
--       dispute       a submission against a held number is accepted but
--                     flagged, and an operator rules on it.
--     A rejection, a supersede and an operator release all end the hold.
--   * `cr_dispute_state` / `cr_dispute_opened_at` — the dispute policy's record.
--   * `cr_released_at/by/reason` — the audited operator release: who ended a
--     hold, when, and why. The number itself stays on the row as history.
--
-- No new table, so no new RLS: `garage_applications` keeps `p_tenant`,
-- `r_self` and `r_external` (0114). A unique index is not subject to RLS, which
-- is why enforcement stays in the database.
--
-- Existing data: every live, non-rejected registration that carries a number
-- becomes its holder, which is what 0173 enforced, so nothing changes for it.
-- A rejected one no longer holds, which is the point of this migration.

ALTER TABLE "garage_applications"
  ADD COLUMN IF NOT EXISTS "cr_number_hold" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "cr_dispute_state" varchar(16),
  ADD COLUMN IF NOT EXISTS "cr_dispute_opened_at" timestamptz,
  ADD COLUMN IF NOT EXISTS "cr_released_at" timestamptz,
  ADD COLUMN IF NOT EXISTS "cr_released_by" varchar(26),
  ADD COLUMN IF NOT EXISTS "cr_release_reason" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'garage_applications_cr_dispute_check'
  ) THEN
    ALTER TABLE "garage_applications"
      ADD CONSTRAINT "garage_applications_cr_dispute_check"
      CHECK ("cr_dispute_state" IS NULL OR "cr_dispute_state" IN ('open', 'upheld', 'dismissed'));
  END IF;
  /* A hold needs a number to hold; a release needs its reason. */
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'garage_applications_cr_hold_check'
  ) THEN
    ALTER TABLE "garage_applications"
      ADD CONSTRAINT "garage_applications_cr_hold_check"
      CHECK (
        ("cr_number_hold" = false OR "cr_number" IS NOT NULL)
        AND ("cr_released_at" IS NULL OR "cr_release_reason" IS NOT NULL)
      );
  END IF;
END $$;

/* Hold what 0173 enforced, except what a rejection should have released. A
 * rejected registration whose legal registration is verified still holds: that
 * number is the exclusive one, and 0173 already kept it unique. The platform
 * scope is set so RLS lets the update see every tenant's row. */
SELECT set_config('app.scope', 'platform', true);
UPDATE "garage_applications" AS ga
   SET "cr_number_hold" = true
 WHERE ga."deleted_at" IS NULL
   AND ga."cr_number" IS NOT NULL
   AND (
     ga."status" <> 'rejected'
     OR EXISTS (
       SELECT 1 FROM "organization_verification_states" AS ovs
        WHERE ovs."application_id" = ga."id"
          AND ovs."state" = 'legal_registration'
          AND ovs."status" = 'verified'
     )
   );

DROP INDEX IF EXISTS "garage_applications_cr_number_key";
CREATE UNIQUE INDEX IF NOT EXISTS "garage_applications_cr_number_hold_key"
  ON "garage_applications" ("cr_number")
  WHERE "deleted_at" IS NULL AND "cr_number_hold";
