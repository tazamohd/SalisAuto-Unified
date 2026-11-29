-- 0179 — Fleet payer flow C5: statements and payment notices (F3, X1).
--
-- * fleet_statements: STM-YYYY-NNNN, one per fleet and month, the figures
--   as issued (opening + invoiced − credit notes − payments). Append-only.
-- * fleet_payment_notices: the fleet says it paid by bank transfer; finance
--   allocates it as a billing payment or rejects it. submitted → allocated |
--   rejected, forward only. SADAD and mada are payment rails behind ports
--   and never reach this table (GovAccessNotConfigured).

CREATE TABLE IF NOT EXISTS "fleet_statements" (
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
	"fleet_id" varchar(26) NOT NULL,
	"partner_id" varchar(26) NOT NULL,
	"month" varchar(7) NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"due_date" date NOT NULL,
	"opening_halalas" bigint NOT NULL,
	"invoiced_count" integer NOT NULL,
	"invoiced_halalas" bigint NOT NULL,
	"credit_count" integer NOT NULL,
	"credit_halalas" bigint NOT NULL,
	"payments_halalas" bigint NOT NULL,
	"balance_due_halalas" bigint NOT NULL,
	"invoice_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "fleet_statements_month_check" CHECK ("month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "fleet_statements_period_check" CHECK ("period_end" >= "period_start" AND "due_date" >= "period_end"),
	CONSTRAINT "fleet_statements_figures_check" CHECK ("invoiced_halalas" >= 0 AND "credit_halalas" >= 0 AND "payments_halalas" >= 0 AND "invoiced_count" >= 0 AND "credit_count" >= 0 AND "balance_due_halalas" = "opening_halalas" + "invoiced_halalas" - "credit_halalas" - "payments_halalas")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_statements" ADD CONSTRAINT "fleet_statements_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_statements" ADD CONSTRAINT "fleet_statements_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_statements" ADD CONSTRAINT "fleet_statements_partner_fk"
    FOREIGN KEY ("org_id","partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_statements_org_code_idx" ON "fleet_statements" USING btree ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_statements_fleet_month_idx" ON "fleet_statements" USING btree ("org_id","fleet_id","month");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_statements_org_id_key" ON "fleet_statements" USING btree ("org_id","id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_statements_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'fleet_statements is append-only: an issued statement is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_statements_no_change BEFORE UPDATE OR DELETE ON "fleet_statements"
  FOR EACH ROW EXECUTE FUNCTION fleet_statements_append_only();
--> statement-breakpoint
CREATE TRIGGER fleet_statements_no_truncate BEFORE TRUNCATE ON "fleet_statements"
  FOR EACH STATEMENT EXECUTE FUNCTION fleet_statements_append_only();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fleet_payment_notices" (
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
	"statement_id" varchar(26) NOT NULL,
	"amount_mode" varchar(16) NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"method" varchar(16) NOT NULL,
	"reference" varchar(60) NOT NULL,
	"receipt_media_id" varchar(26),
	"status" varchar(16) DEFAULT 'submitted' NOT NULL,
	"payment_id" varchar(26),
	"rejection_reason" varchar(500),
	"handled_by" varchar(26),
	"handled_at" timestamp with time zone,
	CONSTRAINT "fleet_payment_notices_mode_check" CHECK ("amount_mode" IN ('overdue_only','full','other')),
	CONSTRAINT "fleet_payment_notices_method_check" CHECK ("method" IN ('bank_transfer')),
	CONSTRAINT "fleet_payment_notices_amount_check" CHECK ("amount_halalas" > 0),
	CONSTRAINT "fleet_payment_notices_status_check" CHECK ("status" IN ('submitted','allocated','rejected')),
	CONSTRAINT "fleet_payment_notices_outcome_check" CHECK (("status" = 'submitted' AND "payment_id" IS NULL AND "rejection_reason" IS NULL) OR ("status" = 'allocated' AND "payment_id" IS NOT NULL) OR ("status" = 'rejected' AND "rejection_reason" IS NOT NULL AND "payment_id" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_payment_notices" ADD CONSTRAINT "fleet_payment_notices_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_payment_notices" ADD CONSTRAINT "fleet_payment_notices_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_payment_notices" ADD CONSTRAINT "fleet_payment_notices_statement_fk"
    FOREIGN KEY ("org_id","statement_id") REFERENCES "public"."fleet_statements"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "fleet_payment_notices" ADD CONSTRAINT "fleet_payment_notices_payment_fk"
    FOREIGN KEY ("org_id","payment_id") REFERENCES "public"."payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_payment_notices_fleet_idx" ON "fleet_payment_notices" USING btree ("org_id","fleet_id","status");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION fleet_payment_notices_forward_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fleet_payment_notices is never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.fleet_id IS DISTINCT FROM OLD.fleet_id THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — fleet_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.statement_id IS DISTINCT FROM OLD.statement_id THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — statement_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.amount_mode IS DISTINCT FROM OLD.amount_mode THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — amount_mode is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.amount_halalas IS DISTINCT FROM OLD.amount_halalas THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — amount_halalas is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.method IS DISTINCT FROM OLD.method THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — method is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.reference IS DISTINCT FROM OLD.reference THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — reference is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.receipt_media_id IS DISTINCT FROM OLD.receipt_media_id THEN
    RAISE EXCEPTION 'fleet_payment_notices: % — receipt_media_id is fixed once written', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT ((OLD.status = 'submitted' AND NEW.status = 'allocated') OR (OLD.status = 'submitted' AND NEW.status = 'rejected')) THEN
    RAISE EXCEPTION 'fleet_payment_notices: % cannot move from % to %', OLD.id, OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'fleet_payment_notices_forward_only';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER fleet_payment_notices_forward_only BEFORE UPDATE OR DELETE ON "fleet_payment_notices"
  FOR EACH ROW EXECUTE FUNCTION fleet_payment_notices_forward_only();
--> statement-breakpoint
CREATE TRIGGER fleet_payment_notices_bump_version BEFORE UPDATE ON "fleet_payment_notices"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fleet_statements','fleet_payment_notices'] LOOP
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
