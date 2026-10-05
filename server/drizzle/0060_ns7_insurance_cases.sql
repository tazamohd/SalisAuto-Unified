-- NS7: Insurance case integration — incidents, case timeline, repair
-- authorisations, supplements, provider register.
--
-- Extends the existing insurance_policies / insurance_claims vertical rather
-- than forking a parallel application. One incident may involve multiple
-- vehicles, claimants, insurers and claims; each decision surface (facts,
-- damage, coverage, repair permit, work, parts, money) stays separate.
--
-- Money is bigint halalas. RLS follows 0020/0052/0057: FORCE, p_tenant on
-- app_org(), r_branch, r_self. ULID varchar(26) ids, FKs to organizations.

-- ── Incident ──────────────────────────────────────────────────────────────
-- Accident facts/liability live here, separately from any claim decision.
CREATE TABLE IF NOT EXISTS "insurance_incidents" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "incident_number" varchar(40) NOT NULL,
  "occurred_at" timestamptz NOT NULL,
  "location" varchar(300),
  "city" varchar(120),
  "description" text NOT NULL,
  "incident_type" varchar(32) DEFAULT 'collision' NOT NULL,
  "fault_status" varchar(24) DEFAULT 'unknown' NOT NULL,
  "report_source" varchar(24) DEFAULT 'manual' NOT NULL,
  "report_reference" varchar(80),
  "report_date" varchar(40),
  "customer_id" varchar(26),
  "notes" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_incidents_org_number_idx" ON "insurance_incidents" ("org_id","incident_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_incidents_org_idx" ON "insurance_incidents" ("org_id","branch_id","occurred_at");

-- ── Incident party (vehicle / claimant / driver on one incident) ──────────
CREATE TABLE IF NOT EXISTS "insurance_incident_parties" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "incident_id" varchar(26) NOT NULL REFERENCES "insurance_incidents"("id") ON DELETE RESTRICT,
  "party_role" varchar(24) NOT NULL,
  "vehicle_id" varchar(26),
  "vehicle_label" varchar(160),
  "driver_name" varchar(200),
  "driver_license" varchar(40),
  "claimant_name" varchar(200),
  "customer_id" varchar(26),
  "insurer_name" varchar(160),
  "policy_number" varchar(40),
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_incident_parties_incident_idx" ON "insurance_incident_parties" ("org_id","incident_id");

-- ── Case timeline event ───────────────────────────────────────────────────
-- Actor/source stamped server-side. Not a chat log: a case event is a
-- persisted transition or evidence step, replay-safe by (claim, type, ref).
CREATE TABLE IF NOT EXISTS "insurance_case_events" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "claim_id" varchar(26),
  "incident_id" varchar(26),
  "event_type" varchar(40) NOT NULL,
  "summary" text NOT NULL,
  "actor_role" varchar(40),
  "actor_label" varchar(120),
  "source" varchar(24) DEFAULT 'system' NOT NULL,
  "external_ref" varchar(120),
  "data" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_case_events_claim_idx" ON "insurance_case_events" ("org_id","claim_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_case_events_incident_idx" ON "insurance_case_events" ("org_id","incident_id","created_at");

-- ── Repair authorisation (insurer permit to repair) ───────────────────────
-- The insurer-funded repair normally continues through authorised work.
-- Cash settlement may precede repair; total loss bypasses it. This table is
-- the permit, not the claim and not the job card.
CREATE TABLE IF NOT EXISTS "insurance_repair_authorizations" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "authorization_number" varchar(40) NOT NULL,
  "claim_id" varchar(26) NOT NULL REFERENCES "insurance_claims"("id") ON DELETE RESTRICT,
  "job_card_id" varchar(26),
  "authorized_repairer" varchar(200),
  "scope_summary" text NOT NULL,
  "authorized_halalas" bigint DEFAULT 0 NOT NULL,
  "customer_contribution_halalas" bigint DEFAULT 0 NOT NULL,
  "status" varchar(24) DEFAULT 'authorized' NOT NULL,
  "authorized_at" timestamptz NOT NULL,
  "expires_at" timestamptz,
  "source" varchar(24) DEFAULT 'insurer' NOT NULL,
  "external_ref" varchar(120),
  "notes" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_repair_auth_org_number_idx" ON "insurance_repair_authorizations" ("org_id","authorization_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_repair_auth_claim_idx" ON "insurance_repair_authorizations" ("org_id","claim_id");

