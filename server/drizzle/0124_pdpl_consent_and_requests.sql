-- OC-03 (N50) · PDPL: the consent register, data-subject requests, and the
-- tenant setting that decides when a request is due.
--
-- Three tables and one column, and the shape of all four is decided by two
-- rules this migration exists to enforce.
--
-- ─────────────────────────── rule one: a consent is recorded in ONE place
--
-- Two consent purposes already had a store before this migration:
--
--   * `ai_processing`  — `ai_org_settings.pdpl_opt_in` / `consent_at` /
--     `consent_by` (0041). The tenant's own opt-in to model processing.
--   * `marketing`      — `marketing_consent_records` (0091). Append-only, one
--     row per grant and per withdrawal, per customer and channel.
--
-- Copying either into `consent_records` would give the product two answers to
-- "did this person consent", and the copy is always the one that goes stale —
-- a withdrawal written to one table and not the other is a consent this system
-- would then be able to evidence falsely. So `consent_records` **refuses both
-- purposes at the database** (`consent_records_purpose_reused_elsewhere_check`),
-- and `routes/pdpl.ts` builds the register by reading all three sources. The
-- CHECK is the point: a later writer that means well cannot duplicate them.
--
-- What `consent_records` is for is the purposes with no home. Today that is
-- `attendance_location` — 0093 added the coordinate captured on a punch and the
-- `branches.pdpl_notice_ar` / `pdpl_notice_en` text the punch screen shows, but
-- nothing recorded the employee's answer to that notice. This table is where
-- that answer goes.
--
-- Like `marketing_consent_records`, this table is **append-only**: a decision
-- that can be edited is not evidence of anything. A withdrawal is a new row
-- carrying `withdrawn_at`, never an UPDATE of the grant. `granted_at` and
-- `withdrawn_at` are therefore mutually exclusive and one of them is always
-- present (`consent_records_decision_check`), so "the newest row for this
-- subject × purpose × channel" is the whole answer.
--
-- ───────────────────── rule two: no legal deadline is written into this schema
--
-- There is no DEFAULT on `pdpl_request_settings.response_days` and the column is
-- NULLABLE, deliberately. A PDPL response period is a question for counsel in
-- the tenant's jurisdiction; a default here would be this product asserting a
-- deadline it has no authority to assert, and it would be wrong silently. Unset
-- means unset: `data_subject_requests.due_on` is then NULL, and
-- `data_subject_requests_due_on_requires_period_check` makes that an invariant
-- rather than a habit — a due date may exist only when the row also records the
-- period it was computed from. A reader can therefore always reconstruct how a
-- due date was arrived at, and can never be shown one that was invented.
--
-- ────────────────────────────────────────────── erasure, and the invoice
--
-- `customers.anonymised_at` is the marker that an erasure has been carried out
-- on that customer. It exists so the erasure is idempotent (a second erasure
-- request finds the work already done rather than re-running it), so screens
-- can say "erased" instead of rendering the redaction marker as if it were a
-- name, and so a later import cannot quietly refill a name the subject asked us
-- to remove.
--
-- Erasure anonymises; it does not delete. `invoices.customer_name` is one of the
-- six inputs to the pre-Phase-2 document hash in `src/zatca/chain.ts`
-- (`v1Hash`), and that hash is **re-derived from the row** on every chain
-- verification — so rewriting a buyer name on an issued invoice breaks the hash
-- chain from that invoice onwards, and a Phase-2 buyer name sits inside XML
-- signed under a CSID this product cannot re-sign. The statutory retention of a
-- tax invoice points the same way. The field-by-field plan, including every
-- retained column and its reason, is `docs/pdpl-erasure-plan.md`.
--
-- ──────────────────────────────────────────────────────────── row security
--
-- All three tables carry the discipline since 0001/0010/0014 in the wrapped
-- call form 0078 settled and 0086 applied everywhere: ENABLE + FORCE,
-- `p_tenant` permissive, `r_branch` restrictive, `r_self` narrowed to the
-- subject's own rows, and `r_external` denying supplier logins outright.
-- `tests/rls-initplan.test.ts` fails on a bare `app_*()` call in a policy body.
--
-- The `r_self` predicates differ between the two subject tables, and the
-- difference is the whole access design:
--
--   * `data_subject_requests` — a customer reads and writes **their own**
--     requests, because raising one and watching it is the right the table
--     exists to serve. Staff read the tenant's, because they process them.
--   * `consent_records` — a self-scoped login reads its own subject rows and
--     no others.
--   * `pdpl_request_settings` — one org-level row, readable by a portal login
--     and writable only by staff: the server has to read it to date the
--     subject's own request while running under their scope, and the subject is
--     entitled to know when to expect an answer.
--
-- All three are org-level (`branch_id` NULL): a data-subject request is made to
-- the legal entity, not to a branch, and a customer reaches it whichever branch
-- their session happens to carry.

