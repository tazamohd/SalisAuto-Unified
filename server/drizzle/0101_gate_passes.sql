-- A gate pass — the one-time permission for a vehicle to leave the yard (MM-09).
--
-- The delivery sign-off (0019) says a customer took the keys; it says nothing
-- about the moment the car actually crossed the gate. This table is that
-- moment: the advisor issues a pass at the delivery desk, the customer shows
-- the code, and the guard's scan marks the vehicle out of the yard — which
-- spends the pass.
--
-- `status` only ever moves `issued → used`, and only the scan route
-- (`server/src/routes/gate-pass.ts`) can move it: there is no generic `PATCH`
-- on this collection, and the move is a single conditional `UPDATE ... WHERE
-- status = 'issued'`, so two guards scanning the same code at the same moment
-- produce one exit and one conflict rather than two exits.
--
-- `code` is stored in the clear, unlike `approval_links.token_hash` (0072): a
-- pass has to be re-readable at the desk (the customer lost their phone, the
-- printer jammed), and the code is not a secret the customer must not have —
-- it is the thing they show the guard. The single-use guarantee comes from
-- the status transition, not from the code's secrecy.
--
-- RLS follows 0019's discipline exactly — `p_tenant` (permissive tenant
-- narrowing), `r_branch` (restrictive branch narrowing), and real (not
-- flat-deny) `r_own`/`r_self` policies narrowing through `job_card_id IN
-- (SELECT id FROM job_cards)`, so an advisor/technician sees only their own
-- job's pass, a customer only their own vehicle's, both narrowed by
-- `job_cards`' own policies rather than a second copy of that logic here.
-- `r_external` is the deny-by-default policy 0069 put on every RLS table and
-- 0085/0087 restated for the tables created after it: a supplier has no
-- business at the barrier, and a table a later migration adds without
-- deciding what a supplier may see fails `tests/portal-supplier.test.ts`.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012: PostgreSQL
-- evaluates `(SELECT app_scope())` once as an InitPlan instead of once per
-- row, and `tests/rls-initplan.test.ts` fails any policy that calls one bare.

CREATE TABLE IF NOT EXISTS "gate_passes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"code" varchar(64) NOT NULL,
	"status" varchar(16) DEFAULT 'issued' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_by" varchar(26),
	"vehicle_label" varchar(200),
	"customer_name" varchar(200),
	"job_card_code" varchar(64),
	CONSTRAINT "gate_passes_status_check" CHECK (status IN ('issued','used'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "gate_passes" ADD CONSTRAINT "gate_passes_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gate_passes_job_idx" ON "gate_passes" ("org_id","job_card_id");
--> statement-breakpoint
-- The code is unique per tenant: the scan route looks a pass up by code
-- alone, under the caller's RLS, and RLS narrows that to the caller's org.
CREATE UNIQUE INDEX IF NOT EXISTS "gate_passes_code_idx" ON "gate_passes" ("org_id","code");
--> statement-breakpoint
ALTER TABLE "gate_passes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "gate_passes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "gate_passes" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "gate_passes" AS RESTRICTIVE FOR ALL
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
-- `own`/`assigned` (advisor/technician): narrowed to a pass on a job card the
-- caller can already see under `job_cards`' own `r_own` — without this,
-- `r_branch` alone would hand every pass in the branch to any own-scoped
-- principal, not only their own jobs'.
CREATE POLICY r_own ON "gate_passes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
-- `self` (customer): narrowed to the pass on a job card the customer can
-- already see under `job_cards`' own `r_self` — their own vehicle's pass,
-- nothing else in the branch.
CREATE POLICY r_self ON "gate_passes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR job_card_id IN (SELECT id FROM job_cards));
--> statement-breakpoint
CREATE POLICY r_external ON "gate_passes" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER gate_passes_bump_version BEFORE UPDATE ON "gate_passes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
