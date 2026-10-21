-- OC-05: forced password change after an administrative reset (T13), and the
-- record of which devices an account has signed in from (T22).
--
-- Two columns' worth of policy, stated here because the tables below are the
-- place a reviewer will look for it:
--
-- **`users.must_change_password`.** An administrator who resets a password
-- knows the password they set. Until the account holder replaces it, the
-- credential is shared, and a shared credential is not an identity. The flag
-- says so. Login still succeeds with the temporary password — refusing it
-- would leave the holder with no way to clear the flag — and the API refuses
-- every route but the change-password endpoint and `GET /auth/me` while it is
-- true (`src/app.ts`). `false` by default, so every existing row is unaffected
-- and nobody is locked out by this migration being applied.
--
-- **`user_login_devices`.** One row per (user, device), where a device is the
-- SHA-256 of a long-lived id this server set in a cookie plus the user-agent
-- family. The agent string itself is not stored and the cookie id is not
-- stored — only the digest and the family label (`Chrome on Android`), which
-- is what the alert email and any future device list need to name. A sign-in
-- whose fingerprint is absent is a new device: the holder is emailed and an
-- audit row is written. It never refuses a sign-in.
--
-- The cookie is a correlator, not a credential. Holding it proves nothing and
-- authorizes nothing; clearing it makes the next sign-in look new, which is
-- the direction this feature must fail in — an alert too many, never one too
-- few.
--
-- Row-level security follows `device_tokens` (0071) rather than 0001's
-- r_own/r_branch pair: `r_user` applies to **every** scope, owner and platform
-- included, because nobody needs another person's sign-in history. An owner
-- investigating an account reads the audit log, which is the record built for
-- being read by someone else. 0086's wrapped `(SELECT app_*())` call form is
-- used throughout so each function is evaluated once per statement rather than
-- once per row (tests/rls-initplan.test.ts checks for it by name).

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "must_change_password" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_login_devices" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"label" varchar(120) NOT NULL,
	"last_ip" varchar(64),
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"login_count" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- CASCADE, and this is the one place this table departs from the RESTRICT rule
-- 0077 settled for release gate RB-11 — so the reason is written here rather
-- than left to be rediscovered.
--
-- RB-11's hazard is a hard delete *silently taking content with it*: a push
-- registration somebody made, a business record somebody needs. A row here is
-- neither. It is a digest and a browser-family label whose entire meaning is
-- "this user has signed in from this device"; with the user row gone it says
-- nothing about anybody, and nothing can be recovered from it. The event itself
-- is already recorded in `audit_log`, which carries no foreign key and is
-- append-only, so the history survives the cascade.
--
-- RESTRICT here would also be actively wrong: it makes every hard delete of a
-- `users` row fail as soon as that user has ever signed in, which turns a new
-- alerting feature into a blocker on an unrelated administrative operation
-- (`tests/customer-registration.test.ts` deletes a user in its fixture and is
-- what caught it). `POST /auth/delete-account` deletes these rows explicitly
-- anyway, so the ordinary path never relies on the cascade.
DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The one question this table is asked, on every single sign-in: have I seen
-- this fingerprint for this user before? Unique, because the answer must be a
-- row or nothing — two rows for one device would alert twice and count twice.
CREATE UNIQUE INDEX IF NOT EXISTS "user_login_devices_user_fingerprint_idx"
  ON "user_login_devices" ("org_id","user_id","fingerprint");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_login_devices_user_idx" ON "user_login_devices" ("org_id","user_id");
--> statement-breakpoint
-- A row must name a device: an empty fingerprint would match every later
-- sign-in that also failed to produce one, and silence the alert for all of
-- them. `auth/devices.ts` never writes one, and the database does not accept
-- one either.
DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_fingerprint_check"
    CHECK (length(fingerprint) = 64);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_login_devices" ADD CONSTRAINT "user_login_devices_login_count_check"
    CHECK (login_count >= 1);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "user_login_devices" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "user_login_devices" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "user_login_devices" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- Every scope, platform included: a sign-in history is nobody's but its own
-- account's. A connection with no app.user_id set sees nothing, because
-- app_user() is NULL and NULL matches no row — the fail-closed default 0001
-- establishes.
CREATE POLICY r_user ON "user_login_devices" AS RESTRICTIVE FOR ALL
  USING (user_id = (SELECT app_user()))
  WITH CHECK (user_id = (SELECT app_user()));
--> statement-breakpoint
-- The explicit self-scope decision every RLS table carries since 0014
-- (customer-self-scope.test.ts checks for it by name). Here it is an allow
-- that restates r_user rather than widening anything: a customer portal
-- account signs in from devices like anyone else and is alerted like anyone
-- else.
CREATE POLICY r_self ON "user_login_devices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) <> 'self' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_external ON "user_login_devices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) <> 'external' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE TRIGGER user_login_devices_bump_version BEFORE UPDATE ON "user_login_devices"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
