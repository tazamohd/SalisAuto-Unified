-- OC-06 — the per-organization IP allowlist for administrator sign-ins.
--
-- `Security-Settings` once carried an "IP Whitelist Enabled" toggle with
-- nothing behind it; it was deleted rather than re-sourced (see the note at the
-- top of `src/routes/security.ts`). This is the feature, with a list the login
-- path reads, a switch that starts off, and a refusal that is audited.
--
-- Two objects:
--
--   * `org_access_policy.admin_ip_allowlist_enabled` — the switch, on the row
--     that already holds one-per-organization access configuration. `false`
--     for every existing row, so applying this migration changes nobody's
--     sign-in: a tenant types its ranges in and turns the list on afterwards.
--   * `admin_ip_allowlist` — one allowed network per row.
--
-- `cidr`, not `varchar`. The column refuses anything that is not a network,
-- stores it masked (`10.0.0.5/8` is kept as `10.0.0.0/8`), and lets the login
-- check be `$ip::inet <<= cidr` — PostgreSQL's own containment operator rather
-- than address arithmetic hand-written in TypeScript. It also gets the two
-- families right: an IPv4 address is not contained in an IPv6 range, which is
-- the correct answer and not one a string comparison would have reached.

ALTER TABLE "org_access_policy" ADD COLUMN "admin_ip_allowlist_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint

CREATE TABLE "admin_ip_allowlist" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26) NOT NULL,
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"cidr" "cidr" NOT NULL,
	"label" varchar(120)
);
--> statement-breakpoint
ALTER TABLE "admin_ip_allowlist" ADD CONSTRAINT "admin_ip_allowlist_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
-- One rule per network per organization. The login check is
-- `org_id = ? AND deleted_at IS NULL AND $ip::inet <<= cidr`, so this index's
-- leading `org_id` is also the index that read uses; no second index is added
-- for it.
CREATE UNIQUE INDEX "admin_ip_allowlist_org_cidr_idx" ON "admin_ip_allowlist" USING btree ("org_id","cidr") WHERE "admin_ip_allowlist"."deleted_at" is null;--> statement-breakpoint

-- Row-level security, in the shape 0085 settled on and 0087 repeated for the
-- access-policy tables — and for the same reason, which is sharper here than
-- anywhere else in this file: **this table is read by the sign-in path
-- itself**, inside the signing-in user's own tenant transaction. A policy that
-- hid rows from that principal would not harden anything. It would blind the
-- check, which would then see an empty list and refuse every administrator
-- the moment the switch was turned on — a policy denial that locks the tenant
-- out of its own organization. The denial has to live on the write side, where
-- it cannot fail that way.
--
-- So: every scope may read, no narrow scope may write. The route's own gate is
-- `admin` in the *static* matrix (`requireStaticPermission`), which is what
-- actually decides who edits the list; these policies are the floor underneath
-- it. `self` (a customer) and `external` (a supplier) are refused writes by
-- policy as well as by that gate.
--
-- `branch_id IS NULL` in r_branch is what makes these organization-owned rows
-- visible to a branch-scoped administrator: nobody signs in "to a branch", so
-- the list is never a branch's.
--
-- Every `app_*()` call is a scalar subquery, per 0078 / DEF-012 — PostgreSQL
-- evaluates it once as an InitPlan instead of once per row, and
-- `tests/rls-initplan.test.ts` fails any policy that calls one bare.

ALTER TABLE "admin_ip_allowlist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "admin_ip_allowlist" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY p_tenant ON "admin_ip_allowlist" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));--> statement-breakpoint
CREATE POLICY r_branch ON "admin_ip_allowlist" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );--> statement-breakpoint
CREATE POLICY r_self ON "admin_ip_allowlist" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');--> statement-breakpoint
CREATE POLICY r_external ON "admin_ip_allowlist" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');
