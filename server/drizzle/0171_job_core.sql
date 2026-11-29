-- 0171 · Job core (C1/C2): the payer on a job card, estimate versions and
-- supplements, the payer's decision on every line, approvals recorded against
-- the named user, and QC rounds of exactly six fixed items.
-- HANDOFF §4 (shared rules) and §8 (shared data model); PLAN §2.
--
--   job_cards          + payer_type (retail | fleet | insurance, default retail),
--                        payer_partner_id, awaiting_fleet_confirmation, and the
--                        (org_id, id) key the composite FKs below need.
--   estimate_versions  v1, v2… of an estimate. A supplement (extra work found
--                        during repair) is a version flagged `supplementary`;
--                        it always needs a new payer decision.
--   estimate_lines     + version_id, line_type, payer_decision,
--                        approved_halalas, decision_reason, is_rework,
--                        recommend_next_visit, photo_count. `estimates.version`
--                        stays what it was: an optimistic lock, not a revision.
--   estimate_approvals who decided which lines, when, through which channel.
--                        Append-only (trigger below).
--   qc_rounds +        one QC attempt and its six item results. The six keys
--   qc_round_items     are fixed by CHECK; a failed item carries its reason.
--
-- The activity log is the existing audit_log (entity = 'job_card'); no new
-- table. Backfill: every existing estimate gets a v1 version row (marked
-- `backfilled`), its lines are attached to it, and their decision follows the
-- estimate's own status.
--
-- Row security on every new table in the 0165 form (0085/0086 discipline):
-- ENABLE + FORCE, permissive `p_tenant`, restrictive `r_branch`, a
-- deny-by-default `r_self`, a restrictive `r_external`, and every `app_*()` a
-- scalar subquery (the initplan form).

