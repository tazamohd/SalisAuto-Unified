-- 0177 — Fleet payer flow C5: release (G4, owner decision #15).
--
-- * fleet_release_overrides: RLO-YYYY-NNNN. Reception asks finance to
--   release a blocked fleet vehicle once. pending → approved | declined,
--   approved → used (by the gate pass it unblocks). Forward only, never
--   deleted; the figures it was asked on are fixed.
-- * fleet_pickup_checks: every collector check at the desk — name, ID last
--   four, whether the code matched. Append-only.

CREATE TABLE IF NOT EXISTS "fleet_release_overrides" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"invoice_total_halalas" bigint NOT NULL,
	"over_limit_halalas" bigint NOT NULL,
	"overdue_days" integer,
	"on_hold" boolean NOT NULL,
	"reason" varchar(1000) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"requested_by" varchar(26) NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" varchar(26),
	"decided_at" timestamp with time zone,
	"decision_note" varchar(1000),
	"used_at" timestamp with time zone,
	"gate_pass_id" varchar(26),
	CONSTRAINT "fleet_release_overrides_status_check" CHECK ("status" IN ('pending','approved','declined','used')),
	CONSTRAINT "fleet_release_overrides_amounts_check" CHECK ("invoice_total_halalas" >= 0 AND "over_limit_halalas" >= 0),
	CONSTRAINT "fleet_release_overrides_decided_check" CHECK ("status" = 'pending' OR ("decided_by" IS NOT NULL AND "decided_at" IS NOT NULL)),
	CONSTRAINT "fleet_release_overrides_used_check" CHECK (("status" = 'used') = ("used_at" IS NOT NULL)),
	CONSTRAINT "fleet_release_overrides_sod_check" CHECK ("decided_by" IS NULL OR "decided_by" <> "requested_by")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_release_overrides" ADD CONSTRAINT "fleet_release_overrides_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_release_overrides" ADD CONSTRAINT "fleet_release_overrides_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_release_overrides" ADD CONSTRAINT "fleet_release_overrides_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_release_overrides_org_code_idx" ON "fleet_release_overrides" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_release_overrides_job_idx" ON "fleet_release_overrides" USING btree ("org_id","job_card_id","status");
--> statement-breakpoint
-- One open request per job card at a time.
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_release_overrides_one_open_idx" ON "fleet_release_overrides" USING btree ("org_id","job_card_id")
  WHERE "status" IN ('pending','approved');
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_release_overrides_forward_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fleet_release_overrides is never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.code IS DISTINCT FROM OLD.code THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — code is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.job_card_id IS DISTINCT FROM OLD.job_card_id THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — job_card_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.fleet_id IS DISTINCT FROM OLD.fleet_id THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — fleet_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.invoice_total_halalas IS DISTINCT FROM OLD.invoice_total_halalas THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — invoice_total_halalas is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.over_limit_halalas IS DISTINCT FROM OLD.over_limit_halalas THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — over_limit_halalas is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.overdue_days IS DISTINCT FROM OLD.overdue_days THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — overdue_days is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.on_hold IS DISTINCT FROM OLD.on_hold THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — on_hold is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.reason IS DISTINCT FROM OLD.reason THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — reason is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.requested_by IS DISTINCT FROM OLD.requested_by THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — requested_by is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.requested_at IS DISTINCT FROM OLD.requested_at THEN
    RAISE EXCEPTION 'fleet_release_overrides: % — requested_at is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT ((OLD.status = 'pending' AND NEW.status = 'approved') OR (OLD.status = 'pending' AND NEW.status = 'declined') OR (OLD.status = 'approved' AND NEW.status = 'used')) THEN
    RAISE EXCEPTION 'fleet_release_overrides: % cannot move from % to %', OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'fleet_release_overrides_forward_only';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_release_overrides_forward_only BEFORE UPDATE OR DELETE ON "fleet_release_overrides"
  FOR EACH ROW EXECUTE FUNCTION fleet_release_overrides_forward_only();
--> statement-breakpoint
CREATE TRIGGER fleet_release_overrides_bump_version BEFORE UPDATE ON "fleet_release_overrides"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fleet_pickup_checks" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"collector_name" varchar(120) NOT NULL,
	"collector_id_last4" varchar(4) NOT NULL,
	"code_matches" boolean NOT NULL,
	"different_driver" boolean NOT NULL,
	CONSTRAINT "fleet_pickup_checks_id_last4_check" CHECK ("collector_id_last4" ~ '^[0-9]{4}$')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_pickup_checks" ADD CONSTRAINT "fleet_pickup_checks_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_pickup_checks" ADD CONSTRAINT "fleet_pickup_checks_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_pickup_checks" ADD CONSTRAINT "fleet_pickup_checks_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_pickup_checks_job_idx" ON "fleet_pickup_checks" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_pickup_checks_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'fleet_pickup_checks is append-only: a collector check is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_pickup_checks_no_change BEFORE UPDATE OR DELETE ON "fleet_pickup_checks"
  FOR EACH ROW EXECUTE FUNCTION fleet_pickup_checks_append_only();
--> statement-breakpoint
CREATE TRIGGER fleet_pickup_checks_no_truncate BEFORE TRUNCATE ON "fleet_pickup_checks"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_pickup_checks_append_only();
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fleet_release_overrides','fleet_pickup_checks'] LOOP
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
