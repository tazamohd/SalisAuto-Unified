-- Partner Portals · supplier — the supplier's answer to a purchase order, and
-- the delivery that follows.
--
-- A workshop's purchase order is its own row (`purchase_orders`); the supplier
-- reads it through the SELECT policy of 0155 and may not change it. What the
-- supplier DOES to an order (confirm it, decline it, hand it to a driver, mark
-- it delivered) is recorded here, on a row that belongs to the workshop
-- (`org_id`) and names the supplier, so the workshop reads the supplier's
-- progress with its own `p_tenant` and its purchase-order state machine is
-- untouched. One live row per order; no row means the supplier has not
-- answered yet.
--
-- `confirmed` -> `dispatched` -> `delivered`, or `declined` (with a reason).
-- The driver is a member of the supplier (`partner_members.id`) whose name is
-- copied here because the workshop may not read the supplier's team.

CREATE TABLE IF NOT EXISTS "supplier_fulfilments" (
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
	"purchase_order_id" varchar(26) NOT NULL,
	"status" varchar(16) NOT NULL,
	"confirmed_at" timestamp with time zone,
	"eta_at" timestamp with time zone,
	"decline_reason" varchar(300),
	"driver_member_id" varchar(26),
	"driver_name" varchar(200),
	"dispatched_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"received_by_name" varchar(200),
	"delivery_note" varchar(500),
	CONSTRAINT "supplier_fulfilments_status_check" CHECK ("status" IN ('confirmed', 'dispatched', 'delivered', 'declined')),
	CONSTRAINT "supplier_fulfilments_decline_check" CHECK ("status" <> 'declined' OR "decline_reason" IS NOT NULL),
	CONSTRAINT "supplier_fulfilments_dispatch_check" CHECK ("status" NOT IN ('dispatched', 'delivered') OR ("driver_member_id" IS NOT NULL AND "dispatched_at" IS NOT NULL)),
	CONSTRAINT "supplier_fulfilments_delivered_check" CHECK ("status" <> 'delivered' OR ("delivered_at" IS NOT NULL AND "received_by_name" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_fulfilments" ADD CONSTRAINT "supplier_fulfilments_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_fulfilments" ADD CONSTRAINT "supplier_fulfilments_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "supplier_fulfilments" ADD CONSTRAINT "supplier_fulfilments_po_fk"
    FOREIGN KEY ("org_id","purchase_order_id") REFERENCES "public"."purchase_orders"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_fulfilments_po_idx"
  ON "supplier_fulfilments" USING btree ("purchase_order_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "supplier_fulfilments_partner_idx" ON "supplier_fulfilments" USING btree ("supplier_partner_id","status");
--> statement-breakpoint
ALTER TABLE "supplier_fulfilments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "supplier_fulfilments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "supplier_fulfilments" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY p_partner ON "supplier_fulfilments" AS PERMISSIVE FOR ALL
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
  )
  WITH CHECK (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
    AND purchase_order_id IN (SELECT id FROM purchase_orders)
  );
--> statement-breakpoint
CREATE POLICY r_branch ON "supplier_fulfilments" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_own ON "supplier_fulfilments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) NOT IN ('own','assigned'))
  WITH CHECK ((SELECT app_scope()) NOT IN ('own','assigned'));
--> statement-breakpoint
CREATE POLICY r_self ON "supplier_fulfilments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "supplier_fulfilments" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
CREATE TRIGGER supplier_fulfilments_bump_version BEFORE UPDATE ON "supplier_fulfilments"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
