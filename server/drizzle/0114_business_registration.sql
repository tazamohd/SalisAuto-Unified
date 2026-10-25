-- V5-01 (P0-02..P0-07): business registration and verification states.
--
-- One legal identity per organization, several activities and branches, and
-- six verification states kept apart from one another.
--
-- `garage_applications` is reused rather than replaced. It was created by 0000
-- as a platform-control-plane intake form and no route has ever read or
-- written it: no `org_id`, no RLS, no soft delete, no version. This migration
-- turns it into the organization's **registration record** — the legal
-- identity the organization submitted about itself — and gives it the columns
-- that requires.
--
-- What is NOT moved here, deliberately:
--
--   * `organizations.name` / `name_ar` / `cr_number` / `vat_number` stay where
--     they are and stay authoritative. `POST /invoices/:id/issue` reads them
--     and refuses to issue without the VAT number, so they are the record the
--     product acts on. A registration holds the *claim* — `legal_name`,
--     `cr_number` as submitted — and the route copies a claim onto the
--     organization row only when an operator verifies the state that covers it
--     (`legal_registration` for the CR number, `tax` for the VAT number). The
--     trading name is never touched: `organizations.name` is what the business
--     trades under, and verifying a registration must not rename a tenant.
--     Two shapes, one direction of travel, so "which is authoritative" has an
--     answer instead of a race.
--   * Locations are `branches`. An organization's sites are already modelled;
--     a second list of places would be two registers of one fact. What a
--     branch had no room for is the national address, so the six parts of one
--     are added to `branches` and nothing else about it changes.
--
-- Six states, six rows (`organization_verification_states`), not one status
-- column with six values: verifying a VAT number says nothing about whether an
-- industry licence is genuine, and a single status would make a tenant with a
-- sound CR and a lapsed licence unrepresentable. Each row moves through
-- `LIFECYCLES.verificationState` on its own.
--
-- A tenant may submit, and may never decide. The trigger below lets any scope
-- INSERT a state row at `pending` — which is what submitting does — and lets
-- only the platform scope move one or delete it. That is the 0036 rule applied
-- to a different column: the policy allows the tenant to write its own rows,
-- so the refusal has to be a trigger rather than a hope that no route does it.
--
-- No government or regulated authority is called from any of this. The
-- automatic commercial-registry check has a port and an explicit refusal
-- (`server/src/gov/ports/commercial-registry.ts`, register row G-05); every
-- state is decided by a person today, and the row records who and why.

/* ─────────────────────────────── 1. the registration record itself ───────── */

ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "org_id" varchar(26);
--> statement-breakpoint
-- The kind whose industry form was filled in. Mirrors `organizations.kind`
-- (0054) rather than inventing a second vocabulary, and defaults the same way.
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "kind" varchar(16) DEFAULT 'garage' NOT NULL;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "legal_name_ar" varchar(200);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "legal_entity_type" varchar(32);
--> statement-breakpoint
-- How the commercial registration stands *as the organization reported it*.
-- NULL means it did not say, which is a different fact from `expired` and has
-- to stay tellable apart from it.
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "cr_standing" varchar(16);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "cr_issued_on" date;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "cr_expires_on" date;
--> statement-breakpoint
-- Whether VAT applies. Separate from the number because "not registered for
-- VAT" and "registered but we have not recorded the number" are different
-- states, and only the second one blocks invoicing.
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "vat_required" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- The registered national address, in its parts. One free-text line cannot be
-- split back up without guessing, and each part is what a licence application
-- or a government form asks for on its own.
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_building_number" varchar(4);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_street" varchar(120);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_secondary_number" varchar(4);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_district" varchar(120);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_postal_code" varchar(5);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "addr_short_address" varchar(8);
--> statement-breakpoint
-- Which version of the industry form was answered, and the answers. A form a
-- platform operator can add a row for cannot also be a migration, so the
-- answers are JSON validated against the definition rather than columns.
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "form_version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "answers" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "submitted_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "submitted_by" varchar(26);
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "garage_applications" ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- **One legal identity per organization.** Partial, so a withdrawn
-- registration can be superseded by a new one without dropping the history.
-- A row with `org_id IS NULL` is a pre-workspace intake (what 0000 built the
-- table for) and is not covered by this: NULLs do not collide in a unique
-- index, which is the behaviour wanted here.
CREATE UNIQUE INDEX IF NOT EXISTS "garage_applications_org_key"
  ON "garage_applications" ("org_id") WHERE "deleted_at" IS NULL AND "org_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "garage_applications_status_idx"
  ON "garage_applications" ("status", "submitted_at" DESC);
