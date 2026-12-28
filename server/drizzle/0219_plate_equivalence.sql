-- Plate equivalence enforced by the database itself (audit C6).
--
-- 0218 and the pull request's server rule taught the API that `ABJ 1234`,
-- `ابح ١٢٣٤` and `1234 ABJ` are one car, but the rule lived only in the request
-- that asked: `salis_plate_key()` (0185) keeps Arabic letters and the typed
-- order, so the unique index `vehicles_org_plate_idx` sees those spellings as
-- three different keys. A plate already saved in Arabic letters in a branch or
-- for a customer the caller's RLS cannot see was also invisible to the API's
-- preflight, so saving its Latin spelling created a second live car.
--
-- WHAT THIS MIGRATION ADDS
--   salis_plate_canon(text)  One key per real plate across every spelling an
--                            ordinary Saudi plate can have: the 17 plate
--                            letters in Arabic or Latin (with alef hamza and
--                            yeh as typed), either order, Arabic-Indic or
--                            Latin digits, with or without spaces, separators
--                            or invisible direction marks. Anything that is not
--                            an ordinary Saudi plate falls back to
--                            `salis_plate_key` exactly as before.
--   vehicles.plate_canon     The canonical key of `plate`, stored and indexed,
--                            so lookups find every spelling in one comparison.
--   vehicles_plate_canon_guard  A BEFORE trigger that refuses a live vehicle
--                            whose canonical key is already held by another
--                            live, unflagged vehicle of the same organization.
--                            It runs SECURITY DEFINER with `app.scope` raised
--                            to 'platform' for its own body (the 0184/0218
--                            pattern), so it sees every branch and customer of
--                            the organization whichever rows the caller's RLS
--                            hides. A transaction-scoped advisory lock on
--                            (organization, key) serialises two writers of one
--                            plate so the check under READ COMMITTED cannot
--                            race; the loser gets SQLSTATE 23505 with the
--                            constraint name `vehicles_org_plate_canon_idx`,
--                            which the API maps to a 409 on the plate field.
--
-- NOTHING EXISTING IS CHANGED. Rows written before this migration stay exactly
-- as they are, including a pair that holds the same canonical key under two
-- spellings (0185 could only flag pairs whose plate_key matched exactly). A
-- live pair like that is grandfathered: editing anything else on either row, or
-- writing the same spelling again, is allowed; changing its plate to another
-- car's equivalence class, restoring a deleted twin, or inserting a third one
-- is refused. Finding and correcting those pairs is a person's decision and is
-- written down in the runbook for this work package
-- (docs/runbooks/customer-plate-integrity-650.md), not done here.

CREATE OR REPLACE FUNCTION public.salis_plate_canon(v text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = pg_catalog
AS $$
  SELECT CASE
           WHEN u ~ '^[ABDEGHJKLNRSTUVXZ]{3}[0-9]{1,4}$' THEN u
           WHEN u ~ '^[0-9]{1,4}[ABDEGHJKLNRSTUVXZ]{3}$'
             THEN substr(u, length(u) - 2) || substr(u, 1, length(u) - 3)
           ELSE k
         END
    FROM (
      SELECT k,
             translate(
               k,
               'اأبحدرسصطعتقكلمنهوىي',
               'AABJDRSXTEGKLZNHUVV'
             ) AS u
        FROM (
          SELECT public.salis_plate_key(
                   regexp_replace(
                     v,
                     E'[\u200b\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069]',
                     '',
                     'g'
                   )
                 ) AS k
        ) keyed
    ) mapped
$$;
--> statement-breakpoint
ALTER TABLE "vehicles"
  ADD COLUMN "plate_canon" varchar(32) GENERATED ALWAYS AS (public.salis_plate_canon("plate")) STORED;
--> statement-breakpoint
CREATE INDEX "vehicles_org_plate_canon_idx" ON "vehicles" USING btree ("org_id","plate_canon")
  WHERE "vehicles"."deleted_at" is null and "vehicles"."duplicate_of_id" is null;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION vehicles_plate_canon_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp SET app.scope = 'platform' AS $fn$
DECLARE
  k text;
  old_k text;
BEGIN
  /* Flagged duplicates and deleted rows are outside the rule, as they are
   * outside vehicles_org_plate_idx (0185). */
  IF NEW.deleted_at IS NOT NULL OR NEW.duplicate_of_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  /* A BEFORE trigger runs before the generated column is computed, so the key
   * is worked out from the plate itself. */
  k := public.salis_plate_canon(NEW.plate);
  IF k IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    old_k := public.salis_plate_canon(OLD.plate);
    /* A pair that already shared this key before the rule: leave it alone
     * while its plate stays in the same equivalence class. */
    IF OLD.deleted_at IS NULL AND OLD.duplicate_of_id IS NULL
       AND OLD.org_id = NEW.org_id AND old_k IS NOT DISTINCT FROM k THEN
      RETURN NEW;
    END IF;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(NEW.org_id), hashtext(k));
  IF EXISTS (
    SELECT 1 FROM vehicles v
     WHERE v.org_id = NEW.org_id
       AND v.id <> NEW.id
       AND v.deleted_at IS NULL
       AND v.duplicate_of_id IS NULL
       AND v.plate_canon = k
  ) THEN
    RAISE EXCEPTION 'That plate is already in use.'
      USING ERRCODE = '23505', CONSTRAINT = 'vehicles_org_plate_canon_idx';
  END IF;
  RETURN NEW;
END;
$fn$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS vehicles_plate_canon_guard ON "vehicles";
--> statement-breakpoint
CREATE TRIGGER vehicles_plate_canon_guard BEFORE INSERT OR UPDATE OF "plate", "org_id", "deleted_at", "duplicate_of_id" ON "vehicles"
  FOR EACH ROW EXECUTE FUNCTION vehicles_plate_canon_guard();
--> statement-breakpoint
-- The report: pairs already sharing a canonical key. Nothing is changed.
DO $$
DECLARE
  legacy_pairs int;
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*) INTO legacy_pairs
    FROM (
      SELECT org_id, plate_canon
        FROM vehicles
       WHERE deleted_at IS NULL AND duplicate_of_id IS NULL AND plate_canon IS NOT NULL
       GROUP BY org_id, plate_canon
      HAVING count(*) > 1
    ) pairs;
  PERFORM set_config('app.scope', '', true);
  RAISE NOTICE '0219 plate equivalence: % existing plate equivalence group(s) already hold more than one live vehicle — left untouched, listed by docs/runbooks/customer-plate-integrity-650.md', legacy_pairs;
END $$;
