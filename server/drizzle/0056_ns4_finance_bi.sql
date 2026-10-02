-- NS4: Finance, Reporting & BI tables
-- 11 tables for budget, capital, cash-flow, loss, profit, heatmaps,
-- BI insights, BI dashboard, KPI, portal activity, procurement reports.

-- ─── budgets ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "budgets" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "department"        varchar(200)  NOT NULL,
  "category"          varchar(200)  NOT NULL,
  "fiscal_year"       integer       NOT NULL,
  "period"            varchar(40)   NOT NULL,
  "planned_halalas"   bigint        NOT NULL DEFAULT 0,
  "actual_halalas"    bigint        NOT NULL DEFAULT 0,
  "status"            varchar(20)   NOT NULL DEFAULT 'draft'
                        CHECK ("status" IN ('draft','approved','closed')),
  "notes"             text
);--> statement-breakpoint

CREATE INDEX "budgets_org_idx" ON "budgets" ("org_id","branch_id","fiscal_year");--> statement-breakpoint

ALTER TABLE "budgets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "budgets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "budgets" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "budgets" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "budgets" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "budgets_bump_version" BEFORE UPDATE ON "budgets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── capital_assets ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "capital_assets" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "code"                    varchar(32)   NOT NULL,
  "name"                    varchar(200)  NOT NULL,
  "category"                varchar(200)  NOT NULL,
  "acquisition_date"        date,
  "acquisition_cost_halalas" bigint       NOT NULL DEFAULT 0,
  "current_value_halalas"   bigint        NOT NULL DEFAULT 0,
  "depreciation_method"     varchar(40)   NOT NULL DEFAULT 'straight_line'
                              CHECK ("depreciation_method" IN ('straight_line','declining_balance','units_of_production')),
  "useful_life_months"      integer       NOT NULL DEFAULT 60,
  "status"                  varchar(20)   NOT NULL DEFAULT 'active'
                              CHECK ("status" IN ('active','disposed','under_review')),
  "notes"                   text
);--> statement-breakpoint

CREATE INDEX "capital_assets_org_idx" ON "capital_assets" ("org_id","branch_id","status");--> statement-breakpoint

ALTER TABLE "capital_assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "capital_assets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "capital_assets" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "capital_assets" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "capital_assets" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "capital_assets_bump_version" BEFORE UPDATE ON "capital_assets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── cash_flow_entries ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "cash_flow_entries" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "activity_type"     varchar(20)   NOT NULL
                        CHECK ("activity_type" IN ('operating','investing','financing')),
  "category"          varchar(200)  NOT NULL,
  "amount_halalas"    bigint        NOT NULL DEFAULT 0,
  "entry_date"        date          NOT NULL DEFAULT CURRENT_DATE,
  "description"       varchar(500),
  "reference"         varchar(200),
  "notes"             text
);--> statement-breakpoint

CREATE INDEX "cash_flow_entries_org_idx" ON "cash_flow_entries" ("org_id","branch_id","entry_date");--> statement-breakpoint

ALTER TABLE "cash_flow_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cash_flow_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "cash_flow_entries" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "cash_flow_entries" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "cash_flow_entries" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "cash_flow_entries_bump_version" BEFORE UPDATE ON "cash_flow_entries"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── loss_entries ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "loss_entries" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "account_name"      varchar(200)  NOT NULL,
  "category"          varchar(200)  NOT NULL,
  "amount_halalas"    bigint        NOT NULL DEFAULT 0,
  "loss_date"         date          NOT NULL DEFAULT CURRENT_DATE,
  "description"       varchar(500),
  "status"            varchar(20)   NOT NULL DEFAULT 'pending'
                        CHECK ("status" IN ('pending','confirmed','reversed')),
  "notes"             text
);--> statement-breakpoint

CREATE INDEX "loss_entries_org_idx" ON "loss_entries" ("org_id","branch_id","status");--> statement-breakpoint