-- ──────────────────────────────────────────────────────────── consent_records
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
	"subject_kind" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"purpose" varchar(32) NOT NULL,
	"channel" varchar(16) DEFAULT 'platform' NOT NULL,
	-- The wording the decision was taken against, so the record answers
	-- "consent to which text" and not only "consent, on some date".
	"text_version" varchar(16) NOT NULL,
	"granted_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"source" varchar(24) NOT NULL,
	"note" text,
	CONSTRAINT "consent_records_subject_kind_check"
	  CHECK ("subject_kind" IN ('organization','customer','employee')),
	CONSTRAINT "consent_records_channel_check"
	  CHECK ("channel" IN ('platform','email','sms','whatsapp')),
	CONSTRAINT "consent_records_source_check"
	  CHECK ("source" IN ('ai_settings','portal_toggle','attendance_notice','staff_recorded')),
	-- Exactly one of the two timestamps. A row with both would be a decision
	-- that is simultaneously live and withdrawn; a row with neither would be a
	-- record of nothing.
	CONSTRAINT "consent_records_decision_check"
	  CHECK (num_nonnulls("granted_at", "withdrawn_at") = 1),
	-- Rule one, as a constraint. `ai_processing` lives in `ai_org_settings` and
	-- `marketing` lives in `marketing_consent_records`; the register reads them
	-- from there. A write of either purpose here is a duplicate store in the
	-- making and is refused, not merely discouraged.
	CONSTRAINT "consent_records_purpose_reused_elsewhere_check"
	  CHECK ("purpose" IN ('attendance_location')),
	-- A consent recorded by staff from an off-system decision has no other
	-- evidence, so the note that says where it came from is mandatory.
	CONSTRAINT "consent_records_staff_note_check"
	  CHECK ("source" <> 'staff_recorded' OR "note" IS NOT NULL),
	-- Append-only tables are never soft-deleted either: a withdrawal is a new
	-- row, and a deleted grant would be evidence this product destroyed.
	CONSTRAINT "consent_records_never_deleted" CHECK ("deleted_at" IS NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- No foreign key on `subject_id`: the column points at `organizations`,
-- `customers` or `users` depending on `subject_kind`, and PostgreSQL has no
-- polymorphic reference. The writer resolves the subject with an RLS-scoped
-- lookup before inserting, so a foreign tenant's subject and a missing one get
-- the same 404 — the same choice `drivers.vehicle_id` made in 0102.
--
-- The register reads "the newest decision for this subject and purpose", so
-- that read is the index's column order.
CREATE INDEX IF NOT EXISTS "consent_records_latest_idx"
  ON "consent_records" ("org_id","subject_kind","subject_id","purpose","channel","created_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consent_records_org_idx"
  ON "consent_records" ("org_id","purpose","created_at" DESC);
--> statement-breakpoint
CREATE TRIGGER consent_records_bump_version BEFORE UPDATE ON "consent_records"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- Append-only at the database, as `audit_log` (0011), `loyalty_entries` (0044)
-- and `marketing_consent_records` (0091) are. The route cannot route around it
-- and neither can the next route.
CREATE TRIGGER consent_records_no_update BEFORE UPDATE ON "consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER consent_records_no_delete BEFORE DELETE ON "consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();
--> statement-breakpoint
CREATE TRIGGER consent_records_no_truncate BEFORE TRUNCATE ON "consent_records"
  FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_mutation();

-- ─────────────────────────────────────────────────── pdpl_request_settings
-- One org-level row per tenant, holding the only figure this feature needs and
-- refuses to guess. See "rule two" above for why there is no DEFAULT.
CREATE TABLE IF NOT EXISTS "pdpl_request_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	-- Days from receipt to the response being due. NULL = this tenant has not
	-- told us, so no request of theirs carries a due date. The bound is a
	-- sanity range on a count of days and is not a claim about any statute.
	"response_days" integer,
	CONSTRAINT "pdpl_request_settings_response_days_check"
	  CHECK ("response_days" IS NULL OR ("response_days" BETWEEN 1 AND 365)),
	-- Org-level only: the response period belongs to the legal entity that
	-- answers the request, and a branch cannot hold its own deadline.
	CONSTRAINT "pdpl_request_settings_org_level_check" CHECK ("branch_id" IS NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "pdpl_request_settings" ADD CONSTRAINT "pdpl_request_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- At most one live row per tenant, the shape `ai_org_settings_org_idx` uses.
CREATE UNIQUE INDEX IF NOT EXISTS "pdpl_request_settings_org_idx"
  ON "pdpl_request_settings" ("org_id");
--> statement-breakpoint
CREATE TRIGGER pdpl_request_settings_bump_version BEFORE UPDATE ON "pdpl_request_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

-- ─────────────────────────────────────────────────── data_subject_requests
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
	"subject_kind" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"type" varchar(16) NOT NULL,
	"status" varchar(16) DEFAULT 'received' NOT NULL,
	"detail" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	-- The day the response is due, and the period it was computed from. Both or
	-- neither: see the CHECK below.
	"due_on" date,
	"response_days_applied" integer,
	"handled_by" varchar(26),
	"outcome_note" text,
	-- What an erasure actually did, table by table, plus every table left alone
	-- and why. Written by the erasure action, never by a client.
	"erasure_report" jsonb,
	CONSTRAINT "data_subject_requests_subject_kind_check"
	  CHECK ("subject_kind" IN ('organization','customer','employee')),
	CONSTRAINT "data_subject_requests_type_check"
	  CHECK ("type" IN ('access','correction','erasure')),
	-- The vocabulary, pinned where the contract pins it
	-- (`DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`). A status no screen renders is
	-- a row nothing can explain.
	CONSTRAINT "data_subject_requests_status_check"
	  CHECK ("status" IN ('received','verifying','in_progress','completed','refused','withdrawn')),
	-- Rule two, as a constraint: a due date exists only alongside the period it
	-- came from, so a reader can always reconstruct it and can never be shown
	-- one this product invented.
	CONSTRAINT "data_subject_requests_due_on_requires_period_check"
	  CHECK (("due_on" IS NULL) = ("response_days_applied" IS NULL)),
	CONSTRAINT "data_subject_requests_response_days_check"
	  CHECK ("response_days_applied" IS NULL OR ("response_days_applied" BETWEEN 1 AND 365)),
	-- A closed request states its outcome. The three terminal statuses are the
	-- ones the transition table treats as final, and a row that reached one with
	-- nothing said about it is not a record of a decision.
	CONSTRAINT "data_subject_requests_outcome_check"
	  CHECK ("status" NOT IN ('completed','refused','withdrawn') OR "outcome_note" IS NOT NULL),
	-- Only an erasure can carry an erasure report, and only a completed one.
	CONSTRAINT "data_subject_requests_erasure_report_check"
	  CHECK ("erasure_report" IS NULL OR ("type" = 'erasure' AND "status" = 'completed'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "data_subject_requests" ADD CONSTRAINT "data_subject_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The admin screen's queue: this tenant's open requests, oldest due first.
CREATE INDEX IF NOT EXISTS "data_subject_requests_queue_idx"
  ON "data_subject_requests" ("org_id","status","due_on");
--> statement-breakpoint
-- The portal's read: this subject's own requests, newest first.
CREATE INDEX IF NOT EXISTS "data_subject_requests_subject_idx"
  ON "data_subject_requests" ("org_id","subject_kind","subject_id","created_at" DESC);
--> statement-breakpoint
-- One open request of a kind per subject. A person who clicks twice has not
-- made two requests, and two open erasures on one customer would race each
-- other through the anonymiser. A partial index, so a closed request never
-- blocks a later, genuine second ask.
CREATE UNIQUE INDEX IF NOT EXISTS "data_subject_requests_one_open_idx"
  ON "data_subject_requests" ("org_id","subject_kind","subject_id","type")
  WHERE "status" IN ('received','verifying','in_progress') AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER data_subject_requests_bump_version BEFORE UPDATE ON "data_subject_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

-- ─────────────────────────────────────────── customers.anonymised_at
-- The marker that this customer's personal fields have been overwritten under a
-- completed erasure request. See the header: idempotence, honest screens, and a
-- name that cannot be quietly refilled.
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "anonymised_at" timestamp with time zone;

-- ─────────────────────────────────────────────────────────────── row security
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
-- A self-scoped login reads the consent recorded about it and nobody else's:
-- a customer login matches a `customer` subject carrying its own customer id, a
-- staff self-scope matches an `employee` subject carrying its own user id.
-- Staff with a wider scope read the tenant's register, which is what processing
-- a request and evidencing a lawful basis both require.
CREATE POLICY r_self ON "consent_records" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'self'
    OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer()))
    OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'self'
    OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer()))
    OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))
  );
