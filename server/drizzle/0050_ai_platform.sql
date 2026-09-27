-- The AI platform (BLK-013 wave 2, pack AI).
--
-- There is no AI provider integrated anywhere in this system. What the AI
-- screens can honestly own is recorded here; everything that would need a
-- model goes through the provider seam (server/src/integrations/ai.ts), which
-- refuses with a 503 until an adapter exists.
--
-- ─── Tables ────────────────────────────────────────────────────────────────
--
--   ai_prompts         the prompt library. One row per *version*; a family of
--                      versions shares `code`, numbered by `version_no`.
--                      draft → published → archived, and at most one
--                      published version per family (partial unique index).
--   automation_rules   trigger + conditions + actions, validated against the
--                      catalog in packages/contract/src/entities/ai.ts.
--                      Org-wide (branch_id NULL): a rule is the organization's.
--   automation_runs    the execution log: one row per rule that matched an
--                      event, with each action's outcome. Written by the
--                      engine inside the triggering transaction.
--   ai_model_settings  the organization's provider/model configuration, one
--                      row per organization. The API key is stored only as
--                      AES-256-GCM ciphertext and never returned.
--   ai_messages        the transcript of a conversation that went through the
--                      seam. Nothing is recorded when the seam refuses.
--
-- `conversations` gains `channel` (which screen it belongs to) and `user_id`
-- (who started it). Existing rows are the assistant's and keep a NULL user:
-- nobody recorded who started them, and none is back-filled.
--
-- Server-derived, never accepted as input: `published_at`/`published_by`,
-- `archived_at`, `enabled_at`, every `automation_runs` column, a prompt's
-- `code` and `version_no`, a rule's `code`, `api_key_updated_at`.
CREATE TABLE IF NOT EXISTS "ai_prompts" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"version_no" integer NOT NULL,
	"title" varchar(160) NOT NULL,
	"category" varchar(16) DEFAULT 'other' NOT NULL,
	"body" text NOT NULL,
	"description" text,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"based_on_id" varchar(26),
	"published_at" timestamp with time zone,
	"published_by" varchar(26),
	"archived_at" timestamp with time zone,
	CONSTRAINT "ai_prompts_version_no_positive" CHECK ("version_no" >= 1),
	CONSTRAINT "ai_prompts_status_known" CHECK ("status" IN ('draft','published','archived')),
	CONSTRAINT "ai_prompts_category_known" CHECK ("category" IN ('operations','workshop','customers','finance','inventory','other'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "automation_rules" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" text,
	"trigger" varchar(40) NOT NULL,
	"conditions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"actions" jsonb NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"enabled_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	CONSTRAINT "automation_rules_status_known" CHECK ("status" IN ('draft','enabled','disabled','archived')),
	CONSTRAINT "automation_rules_conditions_array" CHECK (jsonb_typeof("conditions") = 'array'),
	CONSTRAINT "automation_rules_actions_array" CHECK (jsonb_typeof("actions") = 'array' AND jsonb_array_length("actions") >= 1)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "automation_runs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"rule_id" varchar(26) NOT NULL,
	"rule_code" varchar(16) NOT NULL,
	"rule_name" varchar(160) NOT NULL,
	"trigger" varchar(40) NOT NULL,
	"event_ref" varchar(64),
	"event_fields" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" varchar(16) NOT NULL,
	"results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "automation_runs_status_known" CHECK ("status" IN ('succeeded','failed'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_model_settings" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"provider_name" varchar(80),
	"model_name" varchar(120),
	"endpoint_url" varchar(300),
	"temperature_hundredths" integer,
	"max_output_tokens" integer,
	"system_prompt" text,
	"api_key_ciphertext" text,
	"api_key_updated_at" timestamp with time zone,
	CONSTRAINT "ai_model_settings_temperature_range" CHECK ("temperature_hundredths" IS NULL OR "temperature_hundredths" BETWEEN 0 AND 200),
	CONSTRAINT "ai_model_settings_max_tokens_positive" CHECK ("max_output_tokens" IS NULL OR "max_output_tokens" > 0),
	CONSTRAINT "ai_model_settings_endpoint_https" CHECK ("endpoint_url" IS NULL OR "endpoint_url" LIKE 'https://%')
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_messages" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"conversation_id" varchar(26) NOT NULL,
	"role" varchar(16) NOT NULL,
	"content" text NOT NULL,
	"mock" boolean DEFAULT false NOT NULL,
	"provider" varchar(40),
	"model" varchar(120),
	"prompt_id" varchar(26),
	CONSTRAINT "ai_messages_role_known" CHECK ("role" IN ('user','assistant'))
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "channel" varchar(24) DEFAULT 'assistant' NOT NULL;
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN IF NOT EXISTS "user_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "conversations" ADD CONSTRAINT "conversations_channel_known" CHECK ("channel" IN ('assistant','chatbot_assistant','chatbot_preview'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_prompts" ADD CONSTRAINT "ai_prompts_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "automation_rules" ADD CONSTRAINT "automation_rules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "automation_runs" ADD CONSTRAINT "automation_runs_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_model_settings" ADD CONSTRAINT "ai_model_settings_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Same-tenant references by construction: the child names its parent by
-- `(org_id, id)`, so a run cannot point at another organization's rule and a
-- message cannot land in another organization's conversation, whatever a
-- writer does. The UNIQUE constraints add no uniqueness (`id` is the key);
-- they exist to be foreign-key targets (the technique 0026 and 0033 use).
DO $$ BEGIN
  ALTER TABLE "automation_rules" ADD CONSTRAINT "automation_rules_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "conversations" ADD CONSTRAINT "conversations_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_prompts" ADD CONSTRAINT "ai_prompts_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "automation_runs" ADD CONSTRAINT "automation_runs_rule_fk"
    FOREIGN KEY ("org_id","rule_id") REFERENCES "public"."automation_rules"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversation_fk"
    FOREIGN KEY ("org_id","conversation_id") REFERENCES "public"."conversations"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "ai_prompts" ADD CONSTRAINT "ai_prompts_based_on_fk"
    FOREIGN KEY ("org_id","based_on_id") REFERENCES "public"."ai_prompts"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A family's version numbers are unique, and at most one version of a family
-- is published at a time — held by the database, not only by the writer, so
-- two concurrent publishes cannot both land.
CREATE UNIQUE INDEX IF NOT EXISTS "ai_prompts_org_code_version_idx" ON "ai_prompts" ("org_id","code","version_no");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_prompts_one_published_idx" ON "ai_prompts" ("org_id","code") WHERE "status" = 'published' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "automation_rules_org_code_idx" ON "automation_rules" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_rules_trigger_idx" ON "automation_rules" ("org_id","trigger","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_runs_org_ran_idx" ON "automation_runs" ("org_id","ran_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_runs_rule_idx" ON "automation_runs" ("org_id","rule_id","ran_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_model_settings_org_idx" ON "ai_model_settings" ("org_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_messages_conversation_idx" ON "ai_messages" ("org_id","conversation_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "conversations_channel_idx" ON "conversations" ("org_id","channel");
--> statement-breakpoint
-- RLS, written out literally per table (see 0025/0031): tenant isolation
-- permissive; branch narrowing restrictive; `r_self` denies the customer
-- portal and `r_external` the supplier portal outright — neither persona has
-- any business with the workshop's prompts, automations, model configuration
-- or assistant transcripts, and no grant in the matrix gives them any.
--> statement-breakpoint
ALTER TABLE "ai_prompts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "ai_prompts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "ai_prompts" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "ai_prompts" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "ai_prompts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "ai_prompts" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER ai_prompts_bump_version BEFORE UPDATE ON "ai_prompts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "automation_rules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "automation_rules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "automation_rules" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "automation_rules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "automation_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "automation_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER automation_rules_bump_version BEFORE UPDATE ON "automation_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "automation_runs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "automation_runs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "automation_runs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "automation_runs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "automation_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "automation_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER automation_runs_bump_version BEFORE UPDATE ON "automation_runs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "ai_model_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "ai_model_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "ai_model_settings" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "ai_model_settings" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "ai_model_settings" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "ai_model_settings" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER ai_model_settings_bump_version BEFORE UPDATE ON "ai_model_settings"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "ai_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "ai_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "ai_messages" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "ai_messages" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "ai_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "ai_messages" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER ai_messages_bump_version BEFORE UPDATE ON "ai_messages"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
