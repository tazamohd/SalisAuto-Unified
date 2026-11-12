-- Partner Portals · supplier — a supplier's answer to a workshop's parts request.
--
-- The recipe's partner-scoped table (docs/partner-portals/ARCHITECTURE.md 3):
-- the row belongs to the WORKSHOP (`org_id`) because the workshop owns the
-- request, and names the supplier partner that answered. The workshop reads it
-- with the unchanged `p_tenant`; the supplier reads and writes only its own
-- rows on workshops it is actively linked to, and only on a request that was
-- aimed at it (the `request_id` subselect is itself filtered by the
-- supplier's read policy on `parts_network_requests`, 0155).
--
-- One live offer per request, supplier and condition (an original-part price
-- and a commercial-part price are two rows); a decline ("not in stock") is one
-- row with no condition and no price. Money is bigint halalas.

CREATE TABLE IF NOT EXISTS "supplier_quotations" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"supplier_partner_id" varchar(26) NOT NULL,
	"request_id" varchar(26) NOT NULL,
	"catalog_item_id" varchar(26),
	"condition" varchar(16),
	"unit_price_halalas" bigint,
	"qty_available" integer,
	"delivery_window" varchar(16),
	"warranty_months" integer,
	"status" varchar(16) DEFAULT 'sent' NOT NULL,
	"note" text,
	CONSTRAINT "supplier_quotations_status_check" CHECK ("status" IN ('sent', 'declined', 'withdrawn', 'accepted', 'rejected')),
	CONSTRAINT "supplier_quotations_condition_check" CHECK ("condition" IS NULL OR "condition" IN ('oem', 'aftermarket', 'used')),
	CONSTRAINT "supplier_quotations_window_check" CHECK ("delivery_window" IS NULL OR "delivery_window" IN ('2h', 'today', 'tomorrow')),
	CONSTRAINT "supplier_quotations_offer_check" CHECK (
	  ("status" = 'declined' AND "condition" IS NULL AND "unit_price_halalas" IS NULL)
	  OR ("status" <> 'declined' AND "condition" IS NOT NULL AND "unit_price_halalas" IS NOT NULL AND "unit_price_halalas" >= 0
	      AND "qty_available" IS NOT NULL AND "qty_available" >= 0)
	),
	CONSTRAINT "supplier_quotations_warranty_check" CHECK ("warranty_months" IS NULL OR "warranty_months" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_quotations" ADD CONSTRAINT "supplier_quotations_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_quotations" ADD CONSTRAINT "supplier_quotations_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_quotations" ADD CONSTRAINT "supplier_quotations_request_fk"
    FOREIGN KEY ("org_id","request_id") REFERENCES "public"."parts_network_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_quotations_offer_idx"
  ON "supplier_quotations" USING btree ("request_id","supplier_partner_id","condition")
  WHERE "condition" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_quotations_decline_idx"
  ON "supplier_quotations" USING btree ("request_id","supplier_partner_id")
  WHERE "condition" IS NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_quotations_partner_idx" ON "supplier_quotations" USING btree ("supplier_partner_id","status");
--> statement-breakpoint
ALTER TABLE "supplier_quotations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_quotations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_quotations" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "supplier_quotations" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
    AND request_id IN (SELECT id FROM parts_network_requests)
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_quotations" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "supplier_quotations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_quotations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "supplier_quotations" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER supplier_quotations_bump_version BEFORE UPDATE ON "supplier_quotations"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