-- ─────────────────────────────────────────────────────────── job_cards: payer
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "payer_type" varchar(16) DEFAULT 'retail' NOT NULL;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "payer_partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "job_cards" ADD COLUMN IF NOT EXISTS "awaiting_fleet_confirmation" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_payer_type_check"
    CHECK ("payer_type" IN ('retail','fleet','insurance'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A retail job is paid by its customer; a fleet or insurer job names its payer.
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_payer_partner_check"
    CHECK (("payer_type" = 'retail') = ("payer_partner_id" IS NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_cards_org_id_key" ON "job_cards" USING btree ("org_id","id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_payer_partner_fk"
    FOREIGN KEY ("org_id","payer_partner_id") REFERENCES "public"."partners"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;

--> statement-breakpoint
-- ───────────────────────────────────────────────────────── estimate_versions
CREATE TABLE IF NOT EXISTS "estimate_versions" (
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
	"job_card_id" varchar(26),
	"version_no" integer NOT NULL,
	"supplementary" boolean DEFAULT false NOT NULL,
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"note" text,
	"sent_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"backfilled" boolean DEFAULT false NOT NULL,
	CONSTRAINT "estimate_versions_status_check"
	  CHECK ("status" IN ('draft','sent','revision_requested','decided','superseded')),
	CONSTRAINT "estimate_versions_version_no_check" CHECK ("version_no" >= 1),
	-- v1 is the estimate itself; a supplement is always a later version.
	CONSTRAINT "estimate_versions_supplement_check" CHECK (NOT "supplementary" OR "version_no" >= 2)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_versions" ADD CONSTRAINT "estimate_versions_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_versions" ADD CONSTRAINT "estimate_versions_estimate_fk"
    FOREIGN KEY ("org_id","estimate_id") REFERENCES "public"."estimates"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_versions" ADD CONSTRAINT "estimate_versions_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "estimate_versions_org_id_key" ON "estimate_versions" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "estimate_versions_estimate_id_key" ON "estimate_versions" USING btree ("org_id","estimate_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "estimate_versions_no_idx" ON "estimate_versions" USING btree ("org_id","estimate_id","version_no");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "estimate_versions_job_idx" ON "estimate_versions" USING btree ("org_id","job_card_id");
--> statement-breakpoint
CREATE TRIGGER estimate_versions_bump_version BEFORE UPDATE ON "estimate_versions"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ─────────────────────────────────────────────── estimate_lines: the decision
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "version_id" varchar(26);
--> statement-breakpoint
-- Nullable: a line written by the legacy estimate route carries only `kind`,
-- and job core reads `coalesce(line_type, kind)`. Job core always writes both.
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "line_type" varchar(16);
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "payer_decision" varchar(12) DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "approved_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "decision_reason" text;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "is_rework" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "recommend_next_visit" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD COLUMN IF NOT EXISTS "photo_count" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_line_type_check"
    CHECK ("line_type" IS NULL OR "line_type" IN ('part','labour','paint'));
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_payer_decision_check"
    CHECK ("payer_decision" IN ('pending','approved','adjusted','rejected'));
  -- An approved amount exists exactly when the payer adjusted the line.
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_approved_amount_check"
    CHECK (("payer_decision" = 'adjusted') = ("approved_halalas" IS NOT NULL) AND coalesce("approved_halalas", 0) >= 0);
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_decision_reason_check"
    CHECK ("payer_decision" NOT IN ('adjusted','rejected') OR length(btrim(coalesce("decision_reason", ''))) > 0);
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_photo_count_check" CHECK ("photo_count" >= 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The line's version belongs to the line's own estimate.
DO $$ BEGIN
  ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_version_fk"
    FOREIGN KEY ("org_id","estimate_id","version_id") REFERENCES "public"."estimate_versions"("org_id","estimate_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "estimate_lines_version_idx" ON "estimate_lines" USING btree ("org_id","version_id");

--> statement-breakpoint
-- ──────────────────────────────────────────────────────── estimate_approvals
CREATE TABLE IF NOT EXISTS "estimate_approvals" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"version_id" varchar(26) NOT NULL,
	"line_ids" jsonb NOT NULL,
	"user_id" varchar(26) NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"channel" varchar(8) NOT NULL,
	"note" text,
	CONSTRAINT "estimate_approvals_channel_check" CHECK ("channel" IN ('auto','portal','app')),
	CONSTRAINT "estimate_approvals_line_ids_check"
	  CHECK (jsonb_typeof("line_ids") = 'array' AND jsonb_array_length("line_ids") > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_approvals" ADD CONSTRAINT "estimate_approvals_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_approvals" ADD CONSTRAINT "estimate_approvals_version_fk"
    FOREIGN KEY ("org_id","version_id") REFERENCES "public"."estimate_versions"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "estimate_approvals" ADD CONSTRAINT "estimate_approvals_user_fk"
    FOREIGN KEY ("org_id","user_id") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "estimate_approvals_version_idx" ON "estimate_approvals" USING btree ("org_id","version_id","at");
--> statement-breakpoint
-- An approval is a record of what a named person decided; it is never edited
-- or removed (HANDOFF §4 rule 8).
CREATE OR REPLACE FUNCTION estimate_approvals_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'estimate_approvals is append-only' USING ERRCODE = '42501';
END $$;
--> statement-breakpoint
CREATE TRIGGER estimate_approvals_no_change BEFORE UPDATE OR DELETE ON "estimate_approvals"
  FOR EACH ROW EXECUTE FUNCTION estimate_approvals_append_only();
--> statement-breakpoint
-- TRUNCATE is neither an UPDATE nor a DELETE and fires no row trigger; an
-- append-only table that one statement can empty is not append-only (0011).
CREATE TRIGGER estimate_approvals_no_truncate BEFORE TRUNCATE ON "estimate_approvals"
  FOR EACH STATEMENT EXECUTE FUNCTION estimate_approvals_append_only();

--> statement-breakpoint
-- ─────────────────────────────────────────────────── qc_rounds, qc_round_items
CREATE TABLE IF NOT EXISTS "qc_rounds" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"job_card_id" varchar(26) NOT NULL,
	"round_no" integer NOT NULL,
	"passed" boolean NOT NULL,
	"recorded_by" varchar(26) NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qc_rounds_round_no_check" CHECK ("round_no" >= 1)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "qc_rounds" ADD CONSTRAINT "qc_rounds_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "qc_rounds" ADD CONSTRAINT "qc_rounds_job_card_fk"
    FOREIGN KEY ("org_id","job_card_id") REFERENCES "public"."job_cards"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "qc_rounds" ADD CONSTRAINT "qc_rounds_recorded_by_fk"
    FOREIGN KEY ("org_id","recorded_by") REFERENCES "public"."users"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "qc_rounds_org_id_key" ON "qc_rounds" USING btree ("org_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "qc_rounds_job_round_idx" ON "qc_rounds" USING btree ("org_id","job_card_id","round_no");
--> statement-breakpoint
CREATE TRIGGER qc_rounds_bump_version BEFORE UPDATE ON "qc_rounds"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "qc_round_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"round_id" varchar(26) NOT NULL,
	"item_key" varchar(32) NOT NULL,
	"pass" boolean NOT NULL,
	"reason" text,
	-- The six standard items (D-220), and no others.
	CONSTRAINT "qc_round_items_key_check" CHECK ("item_key" IN
	  ('road_test','no_warning_lights','fluid_levels','wheel_nut_torque','no_leaks','clean_no_new_damage')),
	-- A failed item says why.
	CONSTRAINT "qc_round_items_reason_check" CHECK ("pass" OR length(btrim(coalesce("reason", ''))) > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "qc_round_items" ADD CONSTRAINT "qc_round_items_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "qc_round_items" ADD CONSTRAINT "qc_round_items_round_fk"
    FOREIGN KEY ("org_id","round_id") REFERENCES "public"."qc_rounds"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "qc_round_items_key_idx" ON "qc_round_items" USING btree ("org_id","round_id","item_key");
--> statement-breakpoint
CREATE TRIGGER qc_round_items_bump_version BEFORE UPDATE ON "qc_round_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();

--> statement-breakpoint
-- ───────────────────────────────────────────────────────────── row security
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['estimate_versions','estimate_approvals','qc_rounds','qc_round_items'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
      USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
      WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))$p$, t);
    EXECUTE format($p$CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
      USING (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )
      WITH CHECK (
        (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
        OR branch_id IS NULL
        OR branch_id = (SELECT app_branch())
      )$p$, t);
    EXECUTE format($p$CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'self')
      WITH CHECK ((SELECT app_scope()) <> 'self')$p$, t);
    EXECUTE format($p$CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
      USING ((SELECT app_scope()) <> 'external')
      WITH CHECK ((SELECT app_scope()) <> 'external')$p$, t);
  END LOOP;
END $$;

--> statement-breakpoint
-- ─────────────────────────────────────────── backfill, under the platform scope
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE "estimate_lines" SET "line_type" = CASE WHEN "kind" = 'labour' THEN 'labour' ELSE 'part' END
 WHERE "line_type" IS NULL;
--> statement-breakpoint
INSERT INTO "estimate_versions" (
  "id","org_id","branch_id","created_at","updated_at","created_by","updated_by","deleted_at","version",
  "estimate_id","job_card_id","version_no","supplementary","status","sent_at","decided_at","backfilled"
)
SELECT
  public.mint_ulid(), e."org_id", e."branch_id", e."created_at", now(), e."created_by", e."updated_by", e."deleted_at", 1,
  e."id", e."job_card_id", 1, false,
  CASE WHEN e."status" IN ('approved','rejected') THEN 'decided'
       WHEN e."status" = 'sent' THEN 'sent'
       WHEN e."status" = 'expired' THEN 'superseded'
       ELSE 'draft' END,
  CASE WHEN e."status" IN ('sent','approved','rejected') THEN e."updated_at" END,
  CASE WHEN e."status" IN ('approved','rejected') THEN coalesce(e."approved_at", e."updated_at") END,
  true
FROM "estimates" e
WHERE NOT EXISTS (SELECT 1 FROM "estimate_versions" v WHERE v."org_id" = e."org_id" AND v."estimate_id" = e."id");
--> statement-breakpoint
UPDATE "estimate_lines" l
   SET "version_id" = v."id",
       "payer_decision" = CASE e."status" WHEN 'approved' THEN 'approved' WHEN 'rejected' THEN 'rejected' ELSE 'pending' END,
       "decision_reason" = CASE WHEN e."status" = 'rejected' THEN 'estimate rejected before job core' END
  FROM "estimate_versions" v
  JOIN "estimates" e ON e."org_id" = v."org_id" AND e."id" = v."estimate_id"
 WHERE l."version_id" IS NULL
   AND v."backfilled"
   AND l."org_id" = v."org_id"
   AND l."estimate_id" = v."estimate_id";
