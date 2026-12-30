-- Staff certificates: the types HR manages and the certificates employees hold.
--
-- A certificate is recorded by HR. No outside body is asked about it, so there
-- is no column that says one was checked. "Expired" is worked out from
-- `expires_on` in the organization's zone and never stored.
--
--   certificate_types      organization-wide (`branch_id` is always NULL).
--   employee_certificates  belongs to the employee record. It carries no branch
--                          of its own: branch narrowing follows the employee,
--                          so if the employee's branch changed, HR's view of
--                          the certificates would follow it. No app path
--                          changes `employees.branch_id` today, and what was
--                          filed under the old branch stays there: the scan in
--                          `documents`, the training enrolment and any alert
--                          already raised. A transfer feature has to re-file
--                          them. The holder's own view also needs their
--                          login's branch (`users.branch_id`) moved: the
--                          `employees` policy shows a branch-held login no
--                          record from another branch, so until then
--                          `/certifications/mine` answers `linked: false`.
--
-- A technician (`own` scope) reads type names and their own certificates and
-- writes nothing. Completing a course named by a type issues one certificate:
-- `employee_certificates_org_enrolment_idx` is what makes it one.
--
-- Expiry reminders reuse the document-expiry pipeline (0103/0119), which is why
-- `expiry_alerts` gains the `certificate` subject and kind.

--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "training_enrolments" ADD CONSTRAINT "training_enrolments_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "certificate_types" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(24) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"issuing_body" varchar(160),
	"category" varchar(16) DEFAULT 'other' NOT NULL,
	"validity_months" integer,
	"reminder_days" integer DEFAULT 30 NOT NULL,
	"requires_document" boolean DEFAULT false NOT NULL,
	"issued_by_course_code" varchar(16),
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "certificate_types_org_wide_check" CHECK ("branch_id" IS NULL),
	CONSTRAINT "certificate_types_code_check" CHECK ("code" ~ '^[A-Z][A-Z0-9_]{0,23}$'),
	CONSTRAINT "certificate_types_name_check" CHECK (length(btrim("name")) > 0),
	CONSTRAINT "certificate_types_category_check" CHECK ("category" IN ('safety','technical','oem','regulatory','other')),
	CONSTRAINT "certificate_types_validity_check" CHECK ("validity_months" IS NULL OR "validity_months" BETWEEN 1 AND 120),
	CONSTRAINT "certificate_types_reminder_check" CHECK ("reminder_days" BETWEEN 0 AND 365)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employee_certificates" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"employee_id" varchar(26) NOT NULL,
	"employee_name" varchar(200) NOT NULL,
	"certificate_type_id" varchar(26) NOT NULL,
	"certificate_number" varchar(60),
	"issued_on" date NOT NULL,
	"expires_on" date,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"revoked_at" timestamp with time zone,
	"revoked_by" varchar(26),
	"revoke_reason" text,
	"source" varchar(12) DEFAULT 'manual' NOT NULL,
	"training_enrolment_id" varchar(26),
	"document_id" varchar(26),
	"recorded_by" varchar(26),
	"notes" text,
	CONSTRAINT "employee_certificates_branch_check" CHECK ("branch_id" IS NULL),
	CONSTRAINT "employee_certificates_dates_check" CHECK ("expires_on" IS NULL OR "expires_on" > "issued_on"),
	CONSTRAINT "employee_certificates_status_check" CHECK ("status" IN ('active','revoked')),
	CONSTRAINT "employee_certificates_revocation_check" CHECK (
		("status" = 'revoked') = ("revoked_at" IS NOT NULL)
		AND ("status" = 'revoked') = ("revoked_by" IS NOT NULL)
		AND ("status" = 'revoked') = ("revoke_reason" IS NOT NULL)
	),
	CONSTRAINT "employee_certificates_source_check" CHECK ("source" IN ('manual','training')),
	CONSTRAINT "employee_certificates_training_check" CHECK (("source" = 'training') = ("training_enrolment_id" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "certificate_types" ADD CONSTRAINT "certificate_types_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_org_id_key" UNIQUE ("org_id","id");
EXCEPTION WHEN duplicate_table THEN null; WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "certificate_types" ADD CONSTRAINT "certificate_types_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "certificate_types" ADD CONSTRAINT "certificate_types_course_fk"
    FOREIGN KEY ("org_id","issued_by_course_code") REFERENCES "public"."training_courses"("org_id","code") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_employee_fk"
    FOREIGN KEY ("org_id","employee_id") REFERENCES "public"."employees"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_type_fk"
    FOREIGN KEY ("org_id","certificate_type_id") REFERENCES "public"."certificate_types"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_enrolment_fk"
    FOREIGN KEY ("org_id","training_enrolment_id") REFERENCES "public"."training_enrolments"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_certificates" ADD CONSTRAINT "employee_certificates_document_fk"
    FOREIGN KEY ("org_id","document_id") REFERENCES "public"."documents"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "certificate_types_org_code_idx" ON "certificate_types" ("org_id","code") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "certificate_types_org_course_idx" ON "certificate_types" ("org_id","issued_by_course_code")
  WHERE "issued_by_course_code" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employee_certificates_employee_idx" ON "employee_certificates" ("org_id","employee_id");
--> statement-breakpoint
-- What the expiry sweep reads.
CREATE INDEX IF NOT EXISTS "employee_certificates_expiry_idx" ON "employee_certificates" ("org_id","expires_on")
  WHERE "status" = 'active' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "employee_certificates_org_enrolment_idx" ON "employee_certificates" ("org_id","training_enrolment_id")
  WHERE "training_enrolment_id" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "employee_certificates_number_idx" ON "employee_certificates" ("org_id","certificate_type_id","certificate_number")
  WHERE "certificate_number" IS NOT NULL AND "status" = 'active' AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE TRIGGER certificate_types_bump_version BEFORE UPDATE ON "certificate_types"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "certificate_types" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "certificate_types" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "certificate_types" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "certificate_types" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "certificate_types" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "certificate_types" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_own ON "certificate_types" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own_delete ON "certificate_types" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE TRIGGER employee_certificates_bump_version BEFORE UPDATE ON "employee_certificates"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
ALTER TABLE "employee_certificates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "employee_certificates" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "employee_certificates" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "employee_certificates" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR employee_id IN (SELECT id FROM employees)
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR employee_id IN (SELECT id FROM employees)
  );
--> statement-breakpoint
CREATE POLICY r_self ON "employee_certificates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "employee_certificates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE POLICY r_own ON "employee_certificates" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned')
    OR employee_id IN (SELECT id FROM employees WHERE user_id = (SELECT app_user()) AND deleted_at IS NULL))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_own_delete ON "employee_certificates" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
