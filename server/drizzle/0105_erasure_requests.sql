-- OC-03: consent and data-subject erasure.
--
-- The request-based half of the erasure V5-04 does on a clock. Both act
-- through the same `DataClassEraser` port over the same `DATA_CLASSES`
-- taxonomy; what this migration adds is the record of a *person* asking, and
-- the two things a person brings that a schedule does not.
--
-- **1. An identity to establish.** Erasing on an unverified request is how a
-- system is talked into deleting someone else's data, so `erasure_requests`
-- cannot reach `completed` without `identity_verified_at`, and a CHECK says
-- so. The check itself runs through the `IdentityVerifier` port
-- (`server/src/gov/ports/identity-verifier.ts`, register row G-01). Only the
-- `manual` adapter exists — a staff member looks at the document and records
-- what they saw — and asking for the official one answers 503
-- `GovAccessNotConfigured`: no government access is configured, and nothing
-- here invents a verified result.
--
-- **2. A response to give.** The nightly job may silently skip an exempt
-- class; a person is owed an answer naming the obligation. So
-- `erasure_request_items` records one row per class per request, including the
-- classes nothing happened to — otherwise a response listing only erasures
-- leaves the person unable to tell "we hold nothing of this kind" from "we are
-- keeping it and not saying so".
--
-- **The ledger is shared, deliberately.** `retention_erasures` already holds
-- one row per (class, source row) under a unique index, which is what makes
-- the retention job idempotent. Pointing erasure requests at the same table
-- makes the two features idempotent **with respect to each other**: a row the
-- nightly job already anonymised is not erased a second time by a request, and
-- the request's response says `already_erased` rather than claiming credit for
-- it. That needs three columns on a table 0104 created, so they are ALTERed in
-- here rather than by editing 0104 — a shipped migration does not change a
-- database that has already applied it.
--
-- Nothing here decides a legal question. Whether retaining a record under a
-- statutory obligation is a sufficient answer to a data subject, and what must
-- be said when it is, is for counsel: recorded as open in
-- `docs/gov-access/identity-verification.md`.

