-- 0184 — appointments link to the organization's service bays (audit task 6.1.3).
--
-- `appointments.bay` stays the bay's name: the overlap rule in the writer and
-- `appointment_bay_slots()` (0171) compare that text, and they keep working
-- unchanged. `bay_id` names the organization's own `service_bays` row for the
-- same bay, so a bay can be renamed or blocked without rewriting bookings.
--
-- Existing rows are moved by matching the bay text against a live bay's name
-- (English `name` or Arabic `name_ar`) within the same organization, trimmed
-- and case-insensitively. Rows with no match keep their text and get no link;
-- the notice at the end reports how many were linked and how many did not
-- match. The composite foreign key keeps a booking from naming another
-- organization's bay.
--
-- Numbered 0184, the next free number after main's 0183. Renumber at merge
-- if another migration has taken 0184 by then: check-migrations requires the
-- tag prefix to equal the journal position.

ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "bay_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "service_bays" ADD CONSTRAINT "service_bays_org_id_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_object THEN null; WHEN duplicate_table THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "appointments" ADD CONSTRAINT "appointments_org_bay_fk"
    FOREIGN KEY ("org_id","bay_id") REFERENCES "public"."service_bays"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_bay_id_idx" ON "appointments" ("org_id","bay_id");
--> statement-breakpoint
DO $$
DECLARE
  v_linked integer;
  v_unmatched integer;
BEGIN
  UPDATE "appointments" a
     SET "bay_id" = matched.id
    FROM (
      SELECT a2.id AS appointment_id,
             (SELECT b.id
                FROM "service_bays" b
               WHERE b.org_id = a2.org_id
                 AND b.deleted_at IS NULL
                 AND (
                   lower(btrim(b.name)) = lower(btrim(a2.bay))
                   OR (b.name_ar IS NOT NULL AND lower(btrim(b.name_ar)) = lower(btrim(a2.bay)))
                 )
               ORDER BY (b.status = 'active') DESC, b.code ASC, b.id ASC
               LIMIT 1) AS id
        FROM "appointments" a2
       WHERE a2.bay_id IS NULL
    ) matched
   WHERE a.id = matched.appointment_id
     AND matched.id IS NOT NULL;

  GET DIAGNOSTICS v_linked = ROW_COUNT;

  SELECT count(*) INTO v_unmatched FROM "appointments" WHERE "bay_id" IS NULL;

  RAISE NOTICE '0184 appointment bay link: % appointment(s) linked to a service bay, % unmatched row(s) kept their bay text with no link', v_linked, v_unmatched;
END $$;
