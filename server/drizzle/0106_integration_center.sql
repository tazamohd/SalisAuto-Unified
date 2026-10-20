-- V5-03 (P0-14): the Integration Center — one status model for every
-- integration.
--
-- This **extends `integrations`** (the table 0000_init created and the
-- `integrations` collection still serves) rather than standing a second
-- registry up beside it. 0065_integrations_h5 built the H.5 provider tables
-- — `gateway_payments`, `message_deliveries`, `webhook_events` — and those
-- are the records of what an integration *did*; this is the record of whether
-- it is connected at all, and it belongs on the row that already names the
-- provider.
--
-- **The status vocabulary changes, and the old values do not survive.** The
-- column held free text, seeded `connected` for ZATCA, Absher, Najm,
-- Tawuniya, Mada and SADAD in a build that had never authenticated against
-- any of them: there was no credential column for it to have authenticated
-- with. Four values replace it (`not_connected`, `needs_credentials`,
-- `sandbox`, `live`) and every existing row is rewritten to
-- `not_connected`, because that is what every existing row has always
-- actually been. A migration that mapped `connected` to `live` would be
-- writing the claim this task exists to remove.
--
-- `provider_key` is the catalog key (`packages/contract/src/entities/
-- integration-center.ts`). It is nullable: a row carrying a key the catalog
-- does not list is a row the Center does not show, and it stays in the
-- `integrations` collection untouched rather than being deleted or renamed by
-- a migration that cannot know what a deployment put there.
--
-- `credentials_sealed` holds AES-256-GCM ciphertext from
-- `src/security/secretbox.ts` under `AUTH_ENCRYPTION_KEY`, never a plaintext
-- secret, and it is **write-mostly**: the route seals into it and reads it
-- back only to list which declared fields are on record. No read path, no
-- presenter and no audit `after` blob returns it, and `credentials_digest` is
-- what a screen compares to notice that a credential changed. A deployment
-- with no encryption key cannot save a credential at all — the route refuses
-- rather than writing one in clear.
--
-- `integration_events` is the audit trail: append-only, one row per act, with
-- the status before and after. It is the evidence behind a status, so a
-- status that reads `live` can be traced to the health check that said so.
-- It carries no credential value and no provider response body — only an
-- outcome and a localized reason.

ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "provider_key" varchar(64);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "credentials_sealed" text;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "credentials_digest" varchar(64);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "credentials_updated_at" timestamp with time zone;
--> statement-breakpoint
-- The fields the sealed set holds, by NAME. Names are not secrets and the
-- Center needs them to say what is still missing without opening the
-- ciphertext on every list read.
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "credential_keys" jsonb;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "health_ok" boolean;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "health_mode" varchar(16);
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "health_checked_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "health_detail" text;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "health_detail_ar" text;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "sync_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "last_sync_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "integrations" ADD COLUMN IF NOT EXISTS "last_sync_outcome" varchar(16);
--> statement-breakpoint
-- One row per provider per tenant. A second row for the same key would give
-- one integration two statuses, which is the thing this task removes.
CREATE UNIQUE INDEX IF NOT EXISTS "integrations_org_provider_idx"
  ON "integrations" ("org_id","provider_key")
  WHERE "provider_key" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
-- The rewrite described in the header: every legacy value becomes
-- `not_connected`. Run before the CHECK, so the CHECK has nothing to reject.
UPDATE "integrations"
   SET "status" = 'not_connected'
 WHERE "status" NOT IN ('not_connected','needs_credentials','sandbox','live');
--> statement-breakpoint
-- The vocabulary, pinned where the contract pins it
-- (`integrationStatus`). A status no screen renders is a row nothing can
-- explain.
DO $$ BEGIN
  ALTER TABLE "integrations" ADD CONSTRAINT "integrations_status_check"
    CHECK (status IN ('not_connected','needs_credentials','sandbox','live'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integrations" ADD CONSTRAINT "integrations_health_mode_check"
    CHECK (health_mode IS NULL OR health_mode IN ('sandbox','live'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integrations" ADD CONSTRAINT "integrations_sync_outcome_check"
    CHECK (last_sync_outcome IS NULL OR last_sync_outcome IN ('ok','refused','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `live` and `sandbox` are the two states that claim a provider answered, so
-- the database holds the same rule `integrationStatusFor` holds: neither is
-- reachable without a credential set on record AND a health check that
-- passed, and `live` additionally needs that check to have been a live one.
-- The route computes the status; this is what stops a later writer — a seed,
-- a fixture, a repair script — from setting the column by hand.
DO $$ BEGIN
  ALTER TABLE "integrations" ADD CONSTRAINT "integrations_live_needs_health_check"
    CHECK (
      status NOT IN ('sandbox','live')
      OR (
        credentials_digest IS NOT NULL
        AND health_ok IS TRUE
        AND health_checked_at IS NOT NULL
        AND health_mode = (CASE WHEN status = 'live' THEN 'live' ELSE 'sandbox' END)
      )
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "integration_events" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"provider_key" varchar(64) NOT NULL,
	"kind" varchar(24) NOT NULL,
	"outcome" varchar(16) NOT NULL,
	"status_before" varchar(24),
	"status_after" varchar(24) NOT NULL,
	"detail" text NOT NULL,
	"detail_ar" text NOT NULL,
	"actor_id" varchar(26),
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "integration_events_org_idx" ON "integration_events" ("org_id","branch_id");
--> statement-breakpoint
-- The read the trail is for: one provider's history, which the route
-- orders newest first.
CREATE INDEX IF NOT EXISTS "integration_events_provider_idx"
  ON "integration_events" ("org_id","provider_key","occurred_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_kind_check"
    CHECK (kind IN ('credentials_saved','credentials_cleared','health_check','sync_enabled','sync_disabled','sync_run'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_outcome_check"
    CHECK (outcome IN ('ok','refused','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_status_after_check"
    CHECK (status_after IN ('not_connected','needs_credentials','sandbox','live'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_status_before_check"
    CHECK (status_before IS NULL OR status_before IN ('not_connected','needs_credentials','sandbox','live'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied to
-- every policy: each app_*() is wrapped so PostgreSQL evaluates it once per
-- statement instead of once per row, which tests/rls-initplan.test.ts checks.
--
-- `self` and `external` are denied outright. No customer or supplier portal
-- role holds a grant on `settings`, so neither reads an integration's trail
-- at the route; this says the same thing at the database, so a future route
-- that forgot the check still reads nothing.
ALTER TABLE "integration_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integration_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "integration_events" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "integration_events" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "integration_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "integration_events" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER integration_events_bump_version BEFORE UPDATE ON "integration_events"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
