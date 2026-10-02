-- Customer-approval links and the evidence a sign leaves behind (Sprint 03).
--
-- The customer reaches the approval page through a one-time link — an opaque
-- bearer whose SHA-256 lives in `approval_links.token_hash`. The plaintext
-- is returned once at issuance, never stored. The link is bound at issue
-- time to `estimate_version` so a re-issued revision cannot be approved on a
-- stale token; it expires (24h default); and it dies the moment a `/sign`
-- call consumes it. Subsequent reads of a used or expired token are 410, not
-- "still good".
--
-- `approval_evidence` is the immutable artefact of that sign — the SVG path
-- or the typed full name, the line selection, the originating IP and
-- user-agent, the OTP challenge that proved the customer owned the phone.
-- It is append-only by the same trigger discipline that protects
-- `audit_log` (0011): a statement-level trigger refuses UPDATE, DELETE and
-- TRUNCATE outright.
--
-- Like every tenant-owned table, both rows are RLS-isolated under
-- `p_tenant` (permissive org match) and `r_branch` (restrictive branch
-- match) and version-bumped by the database trigger from 0001. A new
-- migration rather than an edit to an applied one: 0000-0028 are history.

CREATE TABLE IF NOT EXISTS "approval_links" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"estimate_id" varchar(26) NOT NULL,
	"estimate_version" integer NOT NULL,
	"customer_id" varchar(26),
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"consumed_by_action" varchar(24),
	"last_reminder_at" timestamp with time zone,
	"reminder_count" integer DEFAULT 0 NOT NULL,
	"signature_challenge_id" varchar(26)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "approval_evidence" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"approval_link_id" varchar(26) NOT NULL,
	"estimate_id" varchar(26) NOT NULL,
	"estimate_version" integer NOT NULL,
	"signature_shape" varchar(16) NOT NULL,
	"signature_svg_path" text,
	"full_name" varchar(200),
	"action" varchar(24) NOT NULL,
	"accepted_line_ids" jsonb,
	"reason" text,
	"ip" varchar(64),
	"user_agent" text,
	"challenge_id" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "approval_links" ADD CONSTRAINT "approval_links_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "approval_evidence" ADD CONSTRAINT "approval_evidence_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "approval_links_token_idx" ON "approval_links" ("org_id","token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "approval_links_estimate_idx" ON "approval_links" ("org_id","estimate_id","used_at");
--> statement-breakpoint
-- The reminder worker only scans active rows: those whose expiry is still in
-- the future and which have not been consumed. The partial index keeps the
-- scan tight even after months of expired links accumulate.
CREATE INDEX IF NOT EXISTS "approval_links_active_idx" ON "approval_links" ("expires_at")
  WHERE used_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "approval_evidence_link_idx" ON "approval_evidence" ("org_id","approval_link_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "approval_evidence_estimate_idx" ON "approval_evidence" ("org_id","estimate_id");
--> statement-breakpoint
ALTER TABLE "approval_links" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "approval_links" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "approval_evidence" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "approval_evidence" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "approval_links" AS PERMISSIVE FOR ALL
  USING (
    app_scope() = 'platform'
    OR app_scope() = 'external'
    OR org_id = app_org()
  )
  WITH CHECK (
    app_scope() = 'platform'
    OR org_id = app_org()
  );
--> statement-breakpoint
-- The customer reaches this table through a public, unauthenticated route that
-- only knows the link's SHA-256 hash. The `external` scope above lets that
-- route look up the row whose orgId it does not yet know; the lookup still has
-- to match the hash, which is 256 bits of entropy — there is no enumeration
-- surface here. The `r_branch` restrictive policy below is bypassed under
-- `external` so the cross-tenant lookup can find the link; everything that
-- follows (estimate read, OTP issue, sign) runs back under the link's own
-- org's tenant context.
CREATE POLICY r_branch ON "approval_links" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
CREATE POLICY p_tenant ON "approval_evidence" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "approval_evidence" AS RESTRICTIVE FOR ALL
  USING (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  )
  WITH CHECK (
    app_scope() NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = app_branch()
  );
--> statement-breakpoint
-- `self` (customer): every RLS-enabled table carries an `r_self` policy, and
-- the default for one that names no predicate is `false` — deny. Both tables
-- narrow through `estimates`, whose own `r_self` is
-- `customer_id = app_customer()`; the subquery runs under the caller's RLS, so
-- this resolves to the approval rows of the estimates this customer can
-- already see. `tests/customer-self-scope.test.ts` fails if a new RLS table
-- arrives without one, which is how this policy came to be written.
--
-- `external` (the public approval page) is untouched: the clause is
-- `app_scope() <> 'self'`, which is true for it, and the cross-tenant hash
-- lookup it needs is granted by `p_tenant` above.
CREATE POLICY r_self ON "approval_links" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates))
  WITH CHECK (app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates));