-- ── Supplement (hidden damage → revised authorisation) ────────────────────
CREATE TABLE IF NOT EXISTS "insurance_claim_supplements" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "supplement_number" varchar(40) NOT NULL,
  "claim_id" varchar(26) NOT NULL REFERENCES "insurance_claims"("id") ON DELETE RESTRICT,
  "authorization_id" varchar(26),
  "description" text NOT NULL,
  "amount_halalas" bigint DEFAULT 0 NOT NULL,
  "status" varchar(24) DEFAULT 'submitted' NOT NULL,
  "insurer_response" varchar(24),
  "responded_at" timestamptz,
  "responded_by" varchar(26),
  "response_notes" text,
  "evidence_refs" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_claim_suppl_org_number_idx" ON "insurance_claim_supplements" ("org_id","supplement_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "insurance_claim_suppl_claim_idx" ON "insurance_claim_supplements" ("org_id","claim_id");

-- ── Provider integration register ─────────────────────────────────────────
-- Delivery mode MANUAL/HANDOFF/API is separate from readiness
-- UNVERIFIED/BLOCKED/SANDBOX/LIVE. LIVE requires successful authorised
-- evidence; public service availability does not prove API access.
CREATE TABLE IF NOT EXISTS "insurance_providers" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "code" varchar(60) NOT NULL,
  "name" varchar(200) NOT NULL,
  "category" varchar(40) NOT NULL,
  "delivery_mode" varchar(16) DEFAULT 'MANUAL' NOT NULL,
  "readiness" varchar(16) DEFAULT 'UNVERIFIED' NOT NULL,
  "capabilities" text NOT NULL,
  "official_url" varchar(400),
  "evidence_date" varchar(40),
  "eligibility" text,
  "documentation" text,
  "fees" text,
  "data_permissions" text,
  "sandbox" text,
  "owner" varchar(120),
  "activation_blocker" text,
  "notes" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "insurance_providers_org_code_idx" ON "insurance_providers" ("org_id","code");

-- ── Claim column extensions ───────────────────────────────────────────────
-- Case answers: what happened (incident link + type), what is covered
-- (coverage_status), who acts next (next_action), verified amount
-- (customer_contribution + approved), closure requirements (closure_notes).
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "incident_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "incident_type" varchar(32) DEFAULT 'collision';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "fault_status" varchar(24) DEFAULT 'unknown';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "claimant_type" varchar(24) DEFAULT 'policyholder';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "report_source" varchar(24) DEFAULT 'manual';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "report_reference" varchar(80);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "liability_status" varchar(24) DEFAULT 'unknown';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "coverage_status" varchar(24) DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "total_loss_flag" boolean DEFAULT false;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "customer_contribution_halalas" bigint DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "next_action" varchar(240);
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "next_update_due" timestamptz;
--> statement-breakpoint
ALTER TABLE "insurance_claims" ADD COLUMN IF NOT EXISTS "closure_notes" text;

-- ── RLS on the new tables ─────────────────────────────────────────────────
ALTER TABLE "insurance_incidents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_incidents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_incidents" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_incidents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_incidents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_incidents_bump_version BEFORE UPDATE ON "insurance_incidents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "insurance_incident_parties" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_incident_parties" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_incident_parties" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_incident_parties" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_incident_parties" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_incident_parties_bump_version BEFORE UPDATE ON "insurance_incident_parties"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "insurance_case_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_case_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_case_events" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_case_events" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_case_events" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_case_events_bump_version BEFORE UPDATE ON "insurance_case_events"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "insurance_repair_authorizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_repair_authorizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_repair_authorizations" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_repair_authorizations" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_repair_authorizations" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_repair_auth_bump_version BEFORE UPDATE ON "insurance_repair_authorizations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "insurance_claim_supplements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_claim_supplements" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_claim_supplements" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_claim_supplements" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_claim_supplements" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_claim_suppl_bump_version BEFORE UPDATE ON "insurance_claim_supplements"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "insurance_providers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "insurance_providers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "insurance_providers" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "insurance_providers" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "insurance_providers" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER insurance_providers_bump_version BEFORE UPDATE ON "insurance_providers"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
