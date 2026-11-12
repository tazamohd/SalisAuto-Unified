-- Partner Portals · foundation — an organization's application to become a
-- partner (PartnerJoin: kind → organization details → documents → "received,
-- under review").
--
-- The applicant has no account and no tenant yet, so there is nobody to run
-- under: creating an application, uploading its documents and submitting it
-- are PUBLIC calls authorised by a bearer token handed back once at creation
-- (`access_token_hash`, SHA-256 of 256 random bits - only the hash is stored),
-- and they run on the authentication plane (src/auth/partner-onboarding.ts),
-- the same arrangement `POST /auth/register` uses. A platform operator reviews
-- from the console (`/platform/partner-applications`); approving creates the
-- partner's home organization, its `partner_organizations` row and the
-- primary user's invitation in one transaction, and records the organization
-- on `org_id` / `partner_org_id` below.
--
-- `org_id` is NULL until approval - which is the whole RLS story: `p_tenant`
-- matches `org_id = app_org()`, NULL matches no tenant, so an application is
-- invisible to every tenant until it has a home, and then visible only to that
-- one (the partner reads its own application). The platform scope sees all.
--
-- Statuses: draft (documents still being added) → submitted → approved |
-- rejected | needs_info (back to the applicant, who adds a document and
-- submits again). `decision_note` is required for rejected / needs_info by
-- the CHECK, not only by the contract.
--
-- One OPEN application per commercial registration number and kind
-- (`partner_applications_open_cr_idx`): a second, concurrent application for
-- the same CR is a 409, which is also what stops a stranger squatting a
-- company's registration number by submitting first and abandoning.
-- Money: none.

CREATE TABLE IF NOT EXISTS "partner_applications" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"kind" varchar(16) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"cr_number" varchar(20) NOT NULL,
	"vat_number" varchar(20),
	"city" varchar(80),
	"address" varchar(300),
	"contact_name" varchar(200) NOT NULL,
	"contact_email" varchar(254) NOT NULL,
	"contact_phone" varchar(32) NOT NULL,
	"status" varchar(16) DEFAULT 'draft' NOT NULL,
	"access_token_hash" varchar(64) NOT NULL,
	"submitted_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"decided_by" varchar(26),
	"decision_note" varchar(1000),
	"partner_org_id" varchar(26),
	CONSTRAINT "partner_applications_kind_check" CHECK ("kind" IN ('fleet', 'supplier', 'insurer')),
	CONSTRAINT "partner_applications_status_check" CHECK ("status" IN ('draft', 'submitted', 'needs_info', 'approved', 'rejected')),
	CONSTRAINT "partner_applications_note_check" CHECK ("status" NOT IN ('rejected', 'needs_info') OR length(btrim(coalesce("decision_note", ''))) > 0),
	CONSTRAINT "partner_applications_approved_check" CHECK ("status" <> 'approved' OR ("org_id" IS NOT NULL AND "partner_org_id" IS NOT NULL AND "decided_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_applications_open_cr_idx" ON "partner_applications" USING btree ("cr_number","kind") WHERE "status" IN ('draft', 'submitted', 'needs_info') AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partner_applications_status_idx" ON "partner_applications" USING btree ("status","submitted_at");
--> statement-breakpoint

-- The partner organization points back at the application it came from. Added
-- here, not in 0149, because the application table did not exist yet.
DO $$ BEGIN
  ALTER TABLE "partner_organizations" ADD CONSTRAINT "partner_organizations_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."partner_applications"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

ALTER TABLE "partner_applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_applications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_applications" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_own ON "partner_applications" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_applications" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_applications" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER partner_applications_bump_version BEFORE UPDATE ON "partner_applications"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