--> statement-breakpoint
-- A supplier login is not a data subject of this register and reads none of it.
CREATE POLICY r_external ON "consent_records" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
ALTER TABLE "pdpl_request_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "pdpl_request_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "pdpl_request_settings" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "pdpl_request_settings" AS RESTRICTIVE FOR ALL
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
-- The response period is the controller's to SET and the subject's to be TOLD.
-- So a portal login may read the tenant's single row and may never write it:
-- the server dates the subject's own request while running under their scope,
-- and the person is told when to expect an answer, which is part of the right
-- rather than a leak. Writing is gated by `compliance:c` in the route, which is
-- the real control — every staff scope would otherwise pass RLS here anyway.
CREATE POLICY r_self ON "pdpl_request_settings" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "pdpl_request_settings" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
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
-- The right this table exists to serve: a subject raises their own request and
-- watches it, and reaches no other subject's. Staff read the tenant's queue,
-- because somebody has to answer them.
CREATE POLICY r_self ON "data_subject_requests" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'self'
    OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer()))
    OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'self'
    OR (subject_kind = 'customer' AND subject_id = (SELECT app_customer()))
    OR (subject_kind = 'employee' AND subject_id = (SELECT app_user()))
  );
--> statement-breakpoint
CREATE POLICY r_external ON "data_subject_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
