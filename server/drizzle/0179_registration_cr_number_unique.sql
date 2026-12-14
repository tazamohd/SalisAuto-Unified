-- 0179 — no two verified registrations may share a commercial registration number.
--
-- A commercial registration (CR) number identifies one legal entity. Until now
-- nothing stopped two organizations from submitting the same number on their
-- registration. 0180 makes the number exclusive through a unique index on the
-- registration that *holds* it, and a registration holds its number once an
-- operator has verified its legal registration (the default `verified_only`
-- policy). This migration checks that the data allows that index.
--
-- **Only verified registrations are checked.** An unverified submission is a
-- claim, not proof, and on this platform submitting a number never made it
-- exclusive before. Two pending registrations with the same number are a
-- normal case (one of them may be the real owner and the other a mistake or a
-- squatter), so they do not block the upgrade and 0180 gives neither a hold.
-- Two *verified* registrations with one number are a real conflict that an
-- operator has to settle, and 0180's index would refuse them anyway.
--
-- **It has to be a database index, not a query in the route.** Row-level
-- security confines every tenant to its own rows, so a tenant-scoped SELECT
-- cannot see another tenant's registration at all. A unique index is not
-- subject to RLS: it compares against every row. That index is created in 0180.
--
-- **No new table, so no new RLS.** The table's policies (`p_tenant`, `r_self`,
-- `r_external`, 0114) are unchanged and still apply.
--
-- **Existing data.** This does not repair duplicates, because choosing which
-- of two verified businesses keeps a number is a decision for a person, not for
-- a migration. If such duplicates exist the migration stops here, names how
-- many numbers are affected, and changes nothing; resolve them (supersede or
-- correct one of the registrations) and run it again.

DO $$
DECLARE
  duplicated integer;
BEGIN
  -- The platform scope, transaction-local, so the check sees every tenant's rows
  -- even when the migration role is subject to FORCE ROW LEVEL SECURITY.
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*) INTO duplicated FROM (
    SELECT ga.cr_number FROM "garage_applications" AS ga
    WHERE ga.deleted_at IS NULL
      AND ga.cr_number IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM "organization_verification_states" AS ovs
         WHERE ovs."application_id" = ga."id"
           AND ovs."state" = 'legal_registration'
           AND ovs."status" = 'verified'
      )
    GROUP BY ga.cr_number HAVING count(*) > 1
  ) AS d;
  IF duplicated > 0 THEN
    RAISE EXCEPTION
      '0179: % commercial registration number(s) are held by more than one live, verified registration in garage_applications. Resolve them first (supersede or correct one registration per number), then re-run this migration.',
      duplicated;
  END IF;
END $$;
