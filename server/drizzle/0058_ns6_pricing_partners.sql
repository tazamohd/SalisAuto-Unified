-- NS6: advanced pricing, partners, workflow, and external integrations
-- 12 tenant-scoped tables with RLS
--
-- Same correction as 0054: ULID `varchar(26)` ids and tenant keys, FKs to
-- `organizations` (not a non-existent `orgs` table), RLS on `app_org()` /
-- `app_branch()` / `app_scope()` — the settings the API actually sets.

CREATE TABLE IF NOT EXISTS "contract_management" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "party_name" varchar(200) NOT NULL,
  "contract_type" varchar(40) DEFAULT 'service' NOT NULL,
  "start_date" varchar(40) NOT NULL,
  "end_date" varchar(40),
  "value_halalas" bigint DEFAULT 0 NOT NULL,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "renewal_date" varchar(40),
  "auto_renew" boolean DEFAULT false NOT NULL,
  "terms" text,
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contract_management_org_idx" ON "contract_management" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "dynamic_pricing" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "part_number" varchar(100) NOT NULL,
  "part_name" varchar(200) NOT NULL,
  "base_price_halalas" bigint DEFAULT 0 NOT NULL,
  "current_price_halalas" bigint DEFAULT 0 NOT NULL,
  "price_source" varchar(20) DEFAULT 'manual' NOT NULL,
  "trend" varchar(20) DEFAULT 'stable' NOT NULL,
  "margin_percent" numeric(5,2),
  "last_updated" varchar(40),
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dynamic_pricing_org_idx" ON "dynamic_pricing" ("org_id","branch_id","part_number");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "emerging_technologies" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "name" varchar(200) NOT NULL,
  "category" varchar(40) DEFAULT 'ev' NOT NULL,
  "maturity" varchar(40) DEFAULT 'research' NOT NULL,
  "relevance" varchar(20) DEFAULT 'medium' NOT NULL,
  "description" text,
  "impact_assessment" text,
  "adoption_target" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "emerging_technologies_org_idx" ON "emerging_technologies" ("org_id","branch_id","category");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "equipment_calibration" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "equipment_name" varchar(200) NOT NULL,
  "equipment_code" varchar(100) NOT NULL,
  "calibration_type" varchar(200),
  "last_calibration" varchar(40),
  "next_calibration" varchar(40),
  "calibrated_by" varchar(200),
  "certificate_number" varchar(100),
  "status" varchar(20) DEFAULT 'due' NOT NULL,
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "equipment_calibration_org_idx" ON "equipment_calibration" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "intelligent_price_optimizer" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "part_number" varchar(100) NOT NULL,
  "part_name" varchar(200) NOT NULL,
  "current_price_halalas" bigint DEFAULT 0 NOT NULL,
  "suggested_price_halalas" bigint DEFAULT 0 NOT NULL,
  "confidence" numeric(5,2),
  "reason" text,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "applied_at" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "intelligent_price_optimizer_org_idx" ON "intelligent_price_optimizer" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "next_gen_technologies" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "name" varchar(200) NOT NULL,
  "domain" varchar(40) DEFAULT 'diagnostics' NOT NULL,
  "readiness" varchar(40) DEFAULT 'concept' NOT NULL,
  "investment_halalas" bigint,
  "expected_roi" varchar(200),
  "timeline" varchar(200),
  "status" varchar(20) DEFAULT 'evaluating' NOT NULL,
  "description" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "next_gen_technologies_org_idx" ON "next_gen_technologies" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "partners_current_account" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "partner_name" varchar(200) NOT NULL,
  "partner_type" varchar(40) DEFAULT 'supplier' NOT NULL,
  "transaction_date" varchar(40) NOT NULL,
  "transaction_type" varchar(20) DEFAULT 'debit' NOT NULL,
  "amount_halalas" bigint DEFAULT 0 NOT NULL,
  "balance_halalas" bigint DEFAULT 0 NOT NULL,
  "reference" varchar(200),
  "description" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "partners_current_account_org_idx" ON "partners_current_account" ("org_id","branch_id","partner_type");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "parts_marketplace" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "listing_code" varchar(100) NOT NULL,
  "part_number" varchar(100) NOT NULL,
  "part_name" varchar(200) NOT NULL,
  "seller_name" varchar(200),
  "price_halalas" bigint DEFAULT 0 NOT NULL,
  "condition" varchar(20) DEFAULT 'new' NOT NULL,
  "quantity" integer DEFAULT 0 NOT NULL,
  "status" varchar(20) DEFAULT 'active' NOT NULL,
  "listed_at" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_marketplace_org_idx" ON "parts_marketplace" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "portal_communications" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "sender" varchar(200) NOT NULL,
  "recipient" varchar(200) NOT NULL,
  "channel" varchar(20) DEFAULT 'in_app' NOT NULL,
  "subject" varchar(400),
  "body" text,
  "status" varchar(20) DEFAULT 'sent' NOT NULL,
  "sent_at" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "portal_communications_org_idx" ON "portal_communications" ("org_id","branch_id","channel");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "safety_incidents" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "incident_date" varchar(40) NOT NULL,
  "location" varchar(200) NOT NULL,
  "incident_type" varchar(40) DEFAULT 'near_miss' NOT NULL,
  "severity" varchar(20) DEFAULT 'low' NOT NULL,
  "reported_by" varchar(200),
  "description" text,
  "root_cause" text,
  "corrective_action" text,
  "status" varchar(20) DEFAULT 'open' NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "safety_incidents_org_idx" ON "safety_incidents" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "workflow_builder" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "name" varchar(200) NOT NULL,
  "trigger" varchar(40) DEFAULT 'on_create' NOT NULL,
  "entity_type" varchar(200),
  "conditions" text,
  "actions" text,
  "status" varchar(20) DEFAULT 'draft' NOT NULL,
  "last_run" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workflow_builder_org_idx" ON "workflow_builder" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "parts_availability" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "part_number" varchar(100) NOT NULL,
  "part_name" varchar(200) NOT NULL,
  "current_stock" integer DEFAULT 0 NOT NULL,
  "reorder_level" integer DEFAULT 0 NOT NULL,
  "lead_time_days" integer,
  "supplier" varchar(200),
  "status" varchar(20) DEFAULT 'in_stock' NOT NULL,
  "last_checked" varchar(40)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_availability_org_idx" ON "parts_availability" ("org_id","branch_id","status");
