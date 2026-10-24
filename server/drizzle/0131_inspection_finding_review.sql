-- GL-06: findings review flow — photo finding to customer decision.
--
-- A technician attaches photos to a finding and asks for a check; a
-- supervisor decides whether the customer should hear about it (and says why
-- not, when not); the service advisor rewrites the wording, sets the price and
-- puts it on an estimate line; the customer then approves or declines it
-- through the estimate's existing approval paths, and a decline lands in
-- `declined_jobs` the way every other declined line does.
--
-- Three layers keep a gate from being skipped:
--
--   1. The routes (`server/src/routes/inspection.ts`) move `review_status`
--      only through `assertTransition('inspectionFindingReview', …)`, one step
--      at a time, and the generic PATCH carries no `review_status` at all.
--   2. The CHECKs below refuse any state whose earlier stages were never
--      stamped: a finding cannot be `advisor_released` without a supervisor
--      decision, nor that without a check request — whoever writes the row.
--   3. RLS. `r_self` on `inspection_findings` now also requires an
--      advisor-released state, so a customer reads no finding the advisor has
--      not released, on any route (the generic collection, the health-check
--      report, the vehicle-health summary). `r_self` on `inspection_media`
--      requires that the media's finding be one the customer can see, so a
--      photo of an unreleased finding is unreachable too. The subquery runs
--      under the caller's own RLS context — the same idiom 0018 uses.
--
-- Existing findings take the default `recorded`. They were never released by
-- an advisor, so a customer stops seeing them; that is the rule this task
-- exists to impose, and the rows remain fully visible to staff.
--
-- The status lists repeat `INSPECTION_FINDING_REVIEW_TRANSITIONS` and
-- `CUSTOMER_VISIBLE_REVIEW_STATUSES` in `packages/contract/src/entities/
-- inspection.ts`. Policies use the wrapped `(SELECT app_scope())` form 0078
-- and 0086 require of every policy.

ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "review_status" varchar(24) DEFAULT 'recorded' NOT NULL;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "check_requested_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "check_requested_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "check_request_note" text;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "supervisor_decided_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "supervisor_decided_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "supervisor_note" text;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "advisor_released_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "advisor_released_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "customer_price_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "customer_decided_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "customer_decided_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "inspection_findings" ADD COLUMN IF NOT EXISTS "customer_decision_source" varchar(16);
--> statement-breakpoint

DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_review_status_check"
    CHECK ("review_status" IN ('recorded','check_requested','supervisor_approved','supervisor_declined',
                               'advisor_released','customer_approved','customer_declined'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Every state past `recorded` carries the check request.
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_check_requested_stamped"
    CHECK ("review_status" = 'recorded'
           OR ("check_requested_by" IS NOT NULL AND "check_requested_at" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Every state past the check request carries the supervisor's decision, and a
-- "not worth telling" carries the note that says why.
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_supervisor_stamped"
    CHECK ("review_status" IN ('recorded','check_requested')
           OR ("supervisor_decided_by" IS NOT NULL AND "supervisor_decided_at" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_supervisor_decline_noted"
    CHECK ("review_status" <> 'supervisor_declined'
           OR ("supervisor_note" IS NOT NULL AND length(btrim("supervisor_note")) > 0));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Everything a customer can see was released by an advisor, priced, and put
-- on an estimate line.
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_advisor_stamped"
    CHECK ("review_status" NOT IN ('advisor_released','customer_approved','customer_declined')
           OR ("advisor_released_by" IS NOT NULL AND "advisor_released_at" IS NOT NULL
               AND "customer_price_halalas" IS NOT NULL AND "estimate_line_id" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_customer_stamped"
    CHECK ("review_status" NOT IN ('customer_approved','customer_declined')
           OR ("customer_decided_at" IS NOT NULL AND "customer_decision_source" IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_decision_source_check"
    CHECK ("customer_decision_source" IS NULL OR "customer_decision_source" IN ('approval_link','portal','staff'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inspection_findings" ADD CONSTRAINT "inspection_findings_price_nonnegative"
    CHECK ("customer_price_halalas" IS NULL OR "customer_price_halalas" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "inspection_findings_review_idx" ON "inspection_findings" USING btree ("org_id","review_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "inspection_findings_estimate_line_idx" ON "inspection_findings" USING btree ("org_id","estimate_line_id");
--> statement-breakpoint

-- `self` (customer): their own vehicle's findings, as before, and now only the
-- ones an advisor released.
DROP POLICY IF EXISTS r_self ON "inspection_findings";
--> statement-breakpoint
CREATE POLICY r_self ON "inspection_findings" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'self'
    OR (job_card_id IN (SELECT id FROM job_cards)
        AND review_status IN ('advisor_released','customer_approved','customer_declined'))
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'self'
    OR (job_card_id IN (SELECT id FROM job_cards)
        AND review_status IN ('advisor_released','customer_approved','customer_declined'))
  );
--> statement-breakpoint
-- `self` on media: only evidence for a finding the customer can see under the
-- policy above.
DROP POLICY IF EXISTS r_self ON "inspection_media";
--> statement-breakpoint
CREATE POLICY r_self ON "inspection_media" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'self'
    OR (job_card_id IN (SELECT id FROM job_cards)
        AND finding_id IN (SELECT id FROM inspection_findings))
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'self'
    OR (job_card_id IN (SELECT id FROM job_cards)
        AND finding_id IN (SELECT id FROM inspection_findings))
  );
