-- Partner Portals · foundation — the documents attached to a partner
-- application (commercial registration, VAT certificate, regulator licence,
-- the signatory's authorization letter - `PARTNER_REQUIRED_DOCUMENTS`).
--
-- The bytes are on the document store (`storage/documents.ts`), whose type
-- check reads the file's own signature; this row is the metadata and the
-- server-generated storage key, which is never sent to a client. `sha256` is
-- the digest of the stored bytes, so a reviewer (and the day an authority
-- check exists, an adapter) can tell a replaced file from the one submitted.
-- One current document per type and application (`UNIQUE`): uploading again
-- replaces the row in the route, in the same transaction.
--
-- RLS is the application's: `org_id` is NULL until approval and NULL matches
-- no tenant, so the documents are the platform operator's until the
-- partner exists, and the partner's own afterwards.

CREATE TABLE IF NOT EXISTS "partner_application_documents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"application_id" varchar(26) NOT NULL,
	"doc_type" varchar(32) NOT NULL,
	"file_name" varchar(200) NOT NULL,
	"content_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_key" varchar(300) NOT NULL,
	"sha256" varchar(64) NOT NULL,
	CONSTRAINT "partner_application_documents_type_check" CHECK ("doc_type" IN ('commercial_registration', 'vat_certificate', 'regulator_licence', 'authorization_letter')),
	CONSTRAINT "partner_application_documents_size_check" CHECK ("size_bytes" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_application_documents" ADD CONSTRAINT "partner_application_documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_application_documents" ADD CONSTRAINT "partner_application_documents_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."partner_applications"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "partner_application_documents_type_idx" ON "partner_application_documents" USING btree ("application_id","doc_type");
--> statement-breakpoint

ALTER TABLE "partner_application_documents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partner_application_documents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partner_application_documents" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_own ON "partner_application_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "partner_application_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "partner_application_documents" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint

CREATE TRIGGER partner_application_documents_bump_version BEFORE UPDATE ON "partner_application_documents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
