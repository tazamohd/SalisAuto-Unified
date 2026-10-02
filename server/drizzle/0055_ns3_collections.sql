-- NS3: reorder rules, shipments, parts-network quotes, purchase tasks.
-- Closes BLK-013 for screens F-060, F-056, F-083, F-087, F-088, F-080, F-070.
-- All tables tenant-owned; RLS, bump_version, partial live_idx on every one.

-- ─────────────────────────────────────────────────────────── reorder_rules
CREATE TABLE IF NOT EXISTS "reorder_rules" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"part_id" varchar(26) NOT NULL,
	"part_sku" varchar(64) NOT NULL,
	"part_name" varchar(200) NOT NULL,
	"reorder_at" integer NOT NULL,
	"order_qty" integer NOT NULL,
	"supplier_id" varchar(26),
	"supplier_name" varchar(200),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"notes" text,
	CONSTRAINT "reorder_rules_qty_positive" CHECK (order_qty > 0),
	CONSTRAINT "reorder_rules_threshold_non_negative" CHECK (reorder_at >= 0),
	CONSTRAINT "reorder_rules_status_known" CHECK (status IN ('active', 'paused', 'triggered'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reorder_rules_org_part_idx" ON "reorder_rules" ("org_id","part_id") WHERE deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reorder_rules_org_idx" ON "reorder_rules" ("org_id","branch_id","status");
--> statement-breakpoint

-- ──────────────────────────────────────────────────────────────── shipments
CREATE TABLE IF NOT EXISTS "shipments" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"code" varchar(32) NOT NULL,
	"purchase_order_id" varchar(26),
	"supplier_id" varchar(26),
	"supplier_name" varchar(200) NOT NULL,
	"carrier" varchar(200),
	"tracking_number" varchar(200),
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"shipped_at" timestamp with time zone,
	"expected_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"notes" text,
	CONSTRAINT "shipments_status_known" CHECK (status IN ('pending', 'in_transit', 'delivered', 'cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "shipments_org_code_idx" ON "shipments" ("org_id","code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipments_org_idx" ON "shipments" ("org_id","branch_id","status");
--> statement-breakpoint

-- ──────────────────────────────────────────────── parts_network_quotes
CREATE TABLE IF NOT EXISTS "parts_network_quotes" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"part_sku" varchar(64) NOT NULL,
	"part_name" varchar(200) NOT NULL,
	"qty_requested" integer NOT NULL,
	"supplier_name" varchar(200) NOT NULL,
	"supplier_id" varchar(26),
	"unit_price_halalas" bigint,
	"lead_time_days" integer,
	"status" varchar(16) DEFAULT 'requested' NOT NULL,
	"expires_at" timestamp with time zone,
	"notes" text,
	CONSTRAINT "parts_network_quotes_qty_positive" CHECK (qty_requested > 0),
	CONSTRAINT "parts_network_quotes_price_non_negative" CHECK (unit_price_halalas IS NULL OR unit_price_halalas >= 0),
	CONSTRAINT "parts_network_quotes_status_known" CHECK (status IN ('requested', 'quoted', 'accepted', 'declined', 'expired'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_quotes_org_idx" ON "parts_network_quotes" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_quotes_part_idx" ON "parts_network_quotes" ("org_id","part_sku");
--> statement-breakpoint

-- ────────────────────────────────────────────────────── purchase_tasks
CREATE TABLE IF NOT EXISTS "purchase_tasks" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"title" varchar(300) NOT NULL,
	"description" text,
	"purchase_order_id" varchar(26),
	"assigned_to" varchar(200),
	"priority" varchar(16) DEFAULT 'normal' NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"due_at" timestamp with time zone,
	"notes" text,
	CONSTRAINT "purchase_tasks_status_known" CHECK (status IN ('open', 'in_progress', 'done', 'cancelled')),
	CONSTRAINT "purchase_tasks_priority_known" CHECK (priority IN ('low', 'normal', 'high', 'urgent'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_tasks_org_idx" ON "purchase_tasks" ("org_id","branch_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_tasks_assignee_idx" ON "purchase_tasks" ("org_id","assigned_to","status");
--> statement-breakpoint

-- ─────────────────────────────────────────────── RLS on all four tables

ALTER TABLE "reorder_rules" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "reorder_rules" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "reorder_rules" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "reorder_rules" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "reorder_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER reorder_rules_bump_version BEFORE UPDATE ON "reorder_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "shipments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "shipments" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "shipments" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "shipments" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER shipments_bump_version BEFORE UPDATE ON "shipments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "parts_network_quotes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_network_quotes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_network_quotes" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_network_quotes" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "parts_network_quotes" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER parts_network_quotes_bump_version BEFORE UPDATE ON "parts_network_quotes"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

ALTER TABLE "purchase_tasks" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "purchase_tasks" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "purchase_tasks" AS PERMISSIVE FOR ALL
  USING (app_scope() = 'platform' OR org_id = app_org())
  WITH CHECK (app_scope() = 'platform' OR org_id = app_org());
--> statement-breakpoint
CREATE POLICY r_branch ON "purchase_tasks" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "purchase_tasks" AS RESTRICTIVE FOR ALL
  USING (app_scope() <> 'self')
  WITH CHECK (app_scope() <> 'self');
--> statement-breakpoint
CREATE TRIGGER purchase_tasks_bump_version BEFORE UPDATE ON "purchase_tasks"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
