-- 0173 — one live registration per commercial registration number, platform-wide.
--
-- A commercial registration (CR) number identifies one legal entity. Until now
-- nothing stopped two organizations from submitting the same number on their
-- registration, so the platform could hold two "verified" workshops that claim
-- to be the same business. The route now refuses the second submission with a
-- bilingual 409 (`CR_NUMBER_TAKEN_MESSAGE` in the contract); this index is what
-- makes that refusal true under concurrency, because two requests that both
-- pass a read-then-write check at the same moment cannot both insert.
--
-- **It has to be a database index, not a query in the route.** Row-level
-- security confines every tenant to its own rows, so a tenant-scoped SELECT
-- cannot see another tenant's registration at all. A unique index is not
-- subject to RLS: it compares against every row. The route learns the answer
-- from the 23505 and says only that the number is taken, never by whom.
--
-- **Partial, on the live row.** `deleted_at IS NULL` — the same predicate as
-- `garage_applications_org_key` (0114). Resubmitting soft-deletes the previous
-- row in the same transaction before inserting the new one, so an organization
-- amending its own registration keeps its own number, and a superseded
-- registration releases its number. `cr_number IS NOT NULL` — the number is
-- optional on a registration (a business may not have it yet) and NULLs must
-- not collide.
--
-- **No new table, so no new RLS.** The table's policies (`p_tenant`, `r_self`,
-- `r_external`, 0114) are unchanged and still apply.
--
-- **Existing data.** This does not repair duplicates, because choosing which
-- of two businesses keeps a number is a decision for a person, not for a
-- migration. If live duplicates already exist the migration stops here, names
-- how many numbers are affected, and changes nothing; resolve them (supersede
-- or correct one of the registrations) and run it again.

DO $$
DECLARE
  duplicated integer;
BEGIN
  -- The platform scope, transaction-local, so the check sees every tenant's rows
  -- even when the migration role is subject to FORCE ROW LEVEL SECURITY.
  PERFORM set_config('app.scope', 'platform', true);
  SELECT count(*) INTO duplicated FROM (
    SELECT cr_number FROM "garage_applications"
    WHERE deleted_at IS NULL AND cr_number IS NOT NULL
    GROUP BY cr_number HAVING count(*) > 1
  ) AS d;
  IF duplicated > 0 THEN
    RAISE EXCEPTION
      '0173: % commercial registration number(s) are held by more than one live registration in garage_applications. Resolve them first (supersede or correct one registration per number), then re-run this migration.',
      duplicated;
  END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "garage_applications_cr_number_key"
  ON "garage_applications" ("cr_number")
  WHERE "deleted_at" IS NULL AND "cr_number" IS NOT NULL;