--> statement-breakpoint
CREATE POLICY r_self ON "approval_evidence" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates))
  WITH CHECK (app_scope() <> 'self' OR estimate_id IN (SELECT id FROM estimates));
--> statement-breakpoint
CREATE TRIGGER approval_links_bump_version BEFORE UPDATE ON "approval_links"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER approval_evidence_bump_version BEFORE UPDATE ON "approval_evidence"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- Evidence is the customer's sign. Like the audit log, it must not be edited
-- once captured — a screen that says "this is what the customer agreed to"
-- cannot quietly rewrite the agreement. The same `audit_log_is_immutable`
-- trigger function (0011) applies: statement-level, so an UPDATE/DELETE/
-- TRUNCATE against no rows still raises and the caller cannot tell a refusal
-- from a no-op.
CREATE TRIGGER approval_evidence_no_update BEFORE UPDATE ON "approval_evidence"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_immutable();
--> statement-breakpoint
CREATE TRIGGER approval_evidence_no_delete BEFORE DELETE ON "approval_evidence"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_immutable();
--> statement-breakpoint
CREATE TRIGGER approval_evidence_no_truncate BEFORE TRUNCATE ON "approval_evidence"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_immutable();
--> statement-breakpoint
CREATE INDEX approval_links_live_idx ON "approval_links" (org_id, branch_id) WHERE deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX approval_evidence_live_idx ON "approval_evidence" (org_id, branch_id) WHERE deleted_at IS NULL;
--> statement-breakpoint

-- ── r_external: the public approval page is not a supplier ───────────────────
-- 0059_portal_scopes gave `external` its supplier meaning and put a restrictive
-- `r_external` on every RLS table, false for anything a supplier must not see.
-- The public approval flow also runs as `external` (see `publicPrincipal` and
-- `lookupPrincipal`), so under 0059 it could no longer read the estimate its own
-- link points at. The two server-set principals below are let through, on the
-- tables that flow touches and nowhere else. They are not forgeable from a
-- request: `app.user_id` is set from the principal, a signed-in principal's
-- user id is a ULID, and only `routes/public-approval.ts` and
-- `services/approval-link-service.ts` construct these two. A supplier session
-- keeps exactly 0059's predicate. `r_branch`, `r_self` and `p_tenant` still
-- apply, so the approval principal stays on its link's org and branch.
DROP POLICY IF EXISTS r_external ON "estimates";
--> statement-breakpoint
CREATE POLICY r_external ON "estimates" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "estimate_lines";
--> statement-breakpoint
CREATE POLICY r_external ON "estimate_lines" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "customers";
--> statement-breakpoint
CREATE POLICY r_external ON "customers" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "vehicles";
--> statement-breakpoint
CREATE POLICY r_external ON "vehicles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "users";
--> statement-breakpoint
CREATE POLICY r_external ON "users" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR id = app_user() OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR id = app_user());
--> statement-breakpoint
-- The approval tables themselves: a supplier sees neither; the lookup principal
-- finds a link by its hash, and the approval principal reads and signs it.
CREATE POLICY r_external ON "approval_links" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() IN ('public-approval', 'public-approval-lookup'))
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
--> statement-breakpoint
CREATE POLICY r_external ON "approval_evidence" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external' OR app_user() = 'public-approval')
  WITH CHECK (app_scope() <> 'external' OR app_user() = 'public-approval');
