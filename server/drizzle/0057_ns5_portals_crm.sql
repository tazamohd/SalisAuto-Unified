-- NS5: Customer, Portal, CRM, Workshop, Compliance
-- 12 tables for F-112, F-115, F-116, F-011, F-188, F-045, F-101, F-094, F-093, F-098, F-182, F-187
--
-- Ids are ULID `varchar(26)`, not uuid: every tenant key in this system is a
-- ULID (`schema.ts` `tenant`), and `organizations.id`/`branches.id` are
-- `varchar(26)`. An earlier draft of this file used `uuid` + `REFERENCES
-- orgs(id)`; a fresh migrate died at the first FK because `orgs` never existed
-- and a uuid cannot reference a varchar PK anyway.
--
-- RLS follows 0020/0052: FORCE, `p_tenant` on `app_org()`, `r_branch`, flat
-- `r_self`. The previous policies read `app.current_org::uuid`, a setting the
-- API never sets — fail-closed to an empty set for every principal.

CREATE TABLE IF NOT EXISTS "client_profiles" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "customer_id" varchar(100) NOT NULL,
  "full_name" varchar(200) NOT NULL,
  "email" varchar(200),
  "phone" varchar(40),
  "vehicle_count" integer DEFAULT 0 NOT NULL,
  "member_since" varchar(40),
  "preferred_language" varchar(10) DEFAULT 'ar' NOT NULL,
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "client_profiles_org_idx" ON "client_profiles" ("org_id","branch_id","customer_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "client_reminders" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "customer_id" varchar(100) NOT NULL,
  "title" varchar(200) NOT NULL,
  "message" text NOT NULL,
  "reminder_date" varchar(40) NOT NULL,
  "channel" varchar(20) DEFAULT 'sms' NOT NULL,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "notes" text,
  CONSTRAINT "client_reminders_channel_known" CHECK (channel IN ('sms','email','push','whatsapp')),
  CONSTRAINT "client_reminders_status_known" CHECK (status IN ('pending','sent','cancelled'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "client_reminders_org_idx" ON "client_reminders" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "client_review_chat" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "customer_id" varchar(100) NOT NULL,
  "job_card_id" varchar(100),
  "rating" integer,
  "comment" text NOT NULL,
  "status" varchar(20) DEFAULT 'open' NOT NULL,
  "replied_by" varchar(200),
  "notes" text,
  CONSTRAINT "client_review_chat_rating_range" CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  CONSTRAINT "client_review_chat_status_known" CHECK (status IN ('open','resolved','flagged'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "client_review_chat_org_idx" ON "client_review_chat" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "customer_ltv" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "customer_id" varchar(100) NOT NULL,
  "customer_name" varchar(200) NOT NULL,
  "total_revenue_halalas" bigint DEFAULT 0 NOT NULL,
  "visit_count" integer DEFAULT 0 NOT NULL,
  "avg_ticket_halalas" bigint DEFAULT 0 NOT NULL,
  "first_visit" varchar(40),
  "last_visit" varchar(40),
  "ltv_segment" varchar(20) DEFAULT 'low' NOT NULL,
  "churn_risk" varchar(20) DEFAULT 'none' NOT NULL,
  "notes" text,
  CONSTRAINT "customer_ltv_segment_known" CHECK (ltv_segment IN ('high','medium','low')),
  CONSTRAINT "customer_ltv_churn_known" CHECK (churn_risk IN ('high','medium','low','none'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customer_ltv_org_idx" ON "customer_ltv" ("org_id","branch_id","ltv_segment");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "iso_quality" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "standard_code" varchar(40) NOT NULL,
  "title" varchar(200) NOT NULL,
  "category" varchar(200) NOT NULL,
  "status" varchar(20) DEFAULT 'pending_audit' NOT NULL,
  "last_audit_date" varchar(40),
  "next_audit_date" varchar(40),
  "owner" varchar(200) NOT NULL,
  "notes" text,
  CONSTRAINT "iso_quality_status_known" CHECK (status IN ('compliant','non_compliant','in_progress','pending_audit'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "iso_quality_org_idx" ON "iso_quality" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "quality_control" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "job_card_id" varchar(100),
  "inspection_type" varchar(200) NOT NULL,
  "inspector" varchar(200) NOT NULL,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "defects_found" integer DEFAULT 0 NOT NULL,
  "checked_at" varchar(40) NOT NULL,
  "notes" text,
  CONSTRAINT "quality_control_status_known" CHECK (status IN ('passed','failed','pending','rework'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quality_control_org_idx" ON "quality_control" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "technician_performance" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "technician_id" varchar(100) NOT NULL,
  "technician_name" varchar(200) NOT NULL,
  "period" varchar(40) NOT NULL,
  "jobs_completed" integer DEFAULT 0 NOT NULL,
  "avg_completion_minutes" integer DEFAULT 0 NOT NULL,
  "rework_rate" numeric(12,3) DEFAULT 0 NOT NULL,
  "customer_rating" numeric(12,3),
  "utilization_pct" numeric(12,3),
  "notes" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "technician_performance_org_idx" ON "technician_performance" ("org_id","branch_id","technician_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "technician_docs" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "technician_id" varchar(100),
  "title" varchar(200) NOT NULL,
  "category" varchar(200) NOT NULL,
  "document_url" text,
  "version_label" varchar(40) DEFAULT '1.0' NOT NULL,
  "status" varchar(20) DEFAULT 'draft' NOT NULL,
  "notes" text,
  CONSTRAINT "technician_docs_status_known" CHECK (status IN ('current','archived','draft'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "technician_docs_org_idx" ON "technician_docs" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "technician_parts" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "technician_id" varchar(100) NOT NULL,
  "part_number" varchar(100) NOT NULL,
  "part_name" varchar(200) NOT NULL,
  "quantity_requested" integer DEFAULT 0 NOT NULL,
  "quantity_issued" integer DEFAULT 0 NOT NULL,
  "status" varchar(20) DEFAULT 'requested' NOT NULL,
  "job_card_id" varchar(100),
  "notes" text,
  CONSTRAINT "technician_parts_status_known" CHECK (status IN ('requested','issued','returned','consumed'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "technician_parts_org_idx" ON "technician_parts" ("org_id","branch_id","technician_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "technician_software" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "tool_name" varchar(200) NOT NULL,
  "tool_version" varchar(40) NOT NULL,
  "category" varchar(200) NOT NULL,
  "license_status" varchar(20) DEFAULT 'active' NOT NULL,
  "device_count" integer DEFAULT 0 NOT NULL,
  "notes" text,
  CONSTRAINT "technician_software_license_known" CHECK (license_status IN ('active','expired','trial'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "technician_software_org_idx" ON "technician_software" ("org_id","branch_id","license_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "compliance_management" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "regulation" varchar(200) NOT NULL,
  "requirement" varchar(500) NOT NULL,
  "category" varchar(200) NOT NULL,
  "status" varchar(20) DEFAULT 'in_progress' NOT NULL,
  "owner" varchar(200) NOT NULL,
  "due_date" varchar(40),
  "evidence_url" text,
  "notes" text,
  CONSTRAINT "compliance_management_status_known" CHECK (status IN ('compliant','non_compliant','in_progress','not_applicable'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "compliance_management_org_idx" ON "compliance_management" ("org_id","branch_id","status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "environmental_compliance" (
  "id" varchar(26) PRIMARY KEY NOT NULL,
  "org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
  "branch_id" varchar(26),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "created_by" varchar(26),
  "updated_by" varchar(26),
  "deleted_at" timestamptz,
  "version" integer DEFAULT 1 NOT NULL,
  "regulation" varchar(200) NOT NULL,
  "category" varchar(200) NOT NULL,
  "metric" varchar(200),
  "metric_value" numeric(12,3),
  "metric_unit" varchar(40),
  "status" varchar(20) DEFAULT 'monitoring' NOT NULL,
  "last_inspection" varchar(40),
  "next_inspection" varchar(40),
  "notes" text,
  CONSTRAINT "environmental_compliance_status_known" CHECK (status IN ('compliant','non_compliant','monitoring'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "environmental_compliance_org_idx" ON "environmental_compliance" ("org_id","branch_id","status");
--> statement-breakpoint

-- ─────────────────────────────────────────────── RLS on all twelve tables

ALTER TABLE "client_profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "client_profiles" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "client_profiles" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "client_profiles" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "client_profiles" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER client_profiles_bump_version BEFORE UPDATE ON "client_profiles"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "client_reminders" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "client_reminders" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "client_reminders" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "client_reminders" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "client_reminders" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER client_reminders_bump_version BEFORE UPDATE ON "client_reminders"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "client_review_chat" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "client_review_chat" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "client_review_chat" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "client_review_chat" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "client_review_chat" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER client_review_chat_bump_version BEFORE UPDATE ON "client_review_chat"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "customer_ltv" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "customer_ltv" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "customer_ltv" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "customer_ltv" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "customer_ltv" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER customer_ltv_bump_version BEFORE UPDATE ON "customer_ltv"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "iso_quality" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "iso_quality" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "iso_quality" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "iso_quality" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "iso_quality" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER iso_quality_bump_version BEFORE UPDATE ON "iso_quality"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "quality_control" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "quality_control" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "quality_control" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "quality_control" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "quality_control" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER quality_control_bump_version BEFORE UPDATE ON "quality_control"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "technician_performance" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "technician_performance" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "technician_performance" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "technician_performance" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "technician_performance" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER technician_performance_bump_version BEFORE UPDATE ON "technician_performance"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "technician_docs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "technician_docs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "technician_docs" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "technician_docs" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "technician_docs" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER technician_docs_bump_version BEFORE UPDATE ON "technician_docs"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "technician_parts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "technician_parts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "technician_parts" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "technician_parts" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "technician_parts" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER technician_parts_bump_version BEFORE UPDATE ON "technician_parts"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "technician_software" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "technician_software" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "technician_software" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "technician_software" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "technician_software" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER technician_software_bump_version BEFORE UPDATE ON "technician_software"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "compliance_management" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "compliance_management" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "compliance_management" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "compliance_management" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "compliance_management" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER compliance_management_bump_version BEFORE UPDATE ON "compliance_management"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "environmental_compliance" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "environmental_compliance" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "environmental_compliance" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "environmental_compliance" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "environmental_compliance" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER environmental_compliance_bump_version BEFORE UPDATE ON "environmental_compliance"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
