-- Push notifications (MB2). Two tables, both owned by one user rather than by
-- the organization:
--
--   device_tokens            -- the push address of one user's phone
--   notification_preferences -- per user, per category: push on or off
--
-- Same universal columns and version-bump discipline every tenant table gets
-- since 0001/0010, and the same p_tenant permissive policy. What differs is the
-- narrowing: instead of r_branch / r_own keyed on the caller's *scope*, these
-- carry r_user, which applies to **every** scope -- owner and platform
-- included. 0001's r_own only narrows `own`/`self`/`assigned`, so an owner can
-- read every crm_task; that is right for a task and wrong for a push token,
-- which is a way to put text on one named person's lock screen. Nobody needs
-- another user's token, so there is no scope under which the predicate relaxes.
-- The dispatcher reads a recipient's tokens as that recipient
-- (src/notify/notify.ts), never under a wider principal.
--
-- A connection with no app.user_id set sees nothing (app_user() is NULL and
-- NULL matches no row), which is the fail-closed default 0001 establishes.

CREATE TABLE IF NOT EXISTS "device_tokens" (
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
	"platform" varchar(16) NOT NULL,
	"provider" varchar(16) NOT NULL,
	"token" text NOT NULL,
	"locale" varchar(8) DEFAULT 'ar' NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "device_tokens_platform_chk" CHECK ("platform" IN ('ios','android')),
	CONSTRAINT "device_tokens_provider_chk" CHECK (
		("platform" = 'ios' AND "provider" = 'apns') OR ("platform" = 'android' AND "provider" = 'fcm')
	),
	CONSTRAINT "device_tokens_locale_chk" CHECK ("locale" IN ('ar','en'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The register upsert's conflict target, and the dispatcher's lookup
-- (org_id, user_id) is its prefix.
CREATE UNIQUE INDEX IF NOT EXISTS "device_tokens_user_token_idx" ON "device_tokens" ("org_id","user_id","token");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notification_preferences" (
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
	"category" varchar(16) NOT NULL,
	"push" boolean DEFAULT true NOT NULL,
	CONSTRAINT "notification_preferences_category_chk" CHECK (
		"category" IN ('job','appointment','invoice','stock','system')
	)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "notification_preferences_user_category_idx"
  ON "notification_preferences" ("org_id","user_id","category");
--> statement-breakpoint
ALTER TABLE "device_tokens" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "device_tokens" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "device_tokens" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_user ON "device_tokens" AS RESTRICTIVE FOR ALL
  USING (user_id = app_user())
  WITH CHECK (user_id = app_user());
--> statement-breakpoint
-- The explicit self-scope decision every RLS table carries since 0014
-- (customer-self-scope.test.ts checks for it by name). Here it is an *allow*:
-- a customer's portal account registers its own phone like anyone else. It
-- restates r_user for `self` rather than widening anything -- restrictive
-- policies AND together, so r_user still decides.
CREATE POLICY r_self ON "device_tokens" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER device_tokens_bump_version BEFORE UPDATE ON "device_tokens"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "notification_preferences" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "notification_preferences" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "notification_preferences" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_user ON "notification_preferences" AS RESTRICTIVE FOR ALL
  USING (user_id = app_user())
  WITH CHECK (user_id = app_user());
--> statement-breakpoint
-- The explicit self-scope decision every RLS table carries since 0014
-- (customer-self-scope.test.ts checks for it by name). Here it is an *allow*:
-- a customer's portal account registers its own phone like anyone else. It
-- restates r_user for `self` rather than widening anything -- restrictive
-- policies AND together, so r_user still decides.
CREATE POLICY r_self ON "notification_preferences" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self' OR user_id = app_user())
  WITH CHECK (app_scope() <> 'self' OR user_id = app_user());
--> statement-breakpoint
CREATE TRIGGER notification_preferences_bump_version BEFORE UPDATE ON "notification_preferences"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
