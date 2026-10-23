-- Repair authorization workspace: the garage's side of an insurer-funded
-- repair, stage by stage (contract: entities/repair-case.ts; routes:
-- routes/repair-cases.ts).
--
-- Four tables. `repair_cases` is the file itself — references captured at
-- intake, the identity and PDPL-consent facts the verify stage establishes,
-- the decision the insurer gave, and the settlement linkage. The children are
-- the estimate's lines, the evidence photos (bytes in the A1 media store,
-- only a storage key here), and the decision history.
--
-- What the CHECKs carry, because a route can be bypassed and a constraint
-- cannot:
--
--  * A closed case names its outcome and its closing time, and an open one
--    names neither — "closed" is never a stage a row half-enters.
--  * Consent cannot be recorded before the policyholder's OTP was verified:
--    consent is attributable to the person, and the OTP is how the person was
--    on the other end of the phone number we hold (the artifact of PDPL
--    attributability, same posture as the estimate signature in 0034).
--  * Only the ID's last four digits fit in the column, and they must be four
--    digits — the full national ID / Iqama number has nowhere to land.
--  * An approval carries its amount and its authorization number together.
--
-- No row here talks to an insurer, Najm or ZATCA. The references are typed
-- from the printed documents (docs/gov-access/najm-accident-reports.md), and
-- settlement reads the linked `invoices` rows' ZATCA state that the existing
-- e-invoicing module (src/zatca) maintains — this feature issues nothing and
-- signs nothing itself.

CREATE TABLE IF NOT EXISTS "repair_cases" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"case_number" varchar(40) NOT NULL,
	"stage" varchar(16) DEFAULT 'intake' NOT NULL,
	"outcome" varchar(16),
	"insurer_name" varchar(160) NOT NULL,
	"insurer_name_ar" varchar(160),
	"insurer_provider_id" varchar(26),
	"policy_no" varchar(24) NOT NULL,
	"claim_ref" varchar(24) NOT NULL,
	"najm_ref" varchar(16),
	"loss_date" date NOT NULL,
	"vehicle_make" varchar(80) NOT NULL,
	"vehicle_year" integer NOT NULL,
	"vehicle_plate" varchar(16) NOT NULL,
	"vehicle_vin" varchar(17) NOT NULL,
	"policy_vin" varchar(17) NOT NULL,
	"policy_plate" varchar(16) NOT NULL,
	"holder_name" varchar(200) NOT NULL,
	"holder_id_last4" varchar(4) NOT NULL,
	"holder_phone" varchar(24) NOT NULL,
	"deductible_halalas" bigint DEFAULT 0 NOT NULL,
	"estimate_rev" integer DEFAULT 1 NOT NULL,
	"amendment_note" text,
	"holder_verified_at" timestamp with time zone,
	"otp_challenge_id" varchar(26),
	"otp_verified_at" timestamp with time zone,
	"consent_share_at" timestamp with time zone,
	"consent_share_by" varchar(200),
	"consent_use_at" timestamp with time zone,
	"consent_use_by" varchar(200),
	"submitted_at" timestamp with time zone,
	"submitted_by" varchar(26),
	"approved_halalas" bigint,
	"authorization_no" varchar(40),
	"decided_by" varchar(26),
	"repair_started_at" timestamp with time zone,
	"parts_invoice_ref" varchar(120),
	"signoff_at" timestamp with time zone,
	"signoff_by" varchar(200),
	"signoff_challenge_id" varchar(26),
	"insurer_invoice_id" varchar(26),
	"customer_invoice_id" varchar(26),
	"insurer_paid_at" timestamp with time zone,
	"deductible_paid_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"claim_id" varchar(26),
	"policy_id" varchar(26),
	"incident_id" varchar(26),
	"customer_id" varchar(26)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "repair_case_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"case_id" varchar(26) NOT NULL,
	"line_no" integer NOT NULL,
	"description" varchar(200) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"qty" numeric(12, 3) NOT NULL,
	"unit_halalas" bigint DEFAULT 0 NOT NULL,
	"amount_halalas" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "repair_case_photos" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"case_id" varchar(26) NOT NULL,
	"phase" varchar(16) NOT NULL,
	"caption" varchar(200),
	"storage_key" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_by" varchar(26)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "repair_case_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"case_id" varchar(26) NOT NULL,
	"decision_type" varchar(16) NOT NULL,
	"amount_halalas" bigint,
	"authorization_no" varchar(40),
	"note" text,
	"decided_by" varchar(26),
	"rev" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint

-- ── foreign keys ─────────────────────────────────────────────────────────────
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_lines" ADD CONSTRAINT "repair_case_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_lines" ADD CONSTRAINT "repair_case_lines_case_id_repair_cases_id_fk"
    FOREIGN KEY ("case_id") REFERENCES "public"."repair_cases"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_photos" ADD CONSTRAINT "repair_case_photos_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_photos" ADD CONSTRAINT "repair_case_photos_case_id_repair_cases_id_fk"
    FOREIGN KEY ("case_id") REFERENCES "public"."repair_cases"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_decisions" ADD CONSTRAINT "repair_case_decisions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_decisions" ADD CONSTRAINT "repair_case_decisions_case_id_repair_cases_id_fk"
    FOREIGN KEY ("case_id") REFERENCES "public"."repair_cases"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── what a row may claim about itself ────────────────────────────────────────
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_stage_check"
    CHECK (stage IN ('intake','verify','evidence','review','repair','completion','settlement','closed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A closed file names how it closed and when; an open one names neither.
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_closed_check"
    CHECK (
      (stage = 'closed' AND outcome IN ('completed','rejected','void') AND closed_at IS NOT NULL)
      OR (stage <> 'closed' AND outcome IS NULL AND closed_at IS NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Consent is attributable (PDPL): it cannot predate the OTP that put the
-- policyholder on the line, and each consent carries who gave it.
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_consent_after_otp_check"
    CHECK (
      ((consent_share_at IS NULL) OR otp_verified_at IS NOT NULL)
      AND ((consent_use_at IS NULL) OR otp_verified_at IS NOT NULL)
      AND ((consent_share_at IS NULL) = (consent_share_by IS NULL))
      AND ((consent_use_at IS NULL) = (consent_use_by IS NULL))
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The full national ID / Iqama number has nowhere to land: four digits fit.
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_id_last4_check"
    CHECK (holder_id_last4 ~ '^[0-9]{4}$');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- An approval is an amount and an authorization number together, or neither.
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_approval_check"
    CHECK ((approved_halalas IS NULL) = (authorization_no IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_cases" ADD CONSTRAINT "repair_cases_money_check"
    CHECK (deductible_halalas >= 0 AND (approved_halalas IS NULL OR approved_halalas >= 0));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_lines" ADD CONSTRAINT "repair_case_lines_kind_check"
    CHECK (kind IN ('part','labour','paint'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_lines" ADD CONSTRAINT "repair_case_lines_money_check"
    CHECK (qty > 0 AND unit_halalas >= 0 AND amount_halalas >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_photos" ADD CONSTRAINT "repair_case_photos_phase_check"
    CHECK (phase IN ('damage','after'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "repair_case_decisions" ADD CONSTRAINT "repair_case_decisions_type_check"
    CHECK (decision_type IN ('approve','amend','reject','supplement'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A recorded approval carries its authorization number; nothing else does.
DO $$ BEGIN
  ALTER TABLE "repair_case_decisions" ADD CONSTRAINT "repair_case_decisions_auth_check"
    CHECK ((decision_type = 'approve') = (authorization_no IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

-- ── indexes ──────────────────────────────────────────────────────────────────
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_org_number_idx"
  ON "repair_cases" ("org_id","case_number");
--> statement-breakpoint
-- One *open* case per insurer claim reference: scoped to the insurer, because
-- references are issued per insurer and two insurers may legitimately coin the
-- same CLM number. A closed file does not block a genuinely new claim that
-- reuses one.
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_org_claim_ref_open_idx"
  ON "repair_cases" ("org_id","insurer_name","claim_ref")
  WHERE "closed_at" is null and "deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "repair_cases_org_idx"
  ON "repair_cases" ("org_id","branch_id","stage");
--> statement-breakpoint
-- A settlement document settles one case: without these, one cleared insurer
-- invoice could satisfy the ZATCA close gate on every open case at once. The
-- route refuses first; these hold under concurrency.
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_insurer_invoice_idx"
  ON "repair_cases" ("insurer_invoice_id")
  WHERE "insurer_invoice_id" is not null and "deleted_at" is null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "repair_cases_customer_invoice_idx"
  ON "repair_cases" ("customer_invoice_id")
  WHERE "customer_invoice_id" is not null and "deleted_at" is null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "repair_case_lines_case_idx"
  ON "repair_case_lines" ("org_id","case_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "repair_case_photos_case_idx"
  ON "repair_case_photos" ("org_id","case_id","phase");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "repair_case_decisions_case_idx"
  ON "repair_case_decisions" ("org_id","case_id","created_at");
--> statement-breakpoint

-- ── row-level security ───────────────────────────────────────────────────────
-- The wrapped call form 0078 settled and 0086 applied: each app_*() is wrapped
-- so PostgreSQL evaluates it once per statement instead of once per row
-- (tests/rls-initplan.test.ts checks this). `self` and `external` are denied
-- outright on all four tables: a repair case holds the policyholder's phone
-- and the staff's verification notes, which are the workshop's handling of the
-- matter, not a portal surface. A customer-facing view would be its own
-- surface with its own access question.
ALTER TABLE "repair_cases" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "repair_cases" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "repair_cases" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "repair_cases" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "repair_cases" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "repair_cases" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER repair_cases_bump_version BEFORE UPDATE ON "repair_cases"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "repair_case_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "repair_case_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "repair_case_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "repair_case_lines" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "repair_case_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "repair_case_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER repair_case_lines_bump_version BEFORE UPDATE ON "repair_case_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "repair_case_photos" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "repair_case_photos" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "repair_case_photos" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "repair_case_photos" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "repair_case_photos" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "repair_case_photos" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER repair_case_photos_bump_version BEFORE UPDATE ON "repair_case_photos"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "repair_case_decisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "repair_case_decisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "repair_case_decisions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "repair_case_decisions" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "repair_case_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "repair_case_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER repair_case_decisions_bump_version BEFORE UPDATE ON "repair_case_decisions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