-- ── the shared ledger gains a second writer ─────────────────────────────────
ALTER TABLE "retention_erasures" ADD COLUMN IF NOT EXISTS "erased_by" varchar(16) DEFAULT 'retention_run' NOT NULL;
--> statement-breakpoint
ALTER TABLE "retention_erasures" ADD COLUMN IF NOT EXISTS "request_id" varchar(26);
--> statement-breakpoint
-- `run_id` was NOT NULL when the retention job was its only writer. A request
-- has no run, so the column becomes nullable and the CHECK below carries the
-- rule instead: exactly the id that matches `erased_by`, and no other.
ALTER TABLE "retention_erasures" ALTER COLUMN "run_id" DROP NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "retention_erasures" ADD CONSTRAINT "retention_erasures_erased_by_check"
    CHECK (erased_by IN ('retention_run','erasure_request'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The discriminator and the id agree, and the other id is absent. Without
-- this a ledger row could name a run it did not come from, and the admin
-- screen's "what this run did" would show another feature's work.
DO $$ BEGIN
  ALTER TABLE "retention_erasures" ADD CONSTRAINT "retention_erasures_source_check"
    CHECK (
      (erased_by = 'retention_run'    AND run_id IS NOT NULL AND request_id IS NULL)
      OR (erased_by = 'erasure_request' AND request_id IS NOT NULL AND run_id IS NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "retention_erasures_request_idx"
  ON "retention_erasures" ("org_id","request_id");
--> statement-breakpoint

-- ── the requests ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "erasure_requests" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"customer_id" varchar(26),
	"requester_name" varchar(200) NOT NULL,
	"requester_contact" varchar(254) NOT NULL,
	"channel" varchar(16) NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(24) DEFAULT 'received' NOT NULL,
	"request_note" text,
	"identity_verified_at" timestamp with time zone,
	"identity_verified_by" varchar(26),
	"identity_verification_source" varchar(16),
	"identity_verification_note" text,
	"completed_at" timestamp with time zone,
	"completed_by" varchar(26),
	"refused_at" timestamp with time zone,
	"refused_by" varchar(26),
	"refusal_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "erasure_request_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"request_id" varchar(26) NOT NULL,
	"data_class" varchar(48) NOT NULL,
	"outcome" varchar(24) NOT NULL,
	"rows_affected" integer DEFAULT 0 NOT NULL,
	"reason" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "erasure_request_items" ADD CONSTRAINT "erasure_request_items_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "erasure_requests_org_idx"
  ON "erasure_requests" ("org_id","status","received_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "erasure_requests_customer_idx"
  ON "erasure_requests" ("org_id","customer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "erasure_request_items_request_idx"
  ON "erasure_request_items" ("org_id","request_id");
--> statement-breakpoint
-- One item per class per request: a replayed write cannot double-report.
CREATE UNIQUE INDEX IF NOT EXISTS "erasure_request_items_request_class_idx"
  ON "erasure_request_items" ("org_id","request_id","data_class");
--> statement-breakpoint
-- The lifecycle vocabulary, pinned where the contract pins it
-- (`ERASURE_REQUEST_STATUS_TRANSITIONS`). A status no screen renders is a row
-- nothing can explain.
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_status_check"
    CHECK (status IN ('received','identity_pending','identity_verified','completed','refused'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_channel_check"
    CHECK (channel IN ('portal','email','phone','in_person','letter'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A verified identity names who verified it, when, by what means, and how.
-- All five move together or none of them does: an unexplained "verified" on a
-- request that then erases somebody's data is the one audit trail that must
-- never be empty.
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_identity_check"
    CHECK (
      (identity_verified_at IS NULL
        AND identity_verified_by IS NULL
        AND identity_verification_source IS NULL
        AND identity_verification_note IS NULL)
      OR (identity_verified_at IS NOT NULL
        AND identity_verified_by IS NOT NULL
        AND identity_verification_source IS NOT NULL
        AND identity_verification_note IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `manual` is the only adapter that exists. `gov_api` is reserved and no code
-- path writes it; it is admitted here so that the day an authority is
-- reachable, the adapter is registered and this constraint does not have to
-- change with it.
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_identity_source_check"
    CHECK (identity_verification_source IS NULL OR identity_verification_source IN ('manual','gov_api'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- **The rule the whole feature rests on.** A request cannot be completed
-- without a verified identity, and cannot be completed without naming a
-- subject to erase. Enforced in the route too; written here because the cost
-- of getting it wrong is erasing the wrong person's data, which nobody can put
-- back.
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_completion_check"
    CHECK (
      status <> 'completed'
      OR (identity_verified_at IS NOT NULL
          AND customer_id IS NOT NULL
          AND completed_at IS NOT NULL
          AND completed_by IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A refusal that gives no reason is not an answer.
DO $$ BEGIN
  ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_refusal_check"
    CHECK (
      status <> 'refused'
      OR (refused_at IS NOT NULL AND refused_by IS NOT NULL AND refusal_reason IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The outcome vocabulary. See the table's comment in `schema.ts` for what each
-- one means and why `already_erased` is not the same answer as `erased`.
DO $$ BEGIN
  ALTER TABLE "erasure_request_items" ADD CONSTRAINT "erasure_request_items_outcome_check"
    CHECK (outcome IN ('erased','nothing_held','already_erased','retained_by_law','not_linkable','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The three outcomes that owe the person or the reviewer an explanation carry
-- one. `retained_by_law` without a reason is the worst of them: it is the
-- answer a data subject is most entitled to have explained.
DO $$ BEGIN
  ALTER TABLE "erasure_request_items" ADD CONSTRAINT "erasure_request_items_reason_check"
    CHECK (outcome NOT IN ('retained_by_law','not_linkable','failed') OR reason IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Only `erased` moves rows.
DO $$ BEGIN
  ALTER TABLE "erasure_request_items" ADD CONSTRAINT "erasure_request_items_rows_check"
    CHECK (outcome = 'erased' OR rows_affected = 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied:
-- each app_*() is wrapped so PostgreSQL evaluates it once per statement
-- instead of once per row (tests/rls-initplan.test.ts checks this).
--
-- `self` and `external` are denied outright on both tables, and that is a
-- deliberate choice worth stating. A data subject has a right to ASK, and the
-- portal is where they would ask — but a request record holds the staff's
-- identity-verification note and the per-class refusals, which are the
-- workshop's own handling of the matter and not the requester's to read
-- mid-flight. The customer-facing view of "what happened to my request" is a
-- separate surface with its own access question, and it does not exist yet;
-- opening these policies is not the way to build it. Today a request arrives
-- through a channel a human records (`channel`), which is why `portal` is a
-- channel value rather than a route.
ALTER TABLE "erasure_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "erasure_requests" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "erasure_requests" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- A request is organization-wide, never per branch: the person asked the
-- workshop, not one of its bays, and the erasure crosses every branch's rows.
-- `branch_id` is always null on these rows; the predicate is written in the
-- shape every other table carries so a branch-scoped administrator reads them
-- rather than an empty list.
CREATE POLICY r_branch ON "erasure_requests" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "erasure_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "erasure_requests" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER erasure_requests_bump_version BEFORE UPDATE ON "erasure_requests"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "erasure_request_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "erasure_request_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "erasure_request_items" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "erasure_request_items" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "erasure_request_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "erasure_request_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER erasure_request_items_bump_version BEFORE UPDATE ON "erasure_request_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
