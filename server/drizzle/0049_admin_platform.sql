-- Administration & platform (BLK-013 wave 2, pack AH). Three tables behind
-- screens that rendered an honest GAP state:
--
--   * message_templates — Templates. An organization's own SMS, email and
--     print templates, with placeholders checked against an allowed list per
--     purpose (`TEMPLATE_PLACEHOLDERS` in @salis/contract) by the writer.
--   * documents — Document Management. Metadata for a file stored through the
--     existing local media store (`server/src/storage/media.ts`); the bytes are
--     never in the database and the storage key never leaves the server.
--   * backup_runs — Backup / Data Backup. The log ops tooling writes when it
--     takes a backup or runs a restore drill (`server/scripts/
--     record-backup-run.ts`). Nothing in the application performs a backup —
--     `docs/BACKUP_RESTORE.md` says the automation is platform-side — so this
--     table records what the operators report, and the screens show exactly
--     that, including "nothing recorded".
--
-- Recorded vs derived: a template's `activated_at` and a document's
-- `uploaded_by` are written by the server from the transition and the
-- principal, never accepted as input. Whether a document has expired is
-- derived from `expires_on` on read, not stored.
CREATE TABLE IF NOT EXISTS "message_templates" (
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
	"channel" varchar(8) NOT NULL,
	"purpose" varchar(24) NOT NULL,
	"locale" varchar(4) NOT NULL,
	"subject" varchar(300),
	"body" text NOT NULL,
	"status" varchar(12) DEFAULT 'draft' NOT NULL,
	"activated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "documents" (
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
	"title" varchar(200) NOT NULL,
	"category" varchar(16) DEFAULT 'other' NOT NULL,
	"storage_key" varchar(200) NOT NULL,
	"mime_type" varchar(80) NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"original_name" varchar(255),
	"expires_on" date,
	"notes" text,
	"uploaded_by" varchar(26)
);
--> statement-breakpoint
-- No org_id: a database backup is of every tenant at once, so a run belongs to
-- the platform, not to an organization. `size_bytes` is bigint — a dump of the
-- whole database passes 2 GiB long before it is interesting.
CREATE TABLE IF NOT EXISTS "backup_runs" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"kind" varchar(16) NOT NULL,
	"outcome" varchar(12) NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone NOT NULL,
	"dump_identifier" varchar(300) NOT NULL,
	"size_bytes" bigint,
	"operator" varchar(200) NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "message_templates_org_code_idx" ON "message_templates" ("org_id","code");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "documents_org_code_idx" ON "documents" ("org_id","code");
--> statement-breakpoint
-- One active template per purpose, channel and language: when a message is
-- sent there must be exactly one answer to "which text?". Activating a second
-- is a 409 until the first is taken back to draft or archived.
CREATE UNIQUE INDEX IF NOT EXISTS "message_templates_one_active_idx" ON "message_templates" ("org_id","purpose","channel","locale")
  WHERE status = 'active' AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "message_templates_org_idx" ON "message_templates" ("org_id","status","purpose");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_org_idx" ON "documents" ("org_id","branch_id","category","expires_on");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "backup_runs_kind_idx" ON "backup_runs" ("kind","completed_at");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_channel_known" CHECK (channel IN ('sms','email','print'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_purpose_known" CHECK (purpose IN ('invoice','estimate','job_card','appointment_reminder','vehicle_ready','general'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_locale_known" CHECK (locale IN ('en','ar'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "message_templates" ADD CONSTRAINT "message_templates_status_known" CHECK (status IN ('draft','active','archived'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_category_known" CHECK (category IN ('contract','licence','insurance','policy','certificate','other'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_size_positive" CHECK (size_bytes > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_mime_known" CHECK (mime_type IN ('application/pdf','image/jpeg','image/png','image/webp'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "backup_runs" ADD CONSTRAINT "backup_runs_kind_known" CHECK (kind IN ('backup','restore_drill'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "backup_runs" ADD CONSTRAINT "backup_runs_outcome_known" CHECK (outcome IN ('succeeded','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "backup_runs" ADD CONSTRAINT "backup_runs_completed_after_start" CHECK (completed_at >= started_at);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "backup_runs" ADD CONSTRAINT "backup_runs_size_non_negative" CHECK (size_bytes IS NULL OR size_bytes >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- ─── Row-level security ────────────────────────────────────────────────────
ALTER TABLE "message_templates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "message_templates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "message_templates" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "message_templates" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "message_templates" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "message_templates" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER message_templates_bump_version BEFORE UPDATE ON "message_templates"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "documents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "documents" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "documents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "documents" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "documents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER documents_bump_version BEFORE UPDATE ON "documents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- backup_runs has no org_id, so there is no p_tenant to write: the run is the
-- platform's. Instead, reading needs a staff context (no context at all sees
-- nothing — the usual fail-closed), and writing needs the platform scope, which
-- only the ops script and a platform principal carry. No API route writes it.
ALTER TABLE "backup_runs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "backup_runs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_read ON "backup_runs" AS PERMISSIVE FOR SELECT
  USING (app_scope() IS NOT NULL);
--> statement-breakpoint
CREATE POLICY p_platform ON "backup_runs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform')
  WITH CHECK (app_scope() = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON "backup_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE POLICY r_external ON "backup_runs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'external')
  WITH CHECK (app_scope() <> 'external');
--> statement-breakpoint
CREATE TRIGGER backup_runs_bump_version BEFORE UPDATE ON "backup_runs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
