-- Several Moyasar accounts in one workshop, each branch linked to one.
--
--   card_accounts         one row per Moyasar account: its sealed keys, its
--                         check, its switch, its own notification address (the
--                         row's id is in it) and what that address last heard.
--                         `closed_at` stops new payments; the keys stay, so
--                         money already taken can still be read and refunded.
--   branch_card_accounts  the account a branch is paid into. One row per
--                         branch; a null account means the branch takes no
--                         card payment. `branch_id` is the branch itself.
--
-- `gateway_payments.account_ref` (0212) becomes a foreign key: a payment names
-- the account it was opened with for good. `confirmed_by` is the person whose
-- request confirmed it, apart from the branch the money belongs to.
--
-- DATA. The single account each workshop could store on its `card_gateway`
-- integration row moves here under the same id, SWITCHED OFF and linked to no
-- branch: its owner links it on purpose. An account named only by old payments
-- gets a closed row with no keys. "Last message" starts empty: the address is
-- new, so Moyasar has not used it yet.
--
-- The integration row gives up its copy of the keys, so one place holds them.
-- The release before this one still runs on this schema, but WITHOUT card
-- payment: no checkout, notification or card refund until this release is up,
-- nor after going back to the old one. Its other 0212 columns stay, unread.
-- Row-level security is forced, so the move raises `app.scope` as 0212 does.

CREATE TABLE IF NOT EXISTS "card_accounts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"name" varchar(80) NOT NULL,
	"credentials_sealed" text,
	"credentials_digest" varchar(64),
	"credentials_updated_at" timestamp with time zone,
	"secret_digest" varchar(64),
	"payments_enabled" boolean DEFAULT false NOT NULL,
	"checked_digest" varchar(64),
	"health_ok" boolean,
	"health_mode" varchar(8),
	"health_checked_at" timestamp with time zone,
	"health_detail" text,
	"health_detail_ar" text,
	"webhook_code" varchar(12),
	"webhook_code_at" timestamp with time zone,
	"webhook_received_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"closed_by" varchar(26),
	CONSTRAINT "card_accounts_org_wide_check" CHECK ("branch_id" IS NULL),
	CONSTRAINT "card_accounts_name_check" CHECK (length(btrim("name")) > 0),
	CONSTRAINT "card_accounts_health_mode_check" CHECK ("health_mode" IS NULL OR "health_mode" IN ('sandbox','live')),
	CONSTRAINT "card_accounts_enabled_check" CHECK (
		NOT "payments_enabled"
		OR ("credentials_sealed" IS NOT NULL AND "closed_at" IS NULL AND "deleted_at" IS NULL)
	),
	CONSTRAINT "card_accounts_deleted_keys_check" CHECK ("deleted_at" IS NULL OR "credentials_sealed" IS NULL)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "branch_card_accounts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"card_account_id" varchar(26)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "card_accounts" ADD CONSTRAINT "card_accounts_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "card_accounts" ADD CONSTRAINT "card_accounts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branch_card_accounts" ADD CONSTRAINT "branch_card_accounts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branch_card_accounts" ADD CONSTRAINT "branch_card_accounts_branch_fk"
    FOREIGN KEY ("org_id","branch_id") REFERENCES "public"."branches"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branch_card_accounts" ADD CONSTRAINT "branch_card_accounts_account_fk"
    FOREIGN KEY ("org_id","card_account_id") REFERENCES "public"."card_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "branch_card_accounts_branch_idx" ON "branch_card_accounts" ("org_id","branch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "branch_card_accounts_account_idx" ON "branch_card_accounts" ("org_id","card_account_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "card_accounts_org_name_idx" ON "card_accounts" ("org_id", lower("name")) WHERE "deleted_at" IS NULL;
--> statement-breakpoint
-- One Moyasar account is one row: the same secret key is never stored twice.
CREATE UNIQUE INDEX IF NOT EXISTS "card_accounts_org_secret_idx" ON "card_accounts" ("org_id","secret_digest")
  WHERE "secret_digest" IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER card_accounts_bump_version BEFORE UPDATE ON "card_accounts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TRIGGER branch_card_accounts_bump_version BEFORE UPDATE ON "branch_card_accounts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "card_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "card_accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "card_accounts" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_own ON "card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
ALTER TABLE "branch_card_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "branch_card_accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "branch_card_accounts" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "branch_card_accounts" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "branch_card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "branch_card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_own ON "branch_card_accounts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
-- From here on card payments wait for this migration, so it comes last.
ALTER TABLE "gateway_payments" ADD COLUMN IF NOT EXISTS "confirmed_by" varchar(26);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gateway_payments_account_idx" ON "gateway_payments" ("org_id","account_ref")
  WHERE "account_ref" IS NOT NULL;
--> statement-breakpoint
DO $$
BEGIN
  PERFORM set_config('app.scope', 'platform', true);
  -- Keys saved between the copy and the clearing would be lost.
  LOCK TABLE integrations IN SHARE ROW EXCLUSIVE MODE;

  INSERT INTO card_accounts (id, org_id, name, credentials_sealed, credentials_digest, credentials_updated_at,
                             checked_digest, health_ok, health_mode, health_checked_at, health_detail, health_detail_ar,
                             created_by, updated_by)
  SELECT card_account_ref, org_id, 'Moyasar', credentials_sealed, credentials_digest, credentials_updated_at,
         card_checked_digest, health_ok, health_mode, health_checked_at, health_detail, health_detail_ar,
         created_by, updated_by
    FROM integrations
   WHERE provider_key = 'card_gateway'
     AND deleted_at IS NULL
     AND card_account_ref IS NOT NULL
     AND credentials_sealed IS NOT NULL
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO card_accounts (id, org_id, name, closed_at)
  SELECT gp.account_ref, gp.org_id, 'Earlier Moyasar account ' || right(gp.account_ref, 6), now()
    FROM gateway_payments gp
   WHERE gp.account_ref IS NOT NULL
   GROUP BY gp.account_ref, gp.org_id
  ON CONFLICT (id) DO NOTHING;

  UPDATE integrations
     SET status = 'not_connected',
         credentials_sealed = NULL,
         credentials_digest = NULL,
         credentials_updated_at = NULL,
         credential_keys = NULL,
         health_ok = NULL,
         health_mode = NULL,
         health_checked_at = NULL,
         health_detail = NULL,
         health_detail_ar = NULL,
         card_payments_enabled = false,
         card_checked_digest = NULL,
         webhook_code = NULL,
         webhook_code_at = NULL
   WHERE provider_key = 'card_gateway';

  BEGIN
    ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_account_fk"
      FOREIGN KEY ("org_id","account_ref") REFERENCES "public"."card_accounts"("org_id","id") ON DELETE restrict ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN null;
  END;

  PERFORM set_config('app.scope', '', true);
END $$;
