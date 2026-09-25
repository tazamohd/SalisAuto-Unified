-- Login lockout, moved out of process memory (S4-T6). `LoginThrottle` in
-- `src/auth/service.ts` used to keep failed sign-ins in a per-process Map keyed
-- on `email|ip`: every API instance granted its own LOGIN_MAX_ATTEMPTS, a
-- restart forgave everything, and rotating the source IP reset the count for
-- the same account. This table is the shared state behind the replacement.
--
-- Two independent kinds of row:
--   account  keyed on the normalised email STRING (never users.id), so an
--            unknown address locks exactly like a known one and a 429 does not
--            reveal which addresses exist. Holds regardless of source IP.
--   ip       a separate, larger budget across all emails from one address, so
--            spraying many accounts from one host is throttled too.
-- `subject_hash` is sha256(kind || ':' || value): no raw email or IP at rest.
--
-- Why platform-only RLS rather than no RLS (as `otp_challenges` has): the table
-- has no tenant column because it is pre-tenant by nature. FORCE RLS with a
-- permissive `app_scope() = 'platform'` policy means only `withAuthPlane` (the
-- one place that sets platform scope, confined to src/auth/**) can read, bump
-- or clear a lockout; a bug in a tenant route or the generic router sees an
-- empty table and cannot reset one. `r_self` keeps the deny-by-default
-- invariant tested in customer-self-scope.test.ts. The blanket grant in
-- scripts/migrate.ts applies; DELETE is needed for the success reset.

CREATE TABLE IF NOT EXISTS "login_throttle" (
	"kind" varchar(8) NOT NULL,
	"subject_hash" varchar(64) NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_until" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "login_throttle_kind_subject_hash_pk" PRIMARY KEY ("kind","subject_hash"),
	CONSTRAINT "login_throttle_kind_chk" CHECK ("kind" IN ('account','ip')),
	CONSTRAINT "login_throttle_failures_chk" CHECK ("failures" >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "login_throttle_updated_idx" ON "login_throttle" ("updated_at");
--> statement-breakpoint
ALTER TABLE "login_throttle" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "login_throttle" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS p_platform ON "login_throttle";
--> statement-breakpoint
CREATE POLICY p_platform ON "login_throttle" AS PERMISSIVE FOR ALL
	USING (app_scope() = 'platform')
	WITH CHECK (app_scope() = 'platform');
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "login_throttle";
--> statement-breakpoint
CREATE POLICY r_self ON "login_throttle" AS RESTRICTIVE FOR ALL
	USING (app_scope() <> 'self')
	WITH CHECK (app_scope() <> 'self');
