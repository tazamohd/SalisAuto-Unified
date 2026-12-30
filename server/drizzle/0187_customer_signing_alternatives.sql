-- Alternatives to a texted code for the customer's signature on an estimate,
-- and staff recording that signature on the customer's behalf
-- (owner request 2026-12-05).
--
-- The SMS one-time code is unchanged and stays available. What this adds:
--
--   1. Three columns on `estimates` for a signature staff record on the
--      customer's behalf: who recorded it, the reason they wrote, and how the
--      customer said yes. A CHECK holds that a `staff_on_behalf` signature
--      always names who and why, and that no other channel carries either —
--      a customer's own signature is never attributed to a staff member.
--   2. A CHECK on `customer_signature_channel` naming the values the contract
--      allows (`customerSignatureChannel`). Every value written before this
--      migration is `sms` (estimate-otp.ts, public-approval.ts).
--   3. `customer_pins` and `customer_pin_devices`: the customer's hashed PIN
--      with its lockout state, and the devices trusted for PIN sign-in.
--      `lock_count` counts fifteen-minute locks since the PIN was last set;
--      the third sets `reset_required`, after which the PIN does nothing until
--      it is set again with a fresh code. `locked_attempts` counts tries made
--      while locked or awaiting reset (each is also audited).
--   4. An FK from the on-behalf signer to `users`, tenant-composite like
--      every other user reference (0142), so the signer is a real account of
--      the same organization.
--   5. `estimates.customer_signed_by_name`: the signer's display name as it
--      was when they signed, so a read shows who without a join and a later
--      rename does not rewrite what the customer was told.
--   6. `customer_pin_devices.label`: browser and platform with versions
--      dropped (`auth/devices.ts` `familyOf`), so the customer can tell their
--      trusted devices apart. Never the raw user-agent.
--
-- RLS on the two new tables: `p_tenant` as everywhere, and every restrictive
-- policy narrows the row to the principal's own account — `user_id =
-- app_user()` — under every scope but `platform`. Staff, including the owner,
-- cannot read a customer's PIN hash or device list. `platform` is the auth
-- plane (`withAuthPlane`, confined to src/auth/** by isolation.test.ts): PIN
-- sign-in has to find the device before any principal exists, the same reason
-- `webauthn_credentials` is readable there.

ALTER TABLE "estimates" ADD COLUMN IF NOT EXISTS "customer_signed_by_user_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "estimates" ADD COLUMN IF NOT EXISTS "customer_signature_note" varchar(500);
--> statement-breakpoint
ALTER TABLE "estimates" ADD COLUMN IF NOT EXISTS "customer_signature_method" varchar(16);
--> statement-breakpoint
ALTER TABLE "estimates" ADD COLUMN IF NOT EXISTS "customer_signed_by_name" varchar(200);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimates" ADD CONSTRAINT "estimates_customer_signed_by_user_fk"
    FOREIGN KEY ("org_id","customer_signed_by_user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_customer_signature_channel_ck" CHECK (
  "customer_signature_channel" IS NULL
  OR "customer_signature_channel" IN ('sms','whatsapp','email','passkey','pin','staff_on_behalf')
);
--> statement-breakpoint
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_customer_signature_on_behalf_ck" CHECK (
  CASE WHEN "customer_signature_channel" = 'staff_on_behalf'
    THEN "customer_signed_by_user_id" IS NOT NULL
         AND "customer_signed_by_name" IS NOT NULL
         AND "customer_signature_note" IS NOT NULL
         AND char_length(btrim("customer_signature_note")) >= 10
    ELSE "customer_signed_by_user_id" IS NULL
         AND "customer_signed_by_name" IS NULL
         AND "customer_signature_note" IS NULL
         AND "customer_signature_method" IS NULL
  END
);
--> statement-breakpoint
ALTER TABLE "estimates" ADD CONSTRAINT "estimates_customer_signature_method_ck" CHECK (
  "customer_signature_method" IS NULL
  OR "customer_signature_method" IN ('in_person','phone','written','other')
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_pins" (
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
	"customer_id" varchar(26) NOT NULL,
	"pin_hash" text NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"lock_count" integer DEFAULT 0 NOT NULL,
	"locked_attempts" integer DEFAULT 0 NOT NULL,
	"reset_required" boolean DEFAULT false NOT NULL,
	CONSTRAINT "customer_pins_failed_attempts_ck" CHECK ("failed_attempts" >= 0),
	CONSTRAINT "customer_pins_lock_count_ck" CHECK ("lock_count" >= 0 AND "locked_attempts" >= 0),
	CONSTRAINT "customer_pins_argon2id_ck" CHECK ("pin_hash" LIKE '$argon2id$%')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_pins" ADD CONSTRAINT "customer_pins_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_pins" ADD CONSTRAINT "customer_pins_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_pins" ADD CONSTRAINT "customer_pins_customer_fk"
    FOREIGN KEY ("org_id","customer_id") REFERENCES "public"."customers"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_pins_user_idx" ON "customer_pins" ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "customer_pin_devices" (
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
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"label" varchar(80) DEFAULT 'Unknown device' NOT NULL,
	CONSTRAINT "customer_pin_devices_token_hash_ck" CHECK ("token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_pin_devices" ADD CONSTRAINT "customer_pin_devices_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_pin_devices" ADD CONSTRAINT "customer_pin_devices_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_pin_devices_token_idx" ON "customer_pin_devices" ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_pin_devices_user_idx" ON "customer_pin_devices" ("org_id","user_id");
--> statement-breakpoint
CREATE TRIGGER customer_pins_bump_version BEFORE UPDATE ON "customer_pins"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER customer_pin_devices_bump_version BEFORE UPDATE ON "customer_pin_devices"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- RLS, written out literally in the scalar-subquery form (0078;
-- tests/rls-initplan.test.ts). Same four restrictive names as every table
-- (`customer-self-scope.test.ts` needs r_self, `portal-supplier.test.ts`
-- r_external), each narrowing to the principal's own account.
ALTER TABLE "customer_pins" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_pins" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_pins" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "customer_pins" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_own ON "customer_pins" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_external ON "customer_pins" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
--> statement-breakpoint
ALTER TABLE "customer_pin_devices" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_pin_devices" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_pin_devices" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "customer_pin_devices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_own ON "customer_pin_devices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
--> statement-breakpoint
CREATE POLICY r_external ON "customer_pin_devices" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR user_id = (SELECT app_user()));
