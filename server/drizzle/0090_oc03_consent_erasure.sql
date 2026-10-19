-- OC-03: the privacy foundation — consent and data-subject requests.
--
-- Two registers under the `compliance` module, the code the retention work
-- (V5-04) builds on. Both are the garage's own staff tools: the customer
-- portal (`self`) and the supplier portal (`external`) are denied outright,
-- because a subject exercises a right by filing a request with the controller,
-- not by reading the controller's rights log.
--
-- ## consent_records
--
-- One standing per (organization, customer, purpose). Withdrawing consent is a
-- flip of `granted` with `withdrawn_at` stamped by the writer; the audit log is
-- the history of the flips, so the row holds the current standing and the trail
-- lives where every other change does. The subject is `customer_id` and nothing
-- else — the name is read from the customer, never copied — so an erasure of the
-- customer leaves nothing to erase here.
--
-- ## data_subject_requests
--
-- The PDPL rights log: access, portability, rectification, erasure, restriction.
-- `status` moves by the table in `entities/privacy.ts`
-- (`received → verifying → in_progress → completed`, rejectable while open) and
-- `server/src/privacy-writers.ts` refuses any move not listed. The transition
-- timestamps are derived from the move, never posted.
--
-- When an `erasure` reaches `completed`, the writer anonymises the matched
-- customer's personal data that no exemption keeps (the `customers` row and the
-- owner name carried on their `vehicles`), in the same transaction, and records
-- in `exemptions_applied` the classes it left whole — tax invoices, payments,
-- the ZATCA chain, the ledger, and the audit trail. No legal *period* is stored
-- here or anywhere in this migration: how long an exempt class is kept is an
-- organization setting confirmed with counsel (V5-04), not a constant.
--
-- `due_date` is a plain date staff set from that same statutory window; it is
-- never computed from a hard-coded number.

CREATE TABLE IF NOT EXISTS "consent_records" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"customer_id" varchar(26) NOT NULL,
	"purpose" varchar(40) NOT NULL,
	"granted" boolean NOT NULL,
	"channel" varchar(24),
	"basis" varchar(32),
	"granted_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"evidence_note" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consent_records_org_idx" ON "consent_records" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consent_records_customer_idx" ON "consent_records" ("org_id","customer_id");
--> statement-breakpoint
-- One live standing per subject and purpose. Partial on `deleted_at IS NULL` so
-- a retired record keeps its row and the pair can be recorded again.
CREATE UNIQUE INDEX IF NOT EXISTS "consent_records_org_customer_purpose_idx"
  ON "consent_records" ("org_id","customer_id","purpose") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_purpose_known"
    CHECK ("purpose" IN ('service_communications','marketing','data_processing','data_sharing_insurer','data_sharing_parts','profiling'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_channel_known"
    CHECK ("channel" IS NULL OR "channel" IN ('web_form','paper','phone','in_person','import'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_basis_known"
    CHECK ("basis" IS NULL OR "basis" IN ('consent','contract','legal_obligation','legitimate_interest','vital_interest'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "consent_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "consent_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "consent_records" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "consent_records" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "consent_records" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "consent_records" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER consent_records_bump_version BEFORE UPDATE ON "consent_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "data_subject_requests" (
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
	"request_type" varchar(24) NOT NULL,
	"status" varchar(24) DEFAULT 'received' NOT NULL,
	"subject_name" varchar(200) NOT NULL,
	"subject_contact" varchar(254),
	"customer_id" varchar(26),
	"details" text,
	"due_date" date,
	"verified_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"rejected_at" timestamp with time zone,
	"rejection_reason" text,
	"handled_by" varchar(26),
	"exemptions_applied" jsonb,
	"records_affected" integer
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "data_subject_requests_org_idx" ON "data_subject_requests" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "data_subject_requests_customer_idx" ON "data_subject_requests" ("org_id","customer_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "data_subject_requests_org_code_idx"
  ON "data_subject_requests" ("org_id","code") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_type_known"
    CHECK ("request_type" IN ('access','portability','rectification','erasure','restriction'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_status_known"
    CHECK ("status" IN ('received','verifying','in_progress','completed','rejected'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_code_trimmed"
    CHECK ("code" = btrim("code") AND length("code") > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "data_subject_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "data_subject_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "data_subject_requests" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "data_subject_requests" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "data_subject_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "data_subject_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER data_subject_requests_bump_version BEFORE UPDATE ON "data_subject_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