ALTER TABLE "expiry_alerts" DROP CONSTRAINT IF EXISTS "expiry_alerts_subject_kind_check";
--> statement-breakpoint
ALTER TABLE "expiry_alerts" ADD CONSTRAINT "expiry_alerts_subject_kind_check" CHECK ("subject_kind" IN ('vehicle','driver','certificate'));
--> statement-breakpoint
ALTER TABLE "expiry_alerts" DROP CONSTRAINT IF EXISTS "expiry_alerts_kind_check";
--> statement-breakpoint
ALTER TABLE "expiry_alerts" ADD CONSTRAINT "expiry_alerts_kind_check" CHECK ("kind" IN ('registration','insurance','periodic_inspection','driving_licence','iqama','certificate'));
--> statement-breakpoint
-- A certificate alert names a colleague, so a technician does not read it.
CREATE POLICY r_own ON "expiry_alerts" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned') OR subject_kind <> 'certificate')
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned') OR subject_kind <> 'certificate');

--> statement-breakpoint
-- A completion is not taken back while the certificate it issued is active. In
-- the database, and at organization scope (`p_tenant` still applies), because
-- the certificate follows the employee's branch and the enrolment keeps the one
-- it was filed under: after a transfer the writer cannot see the certificate.
CREATE OR REPLACE FUNCTION training_enrolments_keep_certified() RETURNS trigger
LANGUAGE plpgsql SET app.scope = 'all' AS $fn$
BEGIN
  IF EXISTS (
    SELECT 1 FROM employee_certificates c
     WHERE c.org_id = OLD.org_id AND c.training_enrolment_id = OLD.id
       AND c.status = 'active' AND c.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'the certificate this completion issued is still active'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'training_enrolments_certificate_active';
  END IF;
  RETURN NEW;
END
$fn$;
--> statement-breakpoint
CREATE TRIGGER training_enrolments_keep_certified
  BEFORE UPDATE OF "status", "deleted_at" ON "training_enrolments"
  FOR EACH ROW
  WHEN (OLD.status = 'completed' AND OLD.deleted_at IS NULL
    AND (NEW.status <> 'completed' OR NEW.deleted_at IS NOT NULL))
  EXECUTE FUNCTION training_enrolments_keep_certified();
