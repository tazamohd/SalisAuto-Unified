-- 0204 — a booking carries several services, a note and a number (BOARD-042).
--
-- The booking board picks one or more services, adds up how long the visit
-- takes and what it may cost, takes a note, and confirms with a number. A
-- booking held one line of text and none of the rest.
--
--   - `services` gets an Arabic name, a time and a price before VAT. All are
--     nullable: a service nobody has priced yet is unpriced, not free.
--   - `appointment_services` is what was picked, with the name, time and price
--     copied as they stood. `appointments.service_label` stays: the calendar,
--     the reminders and the job card read that one line, and a booking made
--     before this migration has nothing else.
--   - `appointments.number` is `APT-26-00001`, counted per organization and
--     year in `document_sequences`. Only new bookings are numbered (the
--     owner's decision of 2026-12-25), so there is no backfill.
--   - `service_label` is widened on bookings and series, since several names
--     share the line and one service's name may already be 120 long. Widening a
--     varchar rewrites nothing.
--
-- A customer books their own visit from the portal, and `document_sequences`
-- refuses the `self` scope outright. `next_appointment_number()` is the one
-- step they need: it moves this organization's own booking counter by one and
-- can name no other counter and no other organization.
--
-- RLS on the new table narrows through `appointments`' own policies for the
-- scopes that see only some bookings, as `job_card_notes` (0201) does through
-- `job_cards`.
--
-- Renumber at merge if another migration has taken 0204 by then.

ALTER TABLE "services" ADD COLUMN "label_ar" varchar(120);
--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "duration_mins" integer;
--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "price_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_duration_range" CHECK ("duration_mins" BETWEEN 5 AND 1440);
--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_price_non_negative" CHECK ("price_halalas" >= 0);
--> statement-breakpoint
CREATE UNIQUE INDEX "services_org_id_key" ON "services" ("org_id","id");
--> statement-breakpoint
ALTER TABLE "appointments" ALTER COLUMN "service_label" TYPE varchar(240);
--> statement-breakpoint
ALTER TABLE "appointment_series" ALTER COLUMN "service_label" TYPE varchar(240);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "number" varchar(24);
--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "notes" text;
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_notes_length" CHECK (char_length("notes") <= 1000);
--> statement-breakpoint
CREATE UNIQUE INDEX "appointments_org_number_idx" ON "appointments" ("org_id","number");
--> statement-breakpoint
CREATE TABLE "appointment_services" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"appointment_id" varchar(26) NOT NULL,
	"service_id" varchar(26) NOT NULL,
	"position" integer NOT NULL,
	"label" varchar(120) NOT NULL,
	"label_ar" varchar(120),
	"duration_mins" integer,
	"price_halalas" bigint,
	CONSTRAINT "appointment_services_duration_range" CHECK ("duration_mins" BETWEEN 5 AND 1440),
	CONSTRAINT "appointment_services_price_non_negative" CHECK ("price_halalas" >= 0)
);
--> statement-breakpoint
ALTER TABLE "appointment_services" ADD CONSTRAINT "appointment_services_org_id_organizations_id_fk"
  FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "appointment_services" ADD CONSTRAINT "appointment_services_appointment_fk"
  FOREIGN KEY ("org_id","appointment_id") REFERENCES "public"."appointments"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "appointment_services" ADD CONSTRAINT "appointment_services_service_fk"
  FOREIGN KEY ("org_id","service_id") REFERENCES "public"."services"("org_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_services_once_idx" ON "appointment_services" ("org_id","appointment_id","service_id");
--> statement-breakpoint
CREATE INDEX "appointment_services_service_idx" ON "appointment_services" ("org_id","service_id");
--> statement-breakpoint
ALTER TABLE "appointment_services" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_services" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "appointment_services" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "appointment_services" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "appointment_services" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR appointment_id IN (SELECT id FROM appointments))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR appointment_id IN (SELECT id FROM appointments));
--> statement-breakpoint
CREATE POLICY r_self ON "appointment_services" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR appointment_id IN (SELECT id FROM appointments))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR appointment_id IN (SELECT id FROM appointments));
--> statement-breakpoint
CREATE POLICY r_external ON "appointment_services" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER appointment_services_bump_version BEFORE UPDATE ON "appointment_services"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION next_appointment_number() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'all' AS $fn$
DECLARE
  yr integer := extract(year FROM now() AT TIME ZONE 'UTC');
  n bigint;
BEGIN
  -- No organization in context: `org_id` is NOT NULL, so this fails rather
  -- than counting for nobody.
  INSERT INTO document_sequences AS d (org_id, doc_type, period, last_value)
  VALUES (app_org(), 'APT', yr, 1)
  ON CONFLICT (org_id, doc_type, period)
  DO UPDATE SET last_value = d.last_value + 1, updated_at = now()
  RETURNING d.last_value INTO n;
  RETURN 'APT-' || lpad((yr % 100)::text, 2, '0') || '-' || lpad(n::text, greatest(5, length(n::text)), '0');
END
$fn$;
