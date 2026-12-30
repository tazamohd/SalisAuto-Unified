-- 0236 — Insurance payer flow C6 (HANDOFF §6, screens I1–I4).
--
-- * users.payer_partner_id + app_payer_partner(): the insurer assessor's
--   binding — the insurer partner this account decides for. Read from the
--   caller's own users row, like app_supplier() (0069). Null for everyone
--   else, so an unlinked assessor decides nothing.
-- * insurance_claims gains the job-card claim fields (insurer partner, Najm
--   number as typed, liability %, coverage type, note to the assessor), the
--   review state, the version under review, the authorization it holds and
--   the deductible payment. The deductible is the existing
--   customer_contribution_halalas (incl. VAT). One live claim per job card.
-- * insurance_claim_decisions: every insurer decision. Append-only.
-- * insurance_remittances: RMT-YYYY-NNNN, recorded as one billing payment.
--   Append-only.
--
-- New tables: RLS in the 0085/0086/0229 style; no self or external
-- principal reads them — the insurer portal resolves app_payer_partner()
-- under the caller's context and reads on the server's behalf, filtered to
-- that insurer.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "payer_partner_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_payer_partner_fk"
    FOREIGN KEY ("org_id","payer_partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_payer_partner_idx" ON "users" USING btree ("org_id","payer_partner_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app_payer_partner() RETURNS text
  LANGUAGE sql STABLE AS
$$ SELECT payer_partner_id FROM users WHERE id = app_user() AND deleted_at IS NULL LIMIT 1 $$;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "payer_partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "najm_number" varchar(40);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "liability_pct" integer;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "coverage_type" varchar(24);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "note_to_assessor" text;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "submitted_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "review_state" varchar(24) DEFAULT 'draft' NOT NULL;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "review_version_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "conditions" text;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "authorization_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "deductible_paid_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "deductible_payment_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "decided_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "decided_at" timestamp with time zone;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_claims_org_id_key" ON "insurance_claims" USING btree ("org_id","id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_review_state_check"
    CHECK ("review_state" IN ('draft','awaiting_review','awaiting_surveyor','revision_requested','authorized','rejected'));
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_liability_pct_check"
    CHECK ("liability_pct" IS NULL OR "liability_pct" BETWEEN 0 AND 100);
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_deductible_check"
    CHECK ("customer_contribution_halalas" >= 0);
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_submitted_check"
    CHECK ("review_state" = 'draft' OR "submitted_at" IS NOT NULL);
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_authorized_check"
    CHECK ("review_state" <> 'authorized' OR "authorization_id" IS NOT NULL);
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_payer_partner_fk"
    FOREIGN KEY ("org_id","payer_partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_review_version_fk"
    FOREIGN KEY ("org_id","review_version_id") REFERENCES "public"."estimate_versions"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_claims" ADD CONSTRAINT "insurance_claims_deductible_payment_fk"
    FOREIGN KEY ("org_id","deductible_payment_id") REFERENCES "public"."payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One live payer claim per job card. Claims recorded outside this flow (the
-- claims screen may link several to one card) name no payer and are left out,
-- so the index always builds over the claims that already exist.
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_claims_job_card_idx" ON "insurance_claims" USING btree ("org_id","job_card_id")
  WHERE job_card_id IS NOT NULL AND payer_partner_id IS NOT NULL AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_claims_payer_partner_idx" ON "insurance_claims" USING btree ("org_id","payer_partner_id","review_state");
--> statement-breakpoint
-- Once submitted, the claim's facts are fixed: the insurer decided on them.
CREATE OR REPLACE FUNCTION insurance_claims_submitted_fixed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.submitted_at IS NOT NULL AND (
       NEW.payer_partner_id IS DISTINCT FROM OLD.payer_partner_id
    OR NEW.policy_number IS DISTINCT FROM OLD.policy_number
    OR NEW.najm_number IS DISTINCT FROM OLD.najm_number
    OR NEW.liability_pct IS DISTINCT FROM OLD.liability_pct
    OR NEW.coverage_type IS DISTINCT FROM OLD.coverage_type
    OR NEW.incident_date IS DISTINCT FROM OLD.incident_date
    OR NEW.customer_contribution_halalas IS DISTINCT FROM OLD.customer_contribution_halalas
    OR NEW.job_card_id IS DISTINCT FROM OLD.job_card_id) THEN
    RAISE EXCEPTION 'insurance_claims: % was submitted; its claim facts are fixed', OLD.id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'insurance_claims_submitted_fixed';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER insurance_claims_submitted_fixed BEFORE UPDATE ON "insurance_claims"
  FOR EACH ROW EXECUTE FUNCTION insurance_claims_submitted_fixed();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "insurance_claim_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"claim_id" varchar(26) NOT NULL,
	"version_id" varchar(26) NOT NULL,
	"action" varchar(24) NOT NULL,
	"decided_by" varchar(26) NOT NULL,
	"reason" varchar(1000),
	"conditions" text,
	"approved_total_halalas" bigint NOT NULL,
	"insurer_pays_halalas" bigint NOT NULL,
	"deductible_halalas" bigint NOT NULL,
	"authorization_id" varchar(26),
	CONSTRAINT "insurance_claim_decisions_action_check" CHECK ("action" IN ('approve','reject','request_surveyor')),
	CONSTRAINT "insurance_claim_decisions_reason_check" CHECK ("action" = 'approve' OR "reason" IS NOT NULL),
	CONSTRAINT "insurance_claim_decisions_amounts_check" CHECK ("approved_total_halalas" >= 0 AND "insurer_pays_halalas" >= 0 AND "deductible_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_claim_decisions" ADD CONSTRAINT "insurance_claim_decisions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_claim_decisions" ADD CONSTRAINT "insurance_claim_decisions_claim_fk"
    FOREIGN KEY ("org_id","claim_id") REFERENCES "public"."insurance_claims"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_claim_decisions" ADD CONSTRAINT "insurance_claim_decisions_version_fk"
    FOREIGN KEY ("org_id","version_id") REFERENCES "public"."estimate_versions"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_claim_decisions_claim_idx" ON "insurance_claim_decisions" USING btree ("org_id","claim_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION insurance_claim_decisions_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'insurance_claim_decisions is append-only: an insurer decision is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER insurance_claim_decisions_no_change BEFORE UPDATE OR DELETE ON "insurance_claim_decisions"
  FOR EACH ROW EXECUTE FUNCTION insurance_claim_decisions_append_only();
--> statement-breakpoint
CREATE TRIGGER insurance_claim_decisions_no_truncate BEFORE TRUNCATE ON "insurance_claim_decisions"
  FOR EACH STATEMENT EXECUTE FUNCTION insurance_claim_decisions_append_only();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "insurance_remittances" (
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
	"insurer_partner_id" varchar(26) NOT NULL,
	"received_on" date NOT NULL,
	"amount_halalas" bigint NOT NULL,
	"reference" varchar(60) NOT NULL,
	"payment_id" varchar(26) NOT NULL,
	CONSTRAINT "insurance_remittances_amount_check" CHECK ("amount_halalas" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurance_remittances" ADD CONSTRAINT "insurance_remittances_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_remittances" ADD CONSTRAINT "insurance_remittances_insurer_partner_fk"
    FOREIGN KEY ("org_id","insurer_partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
  ALTER TABLE "insurance_remittances" ADD CONSTRAINT "insurance_remittances_payment_fk"
    FOREIGN KEY ("org_id","payment_id") REFERENCES "public"."payments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_remittances_org_code_idx" ON "insurance_remittances" USING btree ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_remittances_insurer_idx" ON "insurance_remittances" USING btree ("org_id","insurer_partner_id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION insurance_remittances_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'insurance_remittances is append-only: a recorded remittance is never edited' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER insurance_remittances_no_change BEFORE UPDATE OR DELETE ON "insurance_remittances"
  FOR EACH ROW EXECUTE FUNCTION insurance_remittances_append_only();
--> statement-breakpoint
CREATE TRIGGER insurance_remittances_no_truncate BEFORE TRUNCATE ON "insurance_remittances"
  FOR EACH STATEMENT EXECUTE FUNCTION insurance_remittances_append_only();
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['insurance_claim_decisions','insurance_remittances'] LOOP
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
