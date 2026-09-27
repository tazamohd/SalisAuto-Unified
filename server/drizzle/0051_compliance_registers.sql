-- Compliance registers (BLK-013 wave 2, pack AF). Six screens rendered an
-- honest GAP state — Compliance Management, ISO Quality Management,
-- Environmental Compliance, Safety Incidents, Equipment Calibration and
-- Contract Management — because nothing recorded any of what they describe.
-- These seven tables are what they read and write now.
--
-- ─── What is recorded, and what is derived ─────────────────────────────────
--
-- Recorded: what a person knows and enters — an obligation's regulator and due
-- date, a nonconformity's root cause, a waste consignment's quantity and
-- manifest number, when an incident happened, a tool's calibration interval,
-- a contract's term and notice period.
--
-- Derived, and therefore *not columns*:
--   * "overdue" — for an obligation or a corrective action, the due date has
--     passed and it is not finished; for a tool, its last calibration plus its
--     own `interval_days` is behind today. No status CHECK below admits it, so
--     it cannot be set, go stale, or disagree with the date it comes from.
--   * a tool's next due date — the latest `calibrated_on` plus
--     `interval_days`, computed on read by `GET /quality/calibration/status`.
--   * "expiring" for a contract — active, and today is inside its own recorded
--     notice period before `end_date`.
--
-- Server-derived from the lifecycle transition, never accepted as input
-- (`server/src/writers.ts`): `met_at`, `verified_at`/`verified_by`,
-- `closed_at`, `confirmed_at`, `activated_at`, `ended_at`; and the reporter's
-- or raiser's name, from the signed-in principal. Same discipline as
-- `equipment_warranties.claimed_at` and `training_courses.published_at`.
-- Every lifecycle is an explicit transition table in
-- `packages/contract/src/entities/compliance.ts`, enforced by the writer.
--
-- Money is `bigint` halalas (`contracts.value_halalas`,
-- `waste_disposals.cost_halalas`), non-negative by CHECK. Quantities are whole
-- numbers of a named unit and positive by CHECK.
--
-- Branch: every row takes the creating principal's branch (the generic router
-- writes it from the access token), and `r_branch` narrows a branch-scoped
-- manager or qc to their own branch — the incident log in particular is
-- branch-scoped by that policy, not by a WHERE clause.
CREATE TABLE IF NOT EXISTS "compliance_obligations" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"title" varchar(200) NOT NULL,
	"regulator" varchar(120) NOT NULL,
	"reference" varchar(120),
	"category" varchar(24) DEFAULT 'other' NOT NULL,
	"owner_name" varchar(200),
	"due_date" date,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"met_at" timestamp with time zone,
	"evidence_note" text,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quality_nonconformities" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"severity" varchar(16) DEFAULT 'minor' NOT NULL,
	"source" varchar(24) DEFAULT 'other' NOT NULL,
	"job_card_id" varchar(26),
	"job_card_code" varchar(32),
	"root_cause" text,
	"corrective_action" text,
	"action_due_date" date,
	"status" varchar(16) DEFAULT 'raised' NOT NULL,
	"raised_by_name" varchar(200),
	"verified_at" timestamp with time zone,
	"verified_by" varchar(26),
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waste_disposals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"waste_type" varchar(24) NOT NULL,
	"quantity" integer NOT NULL,
	"unit" varchar(8) NOT NULL,
	"method" varchar(16) NOT NULL,
	"carrier_name" varchar(200) NOT NULL,
	"carrier_licence" varchar(120),
	"manifest_ref" varchar(120),
	"collected_on" date,
	"cost_halalas" bigint DEFAULT 0 NOT NULL,
	"status" varchar(24) DEFAULT 'pending_collection' NOT NULL,
	"confirmed_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "safety_incidents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"location" varchar(200),
	"severity" varchar(16) NOT NULL,
	"injury" boolean DEFAULT false NOT NULL,
	"description" text NOT NULL,
	"immediate_action" text,
	"root_cause" text,
	"corrective_actions" text,
	"status" varchar(16) DEFAULT 'reported' NOT NULL,
	"reported_by_name" varchar(200),
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "calibration_equipment" (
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
	"name" varchar(200) NOT NULL,
	"category" varchar(32) DEFAULT 'other' NOT NULL,
	"serial_number" varchar(120),
	"manufacturer" varchar(120),
	"location" varchar(200),
	"interval_days" integer,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "calibration_records" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"equipment_id" varchar(26) NOT NULL,
	"equipment_code" varchar(32) NOT NULL,
	"calibrated_on" date NOT NULL,
	"performed_by" varchar(200) NOT NULL,
	"certificate_ref" varchar(120),
	"result" varchar(16) NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "contracts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"title" varchar(200) NOT NULL,
	"counterparty_type" varchar(16) NOT NULL,
	"customer_id" varchar(26),
	"supplier_id" varchar(26),
	"counterparty_name" varchar(200) NOT NULL,
	"contract_type" varchar(24) NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"value_halalas" bigint DEFAULT 0 NOT NULL,
	"auto_renew" boolean DEFAULT false NOT NULL,
	"notice_days" integer,
	"renewal_terms" text,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"activated_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "compliance_obligations" ADD CONSTRAINT "compliance_obligations_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_nonconformities" ADD CONSTRAINT "quality_nonconformities_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waste_disposals" ADD CONSTRAINT "waste_disposals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "safety_incidents" ADD CONSTRAINT "safety_incidents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_equipment" ADD CONSTRAINT "calibration_equipment_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_records" ADD CONSTRAINT "calibration_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "compliance_obligations_org_code_idx" ON "compliance_obligations" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "quality_nonconformities_org_code_idx" ON "quality_nonconformities" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "waste_disposals_org_code_idx" ON "waste_disposals" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "safety_incidents_org_code_idx" ON "safety_incidents" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "calibration_equipment_org_code_idx" ON "calibration_equipment" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "contracts_org_code_idx" ON "contracts" ("org_id","code");
--> statement-breakpoint
-- A calibration record names its tool by ULID, and referencing `(org_id, id)`
-- rather than `(id)` alone makes the reference same-tenant by construction —
-- the technique 0026 uses for `training_enrolments.employee_id`. The unique
-- constraint adds no uniqueness (`id` is the key); it exists to be a legal
-- foreign-key target. `ON DELETE restrict`: a tool with a calibration history
-- is retired, not deleted from under it.
DO $$ BEGIN
  ALTER TABLE "calibration_equipment" ADD CONSTRAINT "calibration_equipment_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_records" ADD CONSTRAINT "calibration_records_equipment_fk"
    FOREIGN KEY ("org_id","equipment_id") REFERENCES "public"."calibration_equipment"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The counterparty and job-card links. Plain references to the key: the
-- writer resolves each one inside the request's RLS-scoped transaction, so a
-- foreign or unknown id is refused as `not_found` before it reaches here.
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_customer_id_fk"
    FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_supplier_id_fk"
    FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_nonconformities" ADD CONSTRAINT "quality_nonconformities_job_card_id_fk"
    FOREIGN KEY ("job_card_id") REFERENCES "public"."job_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The invariants that hold whatever a writer does. The status CHECKs keep
-- "overdue" and "expiring" out of the stored column for good: they are
-- derived, and a row claiming one would be a stored guess.
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_value_non_negative" CHECK (value_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_notice_days_non_negative" CHECK (notice_days IS NULL OR notice_days >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_end_after_start" CHECK (end_date IS NULL OR end_date >= start_date);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "contracts" ADD CONSTRAINT "contracts_status_known" CHECK (status IN ('draft','active','expired','terminated'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waste_disposals" ADD CONSTRAINT "waste_disposals_quantity_positive" CHECK (quantity > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waste_disposals" ADD CONSTRAINT "waste_disposals_cost_non_negative" CHECK (cost_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "waste_disposals" ADD CONSTRAINT "waste_disposals_status_known" CHECK (status IN ('pending_collection','collected','confirmed','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_equipment" ADD CONSTRAINT "calibration_equipment_interval_positive" CHECK (interval_days IS NULL OR interval_days > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_equipment" ADD CONSTRAINT "calibration_equipment_status_known" CHECK (status IN ('active','out_of_service','retired'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "calibration_records" ADD CONSTRAINT "calibration_records_result_known" CHECK (result IN ('pass','adjusted','fail'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "compliance_obligations" ADD CONSTRAINT "compliance_obligations_status_known" CHECK (status IN ('open','in_progress','met','waived'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "quality_nonconformities" ADD CONSTRAINT "quality_nonconformities_status_known" CHECK (status IN ('raised','investigating','action','verified','closed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "safety_incidents" ADD CONSTRAINT "safety_incidents_status_known" CHECK (status IN ('reported','investigating','actions','closed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compliance_obligations_org_idx" ON "compliance_obligations" ("org_id","branch_id","status","due_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quality_nonconformities_org_idx" ON "quality_nonconformities" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waste_disposals_org_idx" ON "waste_disposals" ("org_id","branch_id","status","collected_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "safety_incidents_org_idx" ON "safety_incidents" ("org_id","branch_id","status","occurred_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calibration_equipment_org_idx" ON "calibration_equipment" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "calibration_records_equipment_idx" ON "calibration_records" ("org_id","equipment_id","calibrated_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contracts_org_idx" ON "contracts" ("org_id","branch_id","status","end_date");
--> statement-breakpoint
-- RLS, written out literally per table (see 0025/0026): `tools/docs/check.mjs`
-- reads these statements as text. Tenant isolation permissive; branch
-- narrowing restrictive; and `r_self` denies both external scopes outright —
-- a customer on the portal and a supplier have no business in a workshop's
-- incident log, its nonconformities, its waste manifests or its contract
-- register, and no grant in the matrix gives them any.
--> statement-breakpoint
ALTER TABLE "compliance_obligations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "compliance_obligations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "compliance_obligations" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "compliance_obligations" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "compliance_obligations" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER compliance_obligations_bump_version BEFORE UPDATE ON "compliance_obligations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "quality_nonconformities" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "quality_nonconformities" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "quality_nonconformities" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "quality_nonconformities" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "quality_nonconformities" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER quality_nonconformities_bump_version BEFORE UPDATE ON "quality_nonconformities"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "waste_disposals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "waste_disposals" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "waste_disposals" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "waste_disposals" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "waste_disposals" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER waste_disposals_bump_version BEFORE UPDATE ON "waste_disposals"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "safety_incidents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "safety_incidents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "safety_incidents" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "safety_incidents" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "safety_incidents" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER safety_incidents_bump_version BEFORE UPDATE ON "safety_incidents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "calibration_equipment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "calibration_equipment" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "calibration_equipment" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "calibration_equipment" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "calibration_equipment" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER calibration_equipment_bump_version BEFORE UPDATE ON "calibration_equipment"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "calibration_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "calibration_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "calibration_records" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "calibration_records" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "calibration_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER calibration_records_bump_version BEFORE UPDATE ON "calibration_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "contracts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "contracts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "contracts" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "contracts" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY r_self ON "contracts" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER contracts_bump_version BEFORE UPDATE ON "contracts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- r_external (0050_portal_scopes.sql): every RLS table carries a supplier
-- policy, deny-by-default. r_self above already refuses the external scope;
-- this names it the way portal-supplier.test.ts's structural check requires,
-- so a later edit to r_self cannot silently open these registers to a supplier.
--> statement-breakpoint
CREATE POLICY r_external ON "compliance_obligations" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "quality_nonconformities" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "waste_disposals" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "safety_incidents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "calibration_equipment" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "calibration_records" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE POLICY r_external ON "contracts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
