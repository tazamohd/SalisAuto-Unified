-- GV-02 (N01, N03): what is known about the authenticity of a vehicle's or a
-- driver's documents.
--
-- The **documents themselves live with the features that own them** — MM-02's
-- `vehicle_documents` for a car's registration, insurance and periodic
-- inspection, MM-01's `drivers` row for a driver's licence and iqama. This
-- table is the one thing neither of them owns: the answer to "has anybody
-- checked this paper, who says so, when, against which number, and why".
--
-- Keeping it here rather than as columns on those tables is deliberate:
--
--   - the same question is asked of a car's paper and of a person's paper, and
--     one table answers it once instead of twice;
--   - a document can be checked before the workshop has finished recording it;
--   - the expiry engine (MM-02) reads dates and knows nothing about
--     authenticity, so a verification column on its table would drag a
--     question that is not its own into the table it sweeps.
--
-- `verification_source` names `gov_api` as a value and nothing writes it: no
-- government access is configured, and the route refuses the official check
-- with an explicit error rather than filling this column in. The open
-- questions are in docs/gov-access/vehicle-driver-documents.md; the register
-- row is G-03.
--
-- Hand-written like every migration after 0021: the CHECKs and the policies
-- below are what drizzle-kit does not model, and the coherence CHECK is the
-- one that matters. "Verified" cannot be written without a source, a time and
-- a reason, so no code path — and no mistaken UPDATE — can leave a document
-- claiming an authority agreed with it.

CREATE TABLE IF NOT EXISTS "document_verifications" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"subject_kind" varchar(16) NOT NULL,
	"subject_id" varchar(26) NOT NULL,
	"document_kind" varchar(32) NOT NULL,
	"reference_number" varchar(80),
	"verification_status" varchar(16) DEFAULT 'unverified' NOT NULL,
	"verification_source" varchar(24),
	"verified_at" timestamp with time zone,
	"verified_by" varchar(26),
	"verification_note" text
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_verifications_subject_idx" ON "document_verifications" ("org_id","subject_kind","subject_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_verifications_status_idx" ON "document_verifications" ("org_id","verification_status");
--> statement-breakpoint
-- One verification per document: a second answer to the same question is not a
-- revision, it is a contradiction.
CREATE UNIQUE INDEX IF NOT EXISTS "document_verifications_document_idx" ON "document_verifications" ("org_id","subject_kind","subject_id","document_kind");
--> statement-breakpoint
-- The vocabularies, pinned where the contract pins them. A value no screen
-- renders is a row nothing can explain. The five kinds are the ones MM-01's
-- driver record and MM-02's expiry engine already name.
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_subject_kind_check"
    CHECK (subject_kind IN ('vehicle','driver'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_document_kind_check"
    CHECK (document_kind IN ('registration','insurance','periodic_inspection','driving_licence','iqama'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A document belongs to a car or to a person, and the kind says which.
-- Without this, a driving licence filed against a vehicle would verify the
-- wrong thing while looking correct on screen.
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_subject_kind_pair_check"
    CHECK (
      (subject_kind = 'vehicle'  AND document_kind IN ('registration','insurance','periodic_inspection'))
      OR (subject_kind = 'driver' AND document_kind IN ('driving_licence','iqama'))
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_status_check"
    CHECK (verification_status IN ('unverified','verified','failed'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_source_check"
    CHECK (verification_source IS NULL OR verification_source IN ('manual','gov_api'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- The one that earns its keep: the status and its evidence move together.
-- Unverified carries no source, no time and no reason, because nobody has
-- looked; verified or failed carries all three, because somebody must be able
-- to answer "on what basis".
DO $$ BEGIN
  ALTER TABLE "document_verifications" ADD CONSTRAINT "document_verifications_evidence_check"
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
-- grant on the `vehicles` module, so a customer portal login reads no
-- verification here — including their own licence. Opening that is a
-- deliberate change with its own access question, not a side effect of this
-- table appearing.
ALTER TABLE "document_verifications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "document_verifications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "document_verifications" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "document_verifications" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "document_verifications" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "document_verifications" AS RESTRICTIVE FOR ALL
  USING (true)
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER document_verifications_bump_version BEFORE UPDATE ON "document_verifications"
  FOR EACH ROW EXECUTE FUNCTION bump_version();