-- Organization configuration (BLK-013 wave 2). The business values a screen
-- needs and no ledger can answer — how many days ahead a reorder must be
-- raised, which month a fiscal year opens, how often a torque wrench is
-- calibrated — are decisions the organization makes, not numbers this
-- codebase may invent. Each one is a key here, declared with its type and the
-- open decision (`[D]`, project-control/DECISIONS.md) in
-- `packages/contract/src/entities/org-decisions.ts`.
--
-- A key with no row is **unconfigured**, and every screen that depends on it
-- says so instead of falling back to a default: a default is a decision taken
-- silently on the organization's behalf.
--
-- `value` is jsonb because the catalog's keys have different types (a month
-- number, a list of day counts, a currency amount in halalas). It is validated
-- against the key's own schema on every write (`server/src/routes/org-decisions.ts`);
-- the database guarantees only one row per key per organization.
CREATE TABLE IF NOT EXISTS "org_decisions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"key" varchar(64) NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "org_decisions" ADD CONSTRAINT "org_decisions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_decisions_org_key_idx" ON "org_decisions" ("org_id","key");
--> statement-breakpoint
-- RLS written out literally (see 0025): tenant isolation permissive, and the
-- external scopes — a customer on the portal, a supplier — denied outright:
-- how this workshop configures itself is none of theirs. Organization-wide,
-- so there is no branch narrowing: `branch_id` is always null.
--> statement-breakpoint
ALTER TABLE "org_decisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "org_decisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "org_decisions" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
-- Named `r_self` because that is the policy customer-self-scope.test.ts
-- requires on every RLS table; it denies the supplier's `external` scope too.
CREATE POLICY r_self ON "org_decisions" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER org_decisions_bump_version BEFORE UPDATE ON "org_decisions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
