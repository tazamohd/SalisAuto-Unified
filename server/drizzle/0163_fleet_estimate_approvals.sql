-- Partner Portals · fleet — an estimate a workshop has sent to a fleet for
-- approval, and the fleet's decision on it.
--
-- WORKSHOP-owned (`org_id` = the workshop). The workshop inserts the row (its
-- route checks the estimate belongs to the fleet's linked customer account); the
-- partner reads it and may decide it, once.
--
-- `total_halalas` is a SNAPSHOT of the estimate's total at the moment it was
-- sent. The fleet approves THAT figure against its member's own limit
-- (`mayApproveHalalas`); a later edit to the estimate does not move it, and
-- `fleet_approvals_guard` refuses to let either side change it.
--
-- This decision does NOT write to `estimates`. The workshop's own approval
-- (segregation of duties, the customer's OTP signature) stays the workshop's:
-- the fleet's yes is a fact the workshop reads and acts on, recorded here with
-- WHO decided (`decided_by_name`, copied because the decider is a user of the
-- other organisation, whom RLS correctly will not let the workshop read).
--
-- Two policies open the estimate itself to the partner, and only for estimates
-- that appear here for this partner: `p_partner_fleet` on `estimates` and on
-- `estimate_lines`. The subquery on `fleet_estimate_approvals` is filtered by
-- that table's own `p_partner`, so the partner can reach exactly its own rows
-- and they cannot widen each other.
--
-- Who may change a row, held by `fleet_approvals_guard`: a partner may move
-- `pending` -> `approved` or `declined` and set the decision fields, nothing
-- else; a decided row is final.

CREATE TABLE IF NOT EXISTS "fleet_estimate_approvals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"fleet_partner_id" varchar(26) NOT NULL,
	"estimate_id" varchar(26) NOT NULL,
	"total_halalas" bigint NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"submitted_by_name" varchar(200),
	"note" text,
	"decided_at" timestamp with time zone,
	"decided_by_member_id" varchar(26),
	"decided_by_name" varchar(200),
	"decision_note" text,
	CONSTRAINT "fleet_estimate_approvals_status_check" CHECK ("status" IN ('pending', 'approved', 'declined')),
	CONSTRAINT "fleet_estimate_approvals_total_check" CHECK ("total_halalas" >= 0),
	CONSTRAINT "fleet_estimate_approvals_decided_check" CHECK (("status" = 'pending') = ("decided_at" IS NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_approvals" ADD CONSTRAINT "fleet_estimate_approvals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_approvals" ADD CONSTRAINT "fleet_estimate_approvals_partner_fk"
    FOREIGN KEY ("fleet_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_estimate_approvals" ADD CONSTRAINT "fleet_estimate_approvals_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_estimate_approvals_estimate_idx" ON "fleet_estimate_approvals" USING btree ("org_id","estimate_id","fleet_partner_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_estimate_approvals_partner_idx" ON "fleet_estimate_approvals" USING btree ("fleet_partner_id","status","created_at");
--> statement-breakpoint
ALTER TABLE "fleet_estimate_approvals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_estimate_approvals" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_estimate_approvals" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "fleet_estimate_approvals" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND fleet_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY p_partner_decide ON "fleet_estimate_approvals" AS PERMISSIVE FOR UPDATE
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND fleet_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND fleet_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint

CREATE OR REPLACE FUNCTION fleet_approvals_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF app_scope() = 'platform' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'an estimate is sent for approval as pending' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.org_id <> OLD.org_id OR NEW.fleet_partner_id <> OLD.fleet_partner_id OR NEW.estimate_id <> OLD.estimate_id
     OR NEW.total_halalas <> OLD.total_halalas OR NEW.submitted_by_name IS DISTINCT FROM OLD.submitted_by_name
     OR NEW.note IS DISTINCT FROM OLD.note THEN
    RAISE EXCEPTION 'what was sent for approval cannot change' USING ERRCODE = '23514';
  END IF;
  IF OLD.status <> 'pending' THEN
    IF NEW.status <> OLD.status OR NEW.decided_at IS DISTINCT FROM OLD.decided_at
       OR NEW.decided_by_name IS DISTINCT FROM OLD.decided_by_name OR NEW.decision_note IS DISTINCT FROM OLD.decision_note THEN
      RAISE EXCEPTION 'a decided estimate is final' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status <> 'pending' AND app_scope() <> 'partner' THEN
    RAISE EXCEPTION 'only the fleet decides its own approval' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER fleet_approvals_guard BEFORE INSERT OR UPDATE ON "fleet_estimate_approvals"
  FOR EACH ROW EXECUTE FUNCTION fleet_approvals_guard();
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_estimate_approvals" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_estimate_approvals" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_estimate_approvals" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_estimate_approvals" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_estimate_approvals_bump_version BEFORE UPDATE ON "fleet_estimate_approvals"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- The estimate itself, only where the workshop sent it to THIS partner.
CREATE POLICY p_partner_fleet ON "estimates" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND id IN (SELECT estimate_id FROM fleet_estimate_approvals WHERE fleet_partner_id = (SELECT app_partner_org()))
  );
--> statement-breakpoint
CREATE POLICY p_partner_fleet ON "estimate_lines" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND estimate_id IN (SELECT estimate_id FROM fleet_estimate_approvals WHERE fleet_partner_id = (SELECT app_partner_org()))
  );
