-- Partner Portals · insurer - the claim review, its audit trail and the
-- line-by-line verdicts (0165-0167: `check-migrations` requires a migration's
-- number to equal its journal position, so the insurer migrations follow the
-- supplier's 0155-0159 and the fleet's 0160-0164).
--
-- WHAT THIS IS. An insurer does not get a copy of a workshop's claim. A
-- workshop that has taken a repair case to its `review` stage sends it to a
-- linked insurer partner, which writes ONE row here: `insurer_claim_reviews`.
-- The row names the workshop's `repair_cases` row (the estimate, its photos,
-- the Najm reference the workshop typed, the deductible) and holds only what
-- the insurer owns - status, assignee, flag, decision. Everything else the
-- insurer reads is the workshop's own row, opened to it by the policies at
-- the bottom of this file, and for exactly as long as this row and the link
-- exist.
--
-- `org_id` is the WORKSHOP (the tenant that owns the work); the partner is a
-- column (`insurer_partner_id`). Two insurers linked to one workshop each get
-- their own review of a case and cannot read each other's: the `p_partner`
-- predicate names the partner, not only the workshop (ARCHITECTURE.md 3.1).
--
-- TWO FENCES ON WHO WRITES WHAT. The routes are one; `insurer_claim_reviews_guard`
-- is the other, so a route bug cannot let a workshop approve its own estimate
-- or an insurer rewrite what it was sent. A workshop may INSERT a review (status
-- `new`, nothing decided) and may only reset one to `new` when it is answering
-- an information request or sending a revised estimate. A partner may never
-- INSERT, may never change what the workshop submitted, and may not touch a
-- decided review.
--
-- PDPL. The partner policy on `repair_cases` requires `consent_share_at IS NOT
-- NULL` - the policyholder's recorded consent to share the file with the
-- insurer. Withdraw it and the insurer's read of the case (lines, photos,
-- invoice) closes on the next statement.
--
-- Money: bigint halalas.

