-- Partner Portals · insurer - field surveys and their photographs.
--
-- A survey is the insurer's own visit to a vehicle at a workshop it is linked
-- to. `org_id` is the WORKSHOP (the car is there); the surveyor is a member of
-- the insurer. A survey is sent only with all eight photographs
-- (`INSURER_SURVEY_SLOTS`); the route checks it and the CHECK below pins the
-- state/time pairing. Photo bytes live in the media store under the
-- workshop's prefix, exactly like `repair_case_photos`, and are served only
-- through an insurer route that resolves the row under RLS first.

CREATE TABLE IF NOT EXISTS "insurer_surveys" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"review_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"status" varchar(12) DEFAULT 'requested' NOT NULL,
	"surveyor_member_id" varchar(26),
	"surveyor_name" varchar(200),
	"requested_by_name" varchar(200),
	"scheduled_for" timestamp with time zone,
	"note" text,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "insurer_surveys_status_check" CHECK ("status" IN ('requested', 'scheduled', 'submitted', 'cancelled')),
	CONSTRAINT "insurer_surveys_submitted_check" CHECK (("status" = 'submitted') = ("submitted_at" IS NOT NULL)),
	CONSTRAINT "insurer_surveys_scheduled_check" CHECK ("status" <> 'scheduled' OR "scheduled_for" IS NOT NULL)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_surveys" ADD CONSTRAINT "insurer_surveys_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_surveys" ADD CONSTRAINT "insurer_surveys_review_id_fk"
    FOREIGN KEY ("review_id") REFERENCES "public"."insurer_claim_reviews"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_surveys_partner_idx" ON "insurer_surveys" USING btree ("insurer_partner_id","status","scheduled_for");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurer_surveys_review_idx" ON "insurer_surveys" USING btree ("review_id");
--> statement-breakpoint
-- One live survey per review at a time.
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_surveys_open_idx" ON "insurer_surveys" USING btree ("review_id") WHERE "deleted_at" IS NULL AND "status" IN ('requested', 'scheduled');
--> statement-breakpoint
ALTER TABLE "insurer_surveys" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_surveys" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_surveys" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "insurer_surveys" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_surveys" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_surveys" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_surveys" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_surveys" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_surveys_bump_version BEFORE UPDATE ON "insurer_surveys"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "insurer_survey_photos" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"survey_id" varchar(26) NOT NULL,
	"insurer_partner_id" varchar(26) NOT NULL,
	"slot" varchar(20) NOT NULL,
	"storage_key" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"uploaded_by" varchar(26),
	CONSTRAINT "insurer_survey_photos_slot_check" CHECK ("slot" IN ('front','rear','right','left','odometer','vin','damage_close_1','damage_close_2')),
	CONSTRAINT "insurer_survey_photos_size_check" CHECK ("size_bytes" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_survey_photos" ADD CONSTRAINT "insurer_survey_photos_org_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "insurer_survey_photos" ADD CONSTRAINT "insurer_survey_photos_survey_id_fk"
    FOREIGN KEY ("survey_id") REFERENCES "public"."insurer_surveys"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurer_survey_photos_slot_idx" ON "insurer_survey_photos" USING btree ("survey_id","slot") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "insurer_survey_photos" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurer_survey_photos" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurer_survey_photos" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "insurer_survey_photos" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND insurer_partner_id = (SELECT app_partner_org())
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "insurer_survey_photos" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "insurer_survey_photos" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "insurer_survey_photos" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "insurer_survey_photos" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER insurer_survey_photos_bump_version BEFORE UPDATE ON "insurer_survey_photos"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
