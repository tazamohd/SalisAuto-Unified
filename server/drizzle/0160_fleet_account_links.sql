-- Partner Portals · fleet — the workshop's statement that a customer account IS
-- a fleet partner.
--
-- A fleet partner reaches a workshop's invoices, vehicles and job cards only
-- through this row. The workshop creates it (it is the workshop's customer, and
-- the workshop decides who gets to read that customer's paperwork); the
-- partner can read its own row and nothing else about it. It names three
-- things the workshop already has: the `fleets` row (the contract terms), the
-- `customers` row the invoices are raised against, and the partner. Nothing is
-- copied: the fleet's billing screen reads the workshop's own `invoices`
-- through the policies in 0164, which look the customer up here.
--
-- One account per (workshop, partner): `fleet_account_links_pair_idx`. The
-- composite foreign keys (`org_id`, `fleet_id`) and (`org_id`, `customer_id`)
-- keep the pair inside ONE workshop, so a link cannot name another workshop's
-- customer (ADR-009; `fleets_org_id_key` and `customers_org_id_key` exist for
-- exactly this).
--
-- RLS: `p_tenant` for the workshop; `p_partner` is SELECT only, on the
-- partner's own rows at its ACTIVE workshops. A partner cannot create or edit
-- one, which is the point: otherwise it could name any customer of any linked
-- workshop as itself.

CREATE TABLE IF NOT EXISTS "fleet_account_links" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"partner_org_id" varchar(26) NOT NULL,
	"fleet_id" varchar(26) NOT NULL,
	"customer_id" varchar(26) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_account_links" ADD CONSTRAINT "fleet_account_links_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_account_links" ADD CONSTRAINT "fleet_account_links_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_account_links" ADD CONSTRAINT "fleet_account_links_fleet_fk"
    FOREIGN KEY ("org_id","fleet_id") REFERENCES "public"."fleets"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleet_account_links" ADD CONSTRAINT "fleet_account_links_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "fleet_account_links_pair_idx" ON "fleet_account_links" USING btree ("org_id","partner_org_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_account_links_partner_idx" ON "fleet_account_links" USING btree ("partner_org_id");
--> statement-breakpoint
ALTER TABLE "fleet_account_links" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fleet_account_links" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "fleet_account_links" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "fleet_account_links" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND partner_org_id = (SELECT app_partner_org())
    AND deleted_at IS NULL
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "fleet_account_links" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "fleet_account_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "fleet_account_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "fleet_account_links" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER fleet_account_links_bump_version BEFORE UPDATE ON "fleet_account_links"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