--> statement-breakpoint
-- The vocabularies, pinned where the contract pins them
-- (`ORGANIZATION_KINDS`, `LEGAL_ENTITY_TYPES`, `REGISTRATION_STANDINGS`). A
-- value no screen renders is a row nothing can explain.
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_kind_check"
    CHECK (kind IN ('garage','fleet','insurer','parts_store','supplier'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_entity_type_check"
    CHECK (legal_entity_type IS NULL OR legal_entity_type IN
      ('establishment','llc','joint_stock','partnership','branch_of_foreign_company','non_profit','other'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_cr_standing_check"
    CHECK (cr_standing IS NULL OR cr_standing IN ('active','expired','suspended','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A standing with no number behind it describes nothing.
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_cr_standing_needs_number_check"
    CHECK (cr_standing IS NULL OR cr_number IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_cr_dates_check"
    CHECK (cr_issued_on IS NULL OR cr_expires_on IS NULL OR cr_issued_on <= cr_expires_on);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- "Registered for VAT with no number recorded" is the one state that must not
-- reach the database: invoicing would refuse later with nothing on the
-- registration to explain why.
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_vat_number_check"
    CHECK (vat_required = false OR vat_number IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A national address is all of its mandatory parts or none of them. Half an
-- address is not a shorter address; it is an address nobody can deliver to or
-- file with.
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_address_check"
    CHECK (
      (addr_building_number IS NULL AND addr_street IS NULL AND addr_district IS NULL AND addr_postal_code IS NULL)
      OR (addr_building_number IS NOT NULL AND addr_street IS NOT NULL
          AND addr_district IS NOT NULL AND addr_postal_code IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A registration that belongs to an organization was submitted by somebody, at
-- a moment. The pre-workspace intake rows 0000 allowed carry neither.
DO $$ BEGIN
  ALTER TABLE "garage_applications" ADD CONSTRAINT "garage_applications_submitted_check"
    CHECK (org_id IS NULL OR (submitted_at IS NOT NULL AND legal_entity_type IS NOT NULL));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- RLS, in the wrapped call form 0078 settled and 0086 applied to every policy:
-- each app_*() is a scalar subquery so PostgreSQL evaluates it once per
-- statement (tests/rls-initplan.test.ts).
--
-- The table had no RLS at all, because nothing read it. Now a tenant reads and
-- writes its own registration, so it needs the standard set. There is no
-- `branch_id` and therefore no `r_branch`: a legal identity belongs to the
-- organization, not to one of its sites.
--
-- A pre-workspace row (`org_id IS NULL`) is visible to the platform only —
-- `org_id = app_org()` is NULL, which admits no row — which is the right
-- answer for an intake form filled in by somebody who has no workspace yet.
ALTER TABLE "garage_applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "garage_applications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "garage_applications" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- A customer-portal login is not a party to its workshop's registration.
CREATE POLICY r_self ON "garage_applications" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
-- Neither is a supplier.
CREATE POLICY r_external ON "garage_applications" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER garage_applications_bump_version BEFORE UPDATE ON "garage_applications"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

/* ─────────────────────────────── 2. the national address of a location ──── */

-- Locations are branches. These are the parts of a national address a branch
-- row had nowhere to put; `address`, `city`, `phone` and the map pin (0053)
-- stay exactly as they are and keep their meaning.
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_building_number" varchar(4);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_street" varchar(120);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_secondary_number" varchar(4);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_district" varchar(120);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_postal_code" varchar(5);
--> statement-breakpoint
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "addr_short_address" varchar(8);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "branches" ADD CONSTRAINT "branches_address_check"
    CHECK (
      (addr_building_number IS NULL AND addr_street IS NULL AND addr_district IS NULL AND addr_postal_code IS NULL)
      OR (addr_building_number IS NOT NULL AND addr_street IS NOT NULL
          AND addr_district IS NOT NULL AND addr_postal_code IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

/* ─────────────────────────────── 3. activities ──────────────────────────── */

-- What the organization declares it does. One row per activity, because an
-- organization has several and a list in a JSON column cannot be joined,
-- counted or constrained.
--
-- `activity_code` is deliberately unconstrained text rather than a CHECK
-- naming today's seven: the catalogue is `BUSINESS_ACTIVITIES` in the
-- contract, which a later task extends by adding a key, and a CHECK naming
-- seven would refuse the eighth. The route refuses a code the catalogue does
-- not list, which is the same rule enforced where it can be kept current.
CREATE TABLE IF NOT EXISTS "organization_activities" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"application_id" varchar(26) NOT NULL,
	"activity_code" varchar(48) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_activities" ADD CONSTRAINT "organization_activities_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_activities" ADD CONSTRAINT "organization_activities_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_activities_org_idx"
  ON "organization_activities" ("org_id","application_id");
--> statement-breakpoint
-- An activity is declared once per registration. Declaring it twice is a
-- client resubmitting, not two activities.
CREATE UNIQUE INDEX IF NOT EXISTS "organization_activities_key"
  ON "organization_activities" ("application_id","activity_code") WHERE "deleted_at" IS NULL;
--> statement-breakpoint

/* ─────────────────────────────── 4. licences ────────────────────────────── */

-- A licence the organization holds, as it reported it. Recording one is not a
-- claim that anybody checked it: that is the `industry_licence` state's
-- business, and a person decides it.
CREATE TABLE IF NOT EXISTS "organization_licences" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"application_id" varchar(26) NOT NULL,
	"authority" varchar(160) NOT NULL,
	"licence_type" varchar(120) NOT NULL,
	"number" varchar(60) NOT NULL,
	"issued_on" date,
	"expires_on" date,
	"standing" varchar(16),
	"evidence_ref" varchar(300),
	"activity_code" varchar(48)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_licences_org_idx"
  ON "organization_licences" ("org_id","application_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_licences_expiry_idx"
  ON "organization_licences" ("org_id","expires_on");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_standing_check"
    CHECK (standing IS NULL OR standing IN ('active','expired','suspended','cancelled'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_licences" ADD CONSTRAINT "organization_licences_dates_check"
    CHECK (issued_on IS NULL OR expires_on IS NULL OR issued_on <= expires_on);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

/* ─────────────────────────────── 5. the authorized representative ──────── */

-- Who acts for the organization, and on what authority.
--
-- `admin_permissions` is what the organization says this person may
-- administer — permission module ids, the `RBAC.md` vocabulary. Recording it
-- does **not** grant it: a grant is a `users` row and a role. The two are kept
-- apart on purpose, so "who the organization says may act" and "who the system
-- lets act" can be compared rather than conflated.
--
-- `identity_number` is personal data. It is stored because the operator
-- deciding `representative` has to be able to match it to the document in
-- front of them, and the API returns only its last four characters.
CREATE TABLE IF NOT EXISTS "organization_representatives" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"application_id" varchar(26) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"identity_type" varchar(16) NOT NULL,
	"identity_number" varchar(40) NOT NULL,
	"position" varchar(120) NOT NULL,
	"authorization" varchar(32) NOT NULL,
	"authorization_ref" varchar(300),
	"authorization_expires_on" date,
	"phone" varchar(32) NOT NULL,
	"email" varchar(254),
	"admin_permissions" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_representatives_org_idx"
  ON "organization_representatives" ("org_id","application_id");
--> statement-breakpoint
-- One representative per registration: the person the organization authorizes
-- to act for it. A second one is a second registration's business, or a
-- replacement of this one.
CREATE UNIQUE INDEX IF NOT EXISTS "organization_representatives_key"
  ON "organization_representatives" ("application_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_identity_type_check"
    CHECK (identity_type IN ('national_id','iqama','passport'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_authorization_check"
    CHECK ("authorization" IN ('cr_manager','power_of_attorney','board_resolution','delegation_letter'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Everything but the CR naming them as manager is a document, and a document
-- nobody can find is not evidence.
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_evidence_check"
    CHECK ("authorization" = 'cr_manager' OR authorization_ref IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_representatives" ADD CONSTRAINT "organization_representatives_permissions_check"
    CHECK (jsonb_typeof(admin_permissions) = 'array');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint

/* ──────── 5b. row-level security on the registration's three child tables ── */

-- The same policy set every tenant-owned table here carries, in the wrapped
-- call form (0078/0086): `p_tenant` permissive on the organization, `r_branch`
-- restrictive (these rows keep `branch_id` null — a legal identity belongs to
-- the organization, and the standard policy admits a null branch so a
-- branch-scoped manager still reads its own), and `r_self` / `r_external`
-- denying the customer-portal and supplier scopes outright: neither is a party
-- to its workshop's registration.
--
-- Written as a loop over the three tables because the three policy sets are
-- identical, and three hand-copied blocks are how one of them ends up subtly
-- different (0085 exists because five tables each copied 0037 and all five
-- missed `r_external`).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['organization_activities','organization_licences','organization_representatives']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($f$
      CREATE POLICY p_tenant ON %I AS PERMISSIVE FOR ALL
        USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
        WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
    $f$, t);
    EXECUTE format($f$
      CREATE POLICY r_branch ON %I AS RESTRICTIVE FOR ALL
        USING (
          (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
          OR branch_id IS NULL
          OR branch_id = (SELECT app_branch())
        )
        WITH CHECK (
          (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
          OR branch_id IS NULL
          OR branch_id = (SELECT app_branch())
        )
    $f$, t);
    EXECUTE format($f$
      CREATE POLICY r_self ON %I AS RESTRICTIVE FOR ALL
        USING ((SELECT app_scope()) <> 'self')
        WITH CHECK ((SELECT app_scope()) <> 'self')
    $f$, t);
    EXECUTE format($f$
      CREATE POLICY r_external ON %I AS RESTRICTIVE FOR ALL
        USING ((SELECT app_scope()) <> 'external')
        WITH CHECK ((SELECT app_scope()) <> 'external')
    $f$, t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION bump_version()',
      t || '_bump_version', t);
  END LOOP;
END $$;
--> statement-breakpoint

/* ─────────────────────────────── 6. the six verification states ─────────── */

CREATE TABLE IF NOT EXISTS "organization_verification_states" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"application_id" varchar(26) NOT NULL,
	"state" varchar(24) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"reason" text,
	"decided_by" varchar(26),
	"decided_by_name" varchar(200),
	"decided_at" timestamp with time zone,
	"source" varchar(16)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_application_id_fk"
    FOREIGN KEY ("application_id") REFERENCES "public"."garage_applications"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_verification_states_org_idx"
  ON "organization_verification_states" ("org_id","application_id");
--> statement-breakpoint
-- The platform's queue reads by state and status across tenants.
CREATE INDEX IF NOT EXISTS "organization_verification_states_queue_idx"
  ON "organization_verification_states" ("state","status");
--> statement-breakpoint
-- One row per state per registration. Six rows, six answers, and no way to
-- write a seventh or a second answer to the same question.
CREATE UNIQUE INDEX IF NOT EXISTS "organization_verification_states_key"
  ON "organization_verification_states" ("application_id","state") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_state_check"
    CHECK (state IN ('submitted_info','legal_registration','tax','representative','industry_licence','platform_approval'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_status_check"
    CHECK (status IN ('pending','in_review','verified','rejected'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_source_check"
    CHECK (source IS NULL OR source IN ('manual','gov_api'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A decided state says who decided it and when. A `verified` row with no
-- decider is exactly the row nobody can defend later — the same rule
-- `vehicle_driver_documents` applies to a manual verification.
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_decided_check"
    CHECK (
      status = 'pending'
      OR (decided_by IS NOT NULL AND decided_at IS NOT NULL AND source IS NOT NULL)
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Verifying or rejecting needs a reason; putting a state back in the queue
-- does not. `verificationDecision` enforces the same rule in the contract, so
-- the refusal is a 400 before it is ever a constraint violation.
DO $$ BEGIN
  ALTER TABLE "organization_verification_states" ADD CONSTRAINT "organization_verification_states_reason_check"
    CHECK (status NOT IN ('verified','rejected') OR btrim(coalesce(reason, '')) <> '');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "organization_verification_states" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "organization_verification_states" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- A tenant reads its own verification progress: it has to be able to see what
-- is outstanding and why something is blocked. The writes it may make are
-- narrowed by the trigger below, not by this policy — the policy is what lets
-- it create its own `pending` rows when it submits.
CREATE POLICY p_tenant ON "organization_verification_states" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
-- `branch_id` stays null — verification belongs to the organization — and the
-- standard policy admits a null branch, so a branch-scoped manager can still
-- read what their own workshop stands at.
CREATE POLICY r_branch ON "organization_verification_states" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "organization_verification_states" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "organization_verification_states" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER organization_verification_states_bump_version
  BEFORE UPDATE ON "organization_verification_states"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- **A tenant cannot verify itself.** This is 0036's rule for
-- `organizations.status`, applied to the column that decides what a tenant may
-- trade: the policy above lets the tenant write its own rows (it must, to
-- submit), so the refusal has to live in a trigger rather than in a hope that
-- no future route does it.
--
-- An INSERT at `pending` is submitting, and any scope may do it. Anything else
-- — a status on insert, any update, any delete — is the platform's. The
-- authentication plane (`app.scope = 'platform'`) covers the seed and the
-- platform routes; nothing else can reach it.
CREATE OR REPLACE FUNCTION organization_verification_is_platform_only() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF app_scope() = 'platform' THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a verification state is decided only by the platform'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS organization_verification_platform_only ON "organization_verification_states";
--> statement-breakpoint
CREATE TRIGGER organization_verification_platform_only
  BEFORE INSERT OR UPDATE OR DELETE ON "organization_verification_states"
  FOR EACH ROW EXECUTE FUNCTION organization_verification_is_platform_only();
--> statement-breakpoint

/* ─────────────────────────────── 7. the industry forms ──────────────────── */

-- The registration form, per industry, as configuration.
--
-- Platform-owned, like `plans` (0098) and `saas_plans` (0088): no `org_id`, no
-- tenant columns. Readable by every internal scope — the screen has to render
-- the form it is being asked to fill in — and writable only under the platform
-- scope.
--
-- **Adding an industry is a row here.** Nothing in the server or the screen
-- enumerates the four seeded below: the screen renders whatever sections it is
-- handed, and the server validates the answers against the same definition
-- (`validateRegistrationAnswers`), so the two cannot disagree about what the
-- form asked. A fifth industry needs a row and its Arabic strings, not a
-- migration and not a deploy.
CREATE TABLE IF NOT EXISTS "registration_form_definitions" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"kind" varchar(16) NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"title" varchar(160) NOT NULL,
	"sections" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- One active definition per kind. A new version supersedes the old one by
-- deactivating it, so a registration that recorded `form_version` can still be
-- read against the form it answered.
CREATE UNIQUE INDEX IF NOT EXISTS "registration_form_definitions_active_kind_key"
  ON "registration_form_definitions" ("kind") WHERE "is_active" = true;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "registration_form_definitions_version_key"
  ON "registration_form_definitions" ("kind","version");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "registration_form_definitions" ADD CONSTRAINT "registration_form_definitions_kind_check"
    CHECK (kind IN ('garage','fleet','insurer','parts_store','supplier'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "registration_form_definitions" ADD CONSTRAINT "registration_form_definitions_sections_check"
    CHECK (jsonb_typeof(sections) = 'array' AND jsonb_array_length(sections) > 0);
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "registration_form_definitions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "registration_form_definitions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_read ON "registration_form_definitions" AS PERMISSIVE FOR SELECT
  USING (true);
--> statement-breakpoint
CREATE POLICY p_platform ON "registration_form_definitions" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform')
  WITH CHECK ((SELECT app_scope()) = 'platform');
--> statement-breakpoint
CREATE POLICY r_self ON "registration_form_definitions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "registration_form_definitions" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- The four industries the brief names. Every label is an English source string
-- the app translates at render, the same way `ORGANIZATION_KIND_META`'s labels
-- are; the Arabic lives in `app/src/data/ar-supplement.ts`.
--
-- The questions are the ones that decide what an industry may do here and are
-- not already columns: nothing asks again for a name, a CR number or an
-- address. Each is a question a human reviewer needs answered to decide a
-- verification state, and none of them invents a threshold or a fee.
--
-- The scope is raised for the seed the way 0029, 0034, 0047, 0061 and 0074
-- raise it for theirs. `registration_form_definitions` carries FORCE ROW LEVEL
-- SECURITY, which applies to the table owner too, and its only write policy is
-- `p_platform ... WITH CHECK ((SELECT app_scope()) = 'platform')`. Those
-- earlier migrations each reset the scope to '' when they are done, and
-- drizzle applies every pending migration in one transaction, so a
-- transaction-local setting from the connection does not survive to here: by
-- the time this file runs the scope is '' and the INSERT fails with "new row
-- violates row-level security policy". It has only ever succeeded on an admin
-- role holding BYPASSRLS or SUPERUSER — which the migration role deliberately
-- does not (scripts/migrate.ts), so a least-privilege owner could not
-- bootstrap a database at all. Reset to '' below, as the others do, so the
-- next migration starts where it expects to.
SELECT set_config('app.scope', 'platform', true);--> statement-breakpoint
INSERT INTO "registration_form_definitions" ("id", "kind", "version", "title", "sections", "is_active")
VALUES
  ('01JV501FRMGARAGE0000000001', 'garage', 1, 'Workshop registration',
   '[{"key":"operations","title":"Workshop operations","fields":[
       {"key":"bay_count","label":"Number of service bays","type":"number","required":true,"min":1,"max":500},
       {"key":"technician_count","label":"Number of technicians","type":"number","required":true,"min":0,"max":5000},
       {"key":"municipality_licence_number","label":"Municipality licence number","type":"text","required":false,"maxLength":60},
       {"key":"civil_defence_certificate","label":"Civil defence certificate held","type":"boolean","required":true},
       {"key":"environmental_permit_number","label":"Environmental permit number (paint and bodywork)","type":"text","required":false,"maxLength":60,"help":"Required before bodywork and paint can be reviewed."}
     ]}]'::jsonb, true),
  ('01JV501FRMPARTS00000000002', 'parts_store', 1, 'Parts business registration',
   '[{"key":"trade","title":"Parts trade","fields":[
       {"key":"warehouse_count","label":"Number of warehouses","type":"number","required":true,"min":0,"max":500},
       {"key":"sells_genuine_parts","label":"Sells genuine manufacturer parts","type":"boolean","required":true},
       {"key":"import_licence_number","label":"Import licence number","type":"text","required":false,"maxLength":60,"help":"Required before parts import and distribution can be reviewed."},
       {"key":"saso_certificate_ref","label":"SASO conformity certificate reference","type":"text","required":false,"maxLength":60}
     ]}]'::jsonb, true),
  ('01JV501FRMNSRER00000000003', 'insurer', 1, 'Insurance company registration',
   '[{"key":"authority","title":"Supervision","fields":[
       {"key":"supervisory_licence_number","label":"Insurance supervisory licence number","type":"text","required":true,"maxLength":60},
       {"key":"licence_expires_on","label":"Licence expiry date","type":"date","required":true},
       {"key":"lines_of_business","label":"Motor lines written","type":"select","required":true,"options":[
          {"value":"comprehensive","label":"Comprehensive"},
          {"value":"third_party","label":"Third party liability"},
          {"value":"both","label":"Both"}]},
       {"key":"claims_contact_email","label":"Claims department email","type":"text","required":true,"maxLength":254}
     ]}]'::jsonb, true),
  ('01JV501FRMFEET000000000004', 'fleet', 1, 'Fleet operator registration',
   '[{"key":"fleet","title":"Fleet","fields":[
       {"key":"vehicle_count","label":"Number of vehicles operated","type":"number","required":true,"min":1,"max":100000},
       {"key":"operates_heavy_vehicles","label":"Operates heavy vehicles","type":"boolean","required":true},
       {"key":"transport_authority_permit","label":"Transport authority permit number","type":"text","required":false,"maxLength":60,"help":"Required before vehicle leasing can be reviewed."},
       {"key":"operating_cities","label":"Cities operated in","type":"text","required":true,"maxLength":300}
     ]}]'::jsonb, true)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
