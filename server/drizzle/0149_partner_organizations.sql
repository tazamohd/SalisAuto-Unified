-- Partner Portals · foundation — the external organisation, and the partner
-- context its users run under.
--
-- A partner is an insurer, a fleet or rental company, or a parts supplier that
-- works with MANY workshop tenants. It gets one `organizations` row of its own
-- (kind `fleet` / `supplier` / `insurer`, which 0054's CHECK already admits):
-- its people, sessions, MFA and audit rows live there like any other tenant's,
-- so sign-in, refresh, audit and every `withTenant` call work unchanged. This
-- table is what is specific to being a partner, one row per partner,
-- `org_id` being that home organization (so the ordinary tenant policy shape
-- applies, and `UNIQUE (org_id)` makes the pair one-to-one).
--
-- The cross-tenant half. A partner user is `users.role = 'partner'`, whose
-- data scope is `partner` (packages/contract/src/rbac.ts). Every existing
-- RESTRICTIVE policy (`r_branch`, `r_own`, `r_self`, `r_external`) is written
-- as a deny-list of named scopes, so `partner` passes them all and the only
-- thing standing between a partner and a workshop's rows is that no PERMISSIVE
-- policy says yes: `p_tenant` matches `org_id = app_org()`, which is the
-- partner's OWN home organization. A table opens to a partner only when a
-- migration adds a PERMISSIVE `p_partner` policy to it - deny by default - and
-- that policy reads the two functions below.
--
--   app_partner_org()      the partner organization this request acts for. It
--                          is the GUC `app.partner_org_id`, which only
--                          `withPartner()` (src/partner/context.ts) sets, and
--                          only after finding an ACTIVE `partner_members` row
--                          for the signed-in user. A GUC rather than a lookup
--                          from inside the policy: a policy on `partner_members`
--                          that read `partner_members` would recurse, and this
--                          way no partner policy reads another table's policy.
--   app_partner_tenants()  the workshop organizations linked to that partner:
--                          ACTIVE `partner_workshop_links` only. Empty - not an
--                          error - when no partner context is set, when the
--                          scope is not `partner`, or when nothing is linked.
--
-- A portal table's policy is then one line (docs/partner-portals/ARCHITECTURE.md):
--   CREATE POLICY p_partner ON "x" AS PERMISSIVE FOR SELECT
--     USING ((SELECT app_scope()) = 'partner'
--            AND org_id IN (SELECT app_partner_tenants()));
--
-- Money: none. Timestamps are timestamptz.

CREATE TABLE IF NOT EXISTS "partner_organizations" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"kind" varchar(16) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"cr_number" varchar(20),
	"vat_number" varchar(20),
	"city" varchar(80),
	"address" varchar(300),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"application_id" varchar(26),
	CONSTRAINT "partner_organizations_kind_check" CHECK ("kind" IN ('fleet', 'supplier', 'insurer')),
	CONSTRAINT "partner_organizations_status_check" CHECK ("status" IN ('active', 'suspended'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_organizations" ADD CONSTRAINT "partner_organizations_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_organizations_org_idx" ON "partner_organizations" USING btree ("org_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_organizations_kind_idx" ON "partner_organizations" USING btree ("kind","status");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_organizations_cr_kind_idx" ON "partner_organizations" USING btree ("cr_number","kind") WHERE "cr_number" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint

-- The partner context, read from the transaction-local GUC `withPartner` sets.
-- NULL (never an empty string) when unset, so `= app_partner_org()` matches
-- nothing and the failure mode is an empty result.
CREATE OR REPLACE FUNCTION app_partner_org() RETURNS text
  LANGUAGE sql STABLE AS
$$ SELECT NULLIF(current_setting('app.partner_org_id', true), '') $$;
--> statement-breakpoint

ALTER TABLE "partner_organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_organizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_organizations" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "partner_organizations" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "partner_organizations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_organizations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_organizations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER partner_organizations_bump_version BEFORE UPDATE ON "partner_organizations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