ALTER TABLE "loss_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "loss_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "loss_entries" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "loss_entries" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "loss_entries" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "loss_entries_bump_version" BEFORE UPDATE ON "loss_entries"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── profit_reports ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "profit_reports" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "period"              varchar(40)     NOT NULL,
  "period_type"         varchar(20)     NOT NULL
                          CHECK ("period_type" IN ('monthly','quarterly','yearly')),
  "revenue_halalas"     bigint          NOT NULL DEFAULT 0,
  "cogs_halalas"        bigint          NOT NULL DEFAULT 0,
  "gross_profit_halalas" bigint         NOT NULL DEFAULT 0,
  "opex_halalas"        bigint          NOT NULL DEFAULT 0,
  "net_profit_halalas"  bigint          NOT NULL DEFAULT 0,
  "margin_pct"          numeric(5,2),
  "notes"               text
);--> statement-breakpoint

CREATE INDEX "profit_reports_org_idx" ON "profit_reports" ("org_id","branch_id","period_type");--> statement-breakpoint

ALTER TABLE "profit_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "profit_reports" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "profit_reports" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "profit_reports" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "profit_reports" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "profit_reports_bump_version" BEFORE UPDATE ON "profit_reports"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── business_heatmap_cells ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "business_heatmap_cells" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "metric"        varchar(200)    NOT NULL,
  "dimension_x"   varchar(200)    NOT NULL,
  "dimension_y"   varchar(200)    NOT NULL,
  "cell_value"    numeric(12,3)   NOT NULL DEFAULT 0,
  "period"        varchar(40)     NOT NULL,
  "notes"         text
);--> statement-breakpoint

CREATE INDEX "business_heatmap_cells_org_idx" ON "business_heatmap_cells" ("org_id","branch_id","metric");--> statement-breakpoint

ALTER TABLE "business_heatmap_cells" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "business_heatmap_cells" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "business_heatmap_cells" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "business_heatmap_cells" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "business_heatmap_cells" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "business_heatmap_cells_bump_version" BEFORE UPDATE ON "business_heatmap_cells"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── bi_insights ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "bi_insights" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "category"      varchar(200)    NOT NULL,
  "title"         varchar(300)    NOT NULL,
  "metric_value"  numeric(12,3),
  "metric_unit"   varchar(40),
  "trend"         varchar(20)     NOT NULL DEFAULT 'stable'
                    CHECK ("trend" IN ('up','down','stable','unknown')),
  "period"        varchar(40)     NOT NULL,
  "notes"         text
);--> statement-breakpoint

CREATE INDEX "bi_insights_org_idx" ON "bi_insights" ("org_id","branch_id","category");--> statement-breakpoint

ALTER TABLE "bi_insights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bi_insights" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "bi_insights" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "bi_insights" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "bi_insights" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "bi_insights_bump_version" BEFORE UPDATE ON "bi_insights"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── bi_dashboard_widgets ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "bi_dashboard_widgets" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "widget_type"   varchar(20)     NOT NULL DEFAULT 'metric'
                    CHECK ("widget_type" IN ('metric','chart','table','gauge')),
  "title"         varchar(300)    NOT NULL,
  "metric_value"  numeric(12,3),
  "metric_unit"   varchar(40),
  "config"        jsonb           DEFAULT '{}'::jsonb,
  "position"      integer         NOT NULL DEFAULT 0,
  "notes"         text
);--> statement-breakpoint

CREATE INDEX "bi_dashboard_widgets_org_idx" ON "bi_dashboard_widgets" ("org_id","branch_id","widget_type");--> statement-breakpoint

