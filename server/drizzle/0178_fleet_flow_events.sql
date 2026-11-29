-- 0178 — Fleet payer flow C5: what the fleet was told.
--
-- * fleet_events: the "fleet notified" record — a walk-in waiting for the
--   fleet's confirmation, a wrong pickup code, a release, a supplement
--   reminder, an issued statement. Append-only; the portal reads it on the
--   fleet's behalf.

CREATE TABLE IF NOT EXISTS "fleet_events" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"job_card_id" varchar(26),
	"kind" varchar(40) NOT NULL,
	"message_en" text NOT NULL,
	"message_ar" text NOT NULL,
	CONSTRAINT "fleet_events_kind_check" CHECK ("kind" IN ('walk_in_arrived','pickup_code_wrong','supplement_reminder','released','statement_issued'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_events" ADD CONSTRAINT "fleet_events_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_events" ADD CONSTRAINT "fleet_events_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_events" ADD CONSTRAINT "fleet_events_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_events_fleet_idx" ON "fleet_events" USING btree ("org_id","fleet_id","created_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_events_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'fleet_events is append-only: what the fleet was told is never rewritten' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_events_no_change BEFORE UPDATE OR DELETE ON "fleet_events"
  FOR EACH ROW EXECUTE FUNCTION fleet_events_append_only();
--> statement-breakpoint
CREATE TRIGGER fleet_events_no_truncate BEFORE TRUNCATE ON "fleet_events"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_events_append_only();
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fleet_events'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
      USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
      WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))$p$, t);
    EXECUTE format($p$CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
      USING (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )
      WITH CHECK (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )$p$, t);
    EXECUTE format($p$CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'self')
      WITH CHECK ((SELECT app_scope()) <> 'self')$p$, t);
    EXECUTE format($p$CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'external')
      WITH CHECK ((SELECT app_scope()) <> 'external')$p$, t);
  END LOOP;
END $$;