CREATE TABLE IF NOT EXISTS "insurer_claim_reviews" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"repair_case_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"status" varchar(16) DEFAULT 'new' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_by_name" varchar(200),
	"estimate_rev" integer DEFAULT 1 NOT NULL,
	"estimate_halalas" bigint NOT NULL,
	"assigned_member_id" varchar(26),
	"assigned_member_name" varchar(200),
	"info_request" text,
	"info_requested_at" timestamp with time zone,
	"flagged_at" timestamp with time zone,
	"flag_note" text,
	"approved_halalas" bigint,
	"payable_halalas" bigint,
	"decision_note" text,
	"decided_by_member_id" varchar(26),
	"decided_by_name" varchar(200),
	"decided_at" timestamp with time zone,
	CONSTRAINT "insurer_claim_reviews_status_check" CHECK ("status" IN ('new', 'needs_info', 'survey', 'approved', 'rejected')),
	CONSTRAINT "insurer_claim_reviews_money_check" CHECK ("estimate_halalas" >= 0 AND ("approved_halalas" IS NULL OR "approved_halalas" >= 0) AND ("payable_halalas" IS NULL OR "payable_halalas" >= 0)),
	CONSTRAINT "insurer_claim_reviews_decided_check" CHECK (
	  ("status" = 'approved' AND "approved_halalas" IS NOT NULL AND "payable_halalas" IS NOT NULL AND "decided_at" IS NOT NULL AND "decided_by_name" IS NOT NULL)
	  OR ("status" = 'rejected' AND "decided_at" IS NOT NULL AND "decided_by_name" IS NOT NULL AND "approved_halalas" IS NULL)
	  OR ("status" IN ('new', 'needs_info', 'survey') AND "decided_at" IS NULL AND "approved_halalas" IS NULL)
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_claim_reviews" ADD CONSTRAINT "insurer_claim_reviews_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_claim_reviews" ADD CONSTRAINT "insurer_claim_reviews_repair_case_id_fk"
    FOREIGN KEY ("repair_case_id") REFERENCES "public"."repair_cases"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_claim_reviews" ADD CONSTRAINT "insurer_claim_reviews_insurer_partner_id_fk"
    FOREIGN KEY ("insurer_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_claim_reviews_case_partner_idx" ON "insurer_claim_reviews" USING btree ("repair_case_id","insurer_partner_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_claim_reviews_partner_idx" ON "insurer_claim_reviews" USING btree ("insurer_partner_id","status","submitted_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_claim_reviews_org_idx" ON "insurer_claim_reviews" USING btree ("org_id","repair_case_id");
--> statement-breakpoint

-- The repair cases an insurer may read: those it has a live review of, at a
-- workshop with an ACTIVE link to it. SECURITY INVOKER, like
-- `app_partner_tenants()`: it reads `insurer_claim_reviews` under the caller's
-- own policies, so it can never return more than `p_partner` already allows.
CREATE OR REPLACE FUNCTION app_partner_review_cases() RETURNS SETOF text
  LANGUAGE sql STABLE AS
$$ SELECT r.repair_case_id
     FROM insurer_claim_reviews r
    WHERE app_scope() = 'partner'
      AND r.insurer_partner_id = app_partner_org()
      AND r.org_id IN (SELECT app_partner_tenants())
      AND r.deleted_at IS NULL $$;
--> statement-breakpoint

ALTER TABLE "insurer_claim_reviews" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_claim_reviews" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_claim_reviews" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "insurer_claim_reviews" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_claim_reviews" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_claim_reviews_bump_version BEFORE UPDATE ON "insurer_claim_reviews"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE OR REPLACE FUNCTION insurer_claim_reviews_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
DECLARE
  s text := app_scope();
BEGIN
  IF s = 'platform' THEN
    RETURN NEW;
  END IF;

  IF s = 'partner' THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'a review is started by the workshop that sends the case, never by the insurer'
        USING ERRCODE = '23514';
    END IF;
    IF NEW.org_id <> OLD.org_id OR NEW.repair_case_id <> OLD.repair_case_id
       OR NEW.insurer_partner_id <> OLD.insurer_partner_id
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.submitted_by_name IS DISTINCT FROM OLD.submitted_by_name
       OR NEW.estimate_rev <> OLD.estimate_rev
       OR NEW.estimate_halalas <> OLD.estimate_halalas THEN
      RAISE EXCEPTION 'an insurer cannot change what the workshop submitted' USING ERRCODE = '23514';
    END IF;
    IF OLD.status IN ('approved', 'rejected')
       AND (NEW.status <> OLD.status
            OR NEW.approved_halalas IS DISTINCT FROM OLD.approved_halalas
            OR NEW.payable_halalas IS DISTINCT FROM OLD.payable_halalas
            OR NEW.decided_at IS DISTINCT FROM OLD.decided_at
            OR NEW.decided_by_name IS DISTINCT FROM OLD.decided_by_name
            OR NEW.decision_note IS DISTINCT FROM OLD.decision_note) THEN
      RAISE EXCEPTION 'a decided review cannot be changed' USING ERRCODE = '23514';
    END IF;
    -- A cancelled survey puts the review back to `new`; an answer to an
    -- information request does not (that is the workshop's, below).
    IF NEW.status = 'new' AND OLD.status NOT IN ('new', 'survey') THEN
      RAISE EXCEPTION 'only the workshop can send a review back to new' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  -- the workshop's side
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'new' OR NEW.assigned_member_id IS NOT NULL OR NEW.info_request IS NOT NULL
       OR NEW.flagged_at IS NOT NULL OR NEW.approved_halalas IS NOT NULL OR NEW.payable_halalas IS NOT NULL
       OR NEW.decided_at IS NOT NULL OR NEW.decided_by_name IS NOT NULL THEN
      RAISE EXCEPTION 'a workshop can only send a review that nobody has acted on' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.org_id <> OLD.org_id OR NEW.repair_case_id <> OLD.repair_case_id
     OR NEW.insurer_partner_id <> OLD.insurer_partner_id THEN
    RAISE EXCEPTION 'a review''s workshop, case and insurer cannot change' USING ERRCODE = '23514';
  END IF;
  -- Answering a request for information, or sending a revised estimate after an
  -- approval: back to `new`, decision cleared, new figures. Nothing else.
  IF OLD.status IN ('needs_info', 'approved') AND NEW.status = 'new'
     AND NEW.approved_halalas IS NULL AND NEW.payable_halalas IS NULL
     AND NEW.decided_at IS NULL AND NEW.decided_by_name IS NULL AND NEW.info_request IS NULL
     AND NEW.estimate_rev >= OLD.estimate_rev THEN
    RETURN NEW;
  END IF;
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND OLD.status IN ('new', 'needs_info') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a workshop cannot change an insurer''s review' USING ERRCODE = '23514';
END
$$;
--> statement-breakpoint
CREATE TRIGGER insurer_claim_reviews_guard BEFORE INSERT OR UPDATE ON "insurer_claim_reviews"
  FOR EACH ROW EXECUTE FUNCTION insurer_claim_reviews_guard();
--> statement-breakpoint

-- The trail. Append-only for the insurer (read + insert); the workshop reads it
-- under p_tenant, which is how "the insurer approved this" reaches the
-- workshop without touching the audit log (ARCHITECTURE.md 4).
CREATE TABLE IF NOT EXISTS "insurer_review_events" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"review_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"event_type" varchar(32) NOT NULL,
	"actor_name" varchar(200),
	"note" text,
	"amount_halalas" bigint,
	CONSTRAINT "insurer_review_events_type_check" CHECK ("event_type" IN ('submitted','assigned','info_requested','survey_requested','survey_scheduled','survey_submitted','approved','rejected','flagged','payment_correction_requested','batched','paid')),
	CONSTRAINT "insurer_review_events_amount_check" CHECK ("amount_halalas" IS NULL OR "amount_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_review_events" ADD CONSTRAINT "insurer_review_events_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_review_events" ADD CONSTRAINT "insurer_review_events_review_id_fk"
    FOREIGN KEY ("review_id") REFERENCES "public"."insurer_claim_reviews"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_review_events_review_idx" ON "insurer_review_events" USING btree ("review_id","created_at");
--> statement-breakpoint
ALTER TABLE "insurer_review_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_review_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_review_events" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner_read ON "insurer_review_events" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY p_partner_insert ON "insurer_review_events" AS PERMISSIVE FOR INSERT
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_review_events" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_review_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_review_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_review_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_review_events_bump_version BEFORE UPDATE ON "insurer_review_events"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- Verdicts on the workshop's estimate lines. `source` separates the field
-- surveyor's recommendation from the reviewer's decision; the reviewer starts
-- from the survey and may differ.
CREATE TABLE IF NOT EXISTS "insurer_line_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"review_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"case_line_id" varchar(26) NOT NULL,
	"source" varchar(8) NOT NULL,
	"verdict" varchar(12) NOT NULL,
	"approved_halalas" bigint NOT NULL,
	"reason" varchar(300),
	CONSTRAINT "insurer_line_decisions_source_check" CHECK ("source" IN ('review', 'survey')),
	CONSTRAINT "insurer_line_decisions_verdict_check" CHECK ("verdict" IN ('accept', 'alternative', 'reduce', 'reject')),
	CONSTRAINT "insurer_line_decisions_money_check" CHECK ("approved_halalas" >= 0 AND ("verdict" <> 'reject' OR "approved_halalas" = 0))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_line_decisions" ADD CONSTRAINT "insurer_line_decisions_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_line_decisions" ADD CONSTRAINT "insurer_line_decisions_review_id_fk"
    FOREIGN KEY ("review_id") REFERENCES "public"."insurer_claim_reviews"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_line_decisions" ADD CONSTRAINT "insurer_line_decisions_case_line_id_fk"
    FOREIGN KEY ("case_line_id") REFERENCES "public"."repair_case_lines"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_line_decisions_line_idx" ON "insurer_line_decisions" USING btree ("review_id","case_line_id","source") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "insurer_line_decisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_line_decisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_line_decisions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "insurer_line_decisions" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_line_decisions" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_line_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_line_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_line_decisions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_line_decisions_bump_version BEFORE UPDATE ON "insurer_line_decisions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- What an insurer reads of the workshop's own file. SELECT only: the insurer
-- records its decision on its own rows above and never writes the workshop's.
CREATE POLICY p_partner_insurer ON "repair_cases" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND id IN (SELECT app_partner_review_cases())
    AND consent_share_at IS NOT NULL
  );
--> statement-breakpoint
CREATE POLICY p_partner_insurer ON "repair_case_lines" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND case_id IN (SELECT app_partner_review_cases())
    AND case_id IN (SELECT c.id FROM repair_cases c)
  );
--> statement-breakpoint
CREATE POLICY p_partner_insurer ON "repair_case_photos" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND case_id IN (SELECT app_partner_review_cases())
    AND case_id IN (SELECT c.id FROM repair_cases c)
  );
--> statement-breakpoint
-- The workshop's invoice for a case this insurer has APPROVED - and no other
-- invoice. An insurer that only has the case under review has no business with
-- an invoice, and a second insurer sent the same case never sees the first
-- one's. Both tables in the sub-select are read under the caller's own
-- policies, so only this insurer's reviews count.
CREATE POLICY p_partner_insurer ON "invoices" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND id IN (
      SELECT c.insurer_invoice_id
        FROM insurer_claim_reviews r
        JOIN repair_cases c ON c.id = r.repair_case_id
       WHERE r.status = 'approved' AND r.deleted_at IS NULL AND c.insurer_invoice_id IS NOT NULL
    )
  );
