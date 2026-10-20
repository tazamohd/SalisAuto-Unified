-- GV-02 (N01, N03): vehicle and driver documents, and the verification hook.
--
-- The paper a workshop holds about a car and about the person who drives it:
-- registration, insurance and periodic inspection for the vehicle; driving
-- licence and iqama for the driver. All of it is entered by hand. What this
-- migration adds is the part that survives the arrival of an official source:
-- the columns that record **who says this document is genuine, when, against
-- which reference number, and why**.
--
-- One table for both halves. The verification question is the same question
-- for a registration card and for an iqama, and a second table would answer it
-- twice and drift.
--
-- `verification_source` names `gov_api` as a value and nothing writes it:
-- no government access is configured, and the route refuses the official check
-- with an explicit error rather than filling this column in. The open questions
-- are in docs/gov-access/vehicle-driver-documents.md; the register row is G-03.
--
-- Hand-written like every migration after 0021: the CHECKs and the policies
-- below are what drizzle-kit does not model, and the coherence CHECK is the
-- one that matters. "Verified" cannot be written without a source, a time and
-- a reason, so no code path — and no mistaken UPDATE — can leave a document
-- claiming an authority agreed with it.

CREATE TABLE IF NOT EXISTS "vehicle_driver_documents" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"subject" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"document_type" varchar(24) NOT NULL,
	"reference_number" varchar(80),
	"issued_on" date,
	"expires_on" date,
	"verification_status" varchar(16) DEFAULT 'unverified' NOT NULL,
	"verification_source" varchar(24),
	"verified_at" timestamp with time zone,
	"verified_by" varchar(26),
	"verification_note" text,
	"notes" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_driver_documents_subject_idx" ON "vehicle_driver_documents" ("org_id","subject","subject_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_driver_documents_status_idx" ON "vehicle_driver_documents" ("org_id","verification_status");
--> statement-breakpoint
-- One document of a type per subject. A withdrawn document keeps its slot:
-- bringing it back is a restore, not a second row with a different answer.
CREATE UNIQUE INDEX IF NOT EXISTS "vehicle_driver_documents_type_per_subject_idx" ON "vehicle_driver_documents" ("org_id","subject","subject_id","document_type");
--> statement-breakpoint
-- The vocabularies, pinned where the contract pins them. A value no screen
-- renders is a row nothing can explain.
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_subject_check"
    CHECK (subject IN ('vehicle','driver'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_type_check"
    CHECK (document_type IN ('registration','insurance','inspection','driving_licence','iqama'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A document belongs to a car or to a person, and the type says which. Without
-- this, a driving licence filed against a vehicle would verify the wrong thing
-- while looking correct on screen.
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_subject_type_check"
    CHECK (
      (subject = 'vehicle'  AND document_type IN ('registration','insurance','inspection'))
      OR (subject = 'driver' AND document_type IN ('driving_licence','iqama'))
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_verification_status_check"
    CHECK (verification_status IN ('unverified','verified','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_verification_source_check"
    CHECK (verification_source IS NULL OR verification_source IN ('manual','gov_api'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The one that earns its keep: the status and its evidence move together.
-- Unverified carries no source, no time and no reason, because nobody has
-- looked; verified or failed carries all three, because somebody must be able
-- to answer "on what basis".
DO $$ BEGIN
  ALTER TABLE "vehicle_driver_documents" ADD CONSTRAINT "vehicle_driver_documents_verification_evidence_check"
    CHECK (
      (verification_status = 'unverified'
        AND verification_source IS NULL
        AND verified_at IS NULL
        AND verification_note IS NULL)
      OR
      (verification_status IN ('verified','failed')
        AND verification_source IS NOT NULL
        AND verified_at IS NOT NULL
        AND verification_note IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Row-level security, the wrapped call form 0078 settled and 0086 applied to
-- every policy: each app_*() is wrapped so PostgreSQL evaluates it once per
-- statement instead of once per row, which tests/rls-initplan.test.ts checks.
--
-- `self` and `external` are denied outright. No customer portal role holds a
-- grant on the `vehicles` module, so a customer portal login reads no document
-- here — including their own licence. Opening that is a deliberate change with
-- its own access question, not a side effect of this table appearing.
ALTER TABLE "vehicle_driver_documents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "vehicle_driver_documents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "vehicle_driver_documents" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "vehicle_driver_documents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "vehicle_driver_documents" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "vehicle_driver_documents" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER vehicle_driver_documents_bump_version BEFORE UPDATE ON "vehicle_driver_documents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();