ALTER TABLE "bi_dashboard_widgets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bi_dashboard_widgets" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "bi_dashboard_widgets" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "bi_dashboard_widgets" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "bi_dashboard_widgets" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "bi_dashboard_widgets_bump_version" BEFORE UPDATE ON "bi_dashboard_widgets"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── kpi_snapshots ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "kpi_snapshots" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "kpi_name"      varchar(200)    NOT NULL,
  "category"      varchar(200)    NOT NULL,
  "target_value"  numeric(12,3)   NOT NULL DEFAULT 0,
  "actual_value"  numeric(12,3)   NOT NULL DEFAULT 0,
  "unit"          varchar(40)     NOT NULL DEFAULT '%',
  "period"        varchar(40)     NOT NULL,
  "status"        varchar(20)     NOT NULL DEFAULT 'on_track'
                    CHECK ("status" IN ('on_track','at_risk','behind','exceeded')),
  "trend"         varchar(20)     NOT NULL DEFAULT 'stable'
                    CHECK ("trend" IN ('up','down','stable','unknown')),
  "notes"         text
);--> statement-breakpoint

CREATE INDEX "kpi_snapshots_org_idx" ON "kpi_snapshots" ("org_id","branch_id","category");--> statement-breakpoint

ALTER TABLE "kpi_snapshots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kpi_snapshots" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "kpi_snapshots" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "kpi_snapshots" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "kpi_snapshots" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "kpi_snapshots_bump_version" BEFORE UPDATE ON "kpi_snapshots"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── portal_activities ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "portal_activities" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "portal"        varchar(100)  NOT NULL,
  "action"        varchar(200)  NOT NULL,
  "entity_type"   varchar(100),
  "entity_id"     varchar(26),
  "entity_label"  varchar(300),
  "actor_name"    varchar(200)  NOT NULL,
  "description"   varchar(500),
  "notes"         text
);--> statement-breakpoint

CREATE INDEX "portal_activities_org_idx" ON "portal_activities" ("org_id","branch_id","portal");--> statement-breakpoint

ALTER TABLE "portal_activities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_activities" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "portal_activities" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "portal_activities" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "portal_activities" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "portal_activities_bump_version" BEFORE UPDATE ON "portal_activities"
  FOR EACH ROW EXECUTE FUNCTION bump_version();--> statement-breakpoint

-- ─── procurement_reports ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "procurement_reports" (
  "id"          varchar(26)   PRIMARY KEY,
  "org_id"      varchar(26)   NOT NULL REFERENCES "organizations"("id"),
  "branch_id"   varchar(26),
  "created_at"  timestamptz   DEFAULT now() NOT NULL,
  "updated_at"  timestamptz   DEFAULT now() NOT NULL,
  "created_by"  varchar(26),
  "updated_by"  varchar(26),
  "deleted_at"  timestamptz,
  "version"     integer       DEFAULT 1 NOT NULL,

  "report_type"       varchar(20)     NOT NULL
                        CHECK ("report_type" IN ('spend','supplier','compliance','performance')),
  "period"            varchar(40)     NOT NULL,
  "metric_name"       varchar(200)    NOT NULL,
  "metric_value"      numeric(12,3)   NOT NULL DEFAULT 0,
  "metric_unit"       varchar(40),
  "comparison_value"  numeric(12,3),
  "notes"             text
);--> statement-breakpoint

CREATE INDEX "procurement_reports_org_idx" ON "procurement_reports" ("org_id","branch_id","report_type");--> statement-breakpoint

ALTER TABLE "procurement_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "procurement_reports" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "p_tenant" ON "procurement_reports" AS PERMISSIVE FOR ALL
  USING ("org_id" = current_setting('app.org_id', true))
  WITH CHECK ("org_id" = current_setting('app.org_id', true));--> statement-breakpoint
CREATE POLICY "r_branch" ON "procurement_reports" AS RESTRICTIVE FOR ALL
  USING (
    "branch_id" IS NULL
    OR "branch_id" = current_setting('app.branch_id', true)
    OR current_setting('app.branch_id', true) = ''
  );--> statement-breakpoint
CREATE POLICY "r_self" ON "procurement_reports" AS RESTRICTIVE FOR SELECT
  USING (
    "deleted_at" IS NULL
    OR "created_by" = current_setting('app.user_id', true)
  );--> statement-breakpoint
CREATE TRIGGER "procurement_reports_bump_version" BEFORE UPDATE ON "procurement_reports"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
