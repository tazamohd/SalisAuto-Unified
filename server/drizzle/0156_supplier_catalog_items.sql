-- Partner Portals · supplier — the supplier's own parts catalogue.
--
-- This is the supplier's data and nothing of any workshop's, so it is a plain
-- tenant table in the supplier's HOME organization: `p_tenant` only, no
-- `p_partner`. A linked workshop never reads it directly; the quotation a
-- supplier sends (0157) is what a workshop sees. It is not `parts` (a
-- workshop's own stock): a supplier's catalogue is what it can sell, with a
-- price and a quantity on its own shelves.
--
-- Money is bigint halalas (SAR 310.00 is 31000). The unit price is a list
-- price, not a promise: a quotation carries the price actually offered.

CREATE TABLE IF NOT EXISTS "supplier_catalog_items" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"sku" varchar(64) NOT NULL,
	"name" varchar(200) NOT NULL,
	"name_ar" varchar(200),
	"brand" varchar(80),
	"oem_number" varchar(64),
	"condition" varchar(16) DEFAULT 'oem' NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"stock_qty" integer DEFAULT 0 NOT NULL,
	"low_stock_threshold" integer DEFAULT 10 NOT NULL,
	"lead_time_days" integer,
	"warranty_months" integer,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	CONSTRAINT "supplier_catalog_items_condition_check" CHECK ("condition" IN ('oem', 'aftermarket', 'used')),
	CONSTRAINT "supplier_catalog_items_status_check" CHECK ("status" IN ('active', 'inactive')),
	CONSTRAINT "supplier_catalog_items_price_check" CHECK ("unit_price_halalas" >= 0),
	CONSTRAINT "supplier_catalog_items_stock_check" CHECK ("stock_qty" >= 0 AND "low_stock_threshold" >= 0),
	CONSTRAINT "supplier_catalog_items_lead_check" CHECK (("lead_time_days" IS NULL OR "lead_time_days" >= 0) AND ("warranty_months" IS NULL OR "warranty_months" >= 0))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_catalog_items" ADD CONSTRAINT "supplier_catalog_items_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_catalog_items_sku_idx"
  ON "supplier_catalog_items" USING btree ("org_id","sku","condition") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_catalog_items_org_idx" ON "supplier_catalog_items" USING btree ("org_id","status");
--> statement-breakpoint
ALTER TABLE "supplier_catalog_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_catalog_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_catalog_items" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_catalog_items" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "supplier_catalog_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_catalog_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "supplier_catalog_items" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER supplier_catalog_items_bump_version BEFORE UPDATE ON "supplier_catalog_items"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
