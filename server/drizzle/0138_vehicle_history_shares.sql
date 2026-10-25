-- Brief 4: shareable vehicle service history.
--
-- `vehicle_history_shares` is one row per link an owner mints for a vehicle —
-- e.g. before selling it. The row is the *authority*, not a log: the link the
-- buyer clicks carries an opaque token whose SHA-256 hash is the only thing
-- stored here. The plaintext crosses the API boundary exactly once, in the
-- create response; a leaked database, a leaked list response and a leaked
-- audit trail all hold hashes, never tokens.
--
-- The owner's two scope switches are columns, so the public read is a pure
-- function of the row: `include_prices` gates that vehicle's invoice totals,
-- `include_garage_identity` gates the garage's own name. Both default false —
-- a share that leaks, leaks the least it could.
--
-- `expires_at` and `revoked_at` are the two kill switches the brief demands;
-- both are checked on every public read, and both read as a 404 outside the
-- window, so a probed dead link is indistinguishable from a made-up one.
--
-- The table is read by an unauthenticated route in two hops: a cross-tenant
-- lookup by hash (`external` scope, which knows no org yet), then everything
-- else under the share's own org. That is the shape `approval_links` (0072)
-- established, and the policies below mirror it — including an `r_self` that
-- narrows a customer-portal login through `vehicles` (a customer may see the
-- shares of their own car, and nothing else) and an `r_external` that admits
-- only the two named server-side principals, which a request cannot forge.

CREATE TABLE IF NOT EXISTS "vehicle_history_shares" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"vehicle_id" varchar(26) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"include_prices" boolean DEFAULT false NOT NULL,
	"include_garage_identity" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"access_count" integer DEFAULT 0 NOT NULL,
	"last_accessed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_history_shares" ADD CONSTRAINT "vehicle_history_shares_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_history_shares" ADD CONSTRAINT "vehicle_history_shares_vehicle_id_vehicles_id_fk"
    FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A revoked share carries the reason it was revoked; a live one carries none.
-- Splitting them would let a screen show "revoked" with nothing to say why.
DO $$ BEGIN
  ALTER TABLE "vehicle_history_shares" ADD CONSTRAINT "vehicle_history_shares_revocation_check"
    CHECK ((revoked_at IS NULL) = (revoked_reason IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_history_shares" ADD CONSTRAINT "vehicle_history_shares_access_count_check"
    CHECK (access_count >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One hash per organization (the same shape `approval_links_token_idx` keeps).
-- Hashes repeat across tenants only by a 2^-256 accident, but the constraint
-- is what makes the mint idempotent under a retry race.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_history_shares_token_idx"
  ON "vehicle_history_shares" ("org_id","token_hash") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
-- The public lookup filters by hash alone — it does not know the org yet — so
-- the (org_id, token_hash) index above cannot serve it. This one can.
CREATE INDEX IF NOT EXISTS "vehicle_history_shares_hash_idx"
  ON "vehicle_history_shares" ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_history_shares_vehicle_idx"
  ON "vehicle_history_shares" ("org_id","vehicle_id","created_at");
--> statement-breakpoint
-- The expiry sweep and the list screen both want the live rows; the dead ones
-- (expired, revoked or soft-deleted) stay out of this index entirely.
CREATE INDEX IF NOT EXISTS "vehicle_history_shares_live_idx"
  ON "vehicle_history_shares" ("org_id","expires_at")
  WHERE "revoked_at" IS NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "vehicle_history_shares" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_history_shares" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- PERMISSIVE, FOR ALL: the tenant's own rows, the platform role, and — reads
-- only in practice — the external principals the public route runs under. The
-- WITH CHECK keeps `external` from writing: a share is minted by an
-- authenticated staff principal under its own org, never by a token holder.
DO $$ BEGIN
  CREATE POLICY p_tenant ON "vehicle_history_shares" AS PERMISSIVE FOR ALL
    USING (
      (SELECT app_scope()) = 'platform'
      OR (SELECT app_scope()) = 'external'
      OR org_id = (SELECT app_org())
    )
    WITH CHECK (
      (SELECT app_scope()) = 'platform'
      OR org_id = (SELECT app_org())
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- RESTRICTIVE branch fence, bypassed under `external` exactly as on
-- `approval_links`: the first hop knows the hash, not the branch, and the
-- second hop re-scopes to the share's own org and branch before it reads
-- anything else.
DO $$ BEGIN
  CREATE POLICY r_branch ON "vehicle_history_shares" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) NOT IN ('branch','own','self','assigned')
      OR branch_id IS NULL
      OR branch_id = (SELECT app_branch())
    )
    WITH CHECK (
      (SELECT app_scope()) NOT IN ('branch','own','self','assigned')
      OR branch_id IS NULL
      OR branch_id = (SELECT app_branch())
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Customer portal: a customer sees the shares of the vehicles they can already
-- see (`vehicles.r_self` narrows to their own), and nothing else. The
-- subquery runs under the caller's RLS, so another customer's shares are not
-- even enumerable. `customer-self-scope.test.ts` fails on any RLS table
-- without this policy, which is how the rule is kept.
DO $$ BEGIN
  CREATE POLICY r_self ON "vehicle_history_shares" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'self'
      OR vehicle_id IN (SELECT id FROM vehicles)
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'self'
      OR vehicle_id IN (SELECT id FROM vehicles)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The public page runs as exactly two server-side principals: the hash lookup
-- and the org-scoped read. A supplier session keeps 0069's deny. The names
-- come from `app.user_id`, set from the principal in code — not from anything
-- a request carries.
DO $$ BEGIN
  CREATE POLICY r_external ON "vehicle_history_shares" AS RESTRICTIVE FOR ALL
    USING (
      (SELECT app_scope()) <> 'external'
      OR app_user() IN ('public-history','public-history-lookup')
    )
    WITH CHECK (
      (SELECT app_scope()) <> 'external'
      OR app_user() IN ('public-history','public-history-lookup')
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The second hop reads the vehicle and its job cards and invoices. 0069 gave
-- every RLS table a deny-by-default `r_external`; 0072 precedent is to re-grant
-- per public flow. `vehicles` already admits `public-approval` (0072); the
-- rewrite below keeps that and adds the history principal. A supplier session
-- is denied by these same policies, unchanged.
DROP POLICY IF EXISTS r_external ON "vehicles";
--> statement-breakpoint
CREATE POLICY r_external ON "vehicles" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'external'
    OR app_user() IN ('public-approval','public-history')
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'external'
    OR app_user() IN ('public-approval','public-history')
  );
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "job_cards";
--> statement-breakpoint
CREATE POLICY r_external ON "job_cards" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'external'
    OR app_user() = 'public-history'
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'external'
    OR app_user() = 'public-history'
  );
--> statement-breakpoint
DROP POLICY IF EXISTS r_external ON "invoices";
--> statement-breakpoint
CREATE POLICY r_external ON "invoices" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) <> 'external'
    OR app_user() = 'public-history'
  )
  WITH CHECK (
    (SELECT app_scope()) <> 'external'
    OR app_user() = 'public-history'
  );
--> statement-breakpoint
CREATE TRIGGER vehicle_history_shares_bump_version BEFORE UPDATE ON "vehicle_history_shares"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