--> statement-breakpoint

-- ─────────────────────────────────────────────── RLS on all twelve tables

ALTER TABLE "contract_management" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "contract_management" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "contract_management" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "contract_management" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "contract_management" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER contract_management_bump_version BEFORE UPDATE ON "contract_management"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "dynamic_pricing" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dynamic_pricing" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "dynamic_pricing" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "dynamic_pricing" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "dynamic_pricing" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER dynamic_pricing_bump_version BEFORE UPDATE ON "dynamic_pricing"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "emerging_technologies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "emerging_technologies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "emerging_technologies" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "emerging_technologies" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "emerging_technologies" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER emerging_technologies_bump_version BEFORE UPDATE ON "emerging_technologies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "equipment_calibration" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "equipment_calibration" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "equipment_calibration" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "equipment_calibration" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "equipment_calibration" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER equipment_calibration_bump_version BEFORE UPDATE ON "equipment_calibration"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "intelligent_price_optimizer" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "intelligent_price_optimizer" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "intelligent_price_optimizer" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "intelligent_price_optimizer" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "intelligent_price_optimizer" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER intelligent_price_optimizer_bump_version BEFORE UPDATE ON "intelligent_price_optimizer"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "next_gen_technologies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "next_gen_technologies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "next_gen_technologies" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "next_gen_technologies" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "next_gen_technologies" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER next_gen_technologies_bump_version BEFORE UPDATE ON "next_gen_technologies"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "partners_current_account" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "partners_current_account" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "partners_current_account" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "partners_current_account" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "partners_current_account" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER partners_current_account_bump_version BEFORE UPDATE ON "partners_current_account"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "parts_marketplace" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_marketplace" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_marketplace" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_marketplace" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "parts_marketplace" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER parts_marketplace_bump_version BEFORE UPDATE ON "parts_marketplace"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "portal_communications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "portal_communications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "portal_communications" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "portal_communications" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "portal_communications" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER portal_communications_bump_version BEFORE UPDATE ON "portal_communications"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "safety_incidents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "safety_incidents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "safety_incidents" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "safety_incidents" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "safety_incidents" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER safety_incidents_bump_version BEFORE UPDATE ON "safety_incidents"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "workflow_builder" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workflow_builder" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "workflow_builder" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "workflow_builder" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "workflow_builder" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER workflow_builder_bump_version BEFORE UPDATE ON "workflow_builder"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "parts_availability" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_availability" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_availability" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_availability" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "parts_availability" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER parts_availability_bump_version BEFORE UPDATE ON "parts_availability"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
