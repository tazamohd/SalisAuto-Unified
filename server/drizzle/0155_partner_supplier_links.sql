-- Partner Portals · supplier — how a supplier partner finds the rows a workshop
-- has already written, without a second copy of any of them.
--
-- A workshop keeps its vendors in `suppliers`, its orders in `purchase_orders`
-- and its asks to the parts network in `parts_network_requests`. None of those
-- knew a supplier could also be a SALIS partner organization. Three nullable
-- columns say so, and nothing else about those tables changes:
--
--   suppliers.partner_org_id                this vendor of record IS that partner
--   purchase_orders.supplier_partner_id     derived from suppliers, by trigger
--   parts_network_requests.supplier_partner_id
--                                           derived through the member's supplier
--
-- The two derived columns are written by triggers, never accepted from a
-- client: a route cannot point an order at a partner it was not raised for.
-- Linking a vendor later (or changing the link) re-derives the open rows, so
-- history that predates the link becomes visible to the partner the moment the
-- workshop makes the link, and no earlier.
--
-- The partner's READ access is then one narrow SELECT policy per table, the
-- ARCHITECTURE.md recipe: an ACTIVE link to the workshop (app_partner_tenants()
-- is active links only) AND the row names this partner. A purchase order is
-- visible only once the workshop has sent it (`sent`, `receiving`, `received`,
-- `closed`), never as a draft or an approved-but-unsent order. The partner
-- cannot write either table: what it does to an order is recorded on its own
-- rows (0157-0159).

ALTER TABLE "suppliers" ADD COLUMN IF NOT EXISTS "partner_org_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "supplier_partner_id" varchar(26);
--> statement-breakpoint
ALTER TABLE "parts_network_requests" ADD COLUMN IF NOT EXISTS "supplier_partner_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_partner_org_id_fk"
    FOREIGN KEY ("partner_org_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_requests" ADD CONSTRAINT "parts_network_requests_supplier_partner_id_fk"
    FOREIGN KEY ("supplier_partner_id") REFERENCES "public"."partner_organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- One vendor record per partner per workshop.
CREATE UNIQUE INDEX IF NOT EXISTS "suppliers_org_partner_idx"
  ON "suppliers" USING btree ("org_id","partner_org_id")
  WHERE "partner_org_id" IS NOT NULL AND "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_orders_supplier_partner_idx"
  ON "purchase_orders" USING btree ("supplier_partner_id","status")
  WHERE "supplier_partner_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_requests_supplier_partner_idx"
  ON "parts_network_requests" USING btree ("supplier_partner_id","status")
  WHERE "supplier_partner_id" IS NOT NULL;
--> statement-breakpoint

-- The vendor's partner must be a supplier-kind partner. Read under the caller's
-- policies (the workshop reads active partners through `p_directory`), so a
-- partner that is not visible to this workshop is simply "not a supplier".
CREATE OR REPLACE FUNCTION suppliers_partner_guard() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  IF NEW.partner_org_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.partner_org_id IS DISTINCT FROM OLD.partner_org_id)
     AND NOT EXISTS (
       SELECT 1 FROM partner_organizations p
        WHERE p.id = NEW.partner_org_id AND p.kind = 'supplier' AND p.deleted_at IS NULL
     ) THEN
    RAISE EXCEPTION 'a vendor can only be linked to a supplier partner' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER suppliers_partner_guard BEFORE INSERT OR UPDATE OF partner_org_id ON "suppliers"
  FOR EACH ROW EXECUTE FUNCTION suppliers_partner_guard();
--> statement-breakpoint

-- Derive the order's partner from its vendor of record.
CREATE OR REPLACE FUNCTION purchase_orders_derive_partner() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  NEW.supplier_partner_id := (
    SELECT s.partner_org_id FROM suppliers s
     WHERE s.org_id = NEW.org_id AND s.id = NEW.supplier_id AND s.deleted_at IS NULL
  );
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER purchase_orders_derive_partner BEFORE INSERT OR UPDATE OF supplier_id ON "purchase_orders"
  FOR EACH ROW EXECUTE FUNCTION purchase_orders_derive_partner();
--> statement-breakpoint

-- Derive the request's partner from the member it was aimed at.
CREATE OR REPLACE FUNCTION parts_network_requests_derive_partner() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  NEW.supplier_partner_id := CASE WHEN NEW.direction = 'outgoing' THEN (
    SELECT s.partner_org_id
      FROM parts_network_members m
      JOIN suppliers s ON s.org_id = m.org_id AND s.id = m.supplier_id AND s.deleted_at IS NULL
     WHERE m.org_id = NEW.org_id AND m.id = NEW.member_id
  ) ELSE NULL END;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER parts_network_requests_derive_partner BEFORE INSERT OR UPDATE OF member_id, direction ON "parts_network_requests"
  FOR EACH ROW EXECUTE FUNCTION parts_network_requests_derive_partner();
--> statement-breakpoint

-- Linking (or unlinking) a vendor re-derives what it already owns.
CREATE OR REPLACE FUNCTION suppliers_propagate_partner() RETURNS trigger
  LANGUAGE plpgsql AS
$$
BEGIN
  UPDATE purchase_orders po SET supplier_partner_id = NEW.partner_org_id
   WHERE po.org_id = NEW.org_id AND po.supplier_id = NEW.id
     AND po.supplier_partner_id IS DISTINCT FROM NEW.partner_org_id;
  UPDATE parts_network_requests r SET supplier_partner_id = NEW.partner_org_id
   WHERE r.org_id = NEW.org_id AND r.direction = 'outgoing'
     AND r.member_id IN (SELECT m.id FROM parts_network_members m WHERE m.org_id = NEW.org_id AND m.supplier_id = NEW.id)
     AND r.supplier_partner_id IS DISTINCT FROM NEW.partner_org_id;
  RETURN NULL;
END
$$;
--> statement-breakpoint
CREATE TRIGGER suppliers_propagate_partner AFTER UPDATE OF partner_org_id ON "suppliers"
  FOR EACH ROW WHEN (OLD.partner_org_id IS DISTINCT FROM NEW.partner_org_id)
  EXECUTE FUNCTION suppliers_propagate_partner();
--> statement-breakpoint

CREATE POLICY p_partner_read ON "purchase_orders" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND supplier_partner_id = (SELECT app_partner_org())
    AND status IN ('sent', 'receiving', 'received', 'closed')
    AND deleted_at IS NULL
  );
--> statement-breakpoint
CREATE POLICY p_partner_read ON "purchase_order_lines" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND purchase_order_id IN (SELECT id FROM purchase_orders)
    AND deleted_at IS NULL
  );
--> statement-breakpoint
CREATE POLICY p_partner_read ON "parts_network_requests" AS PERMISSIVE FOR SELECT
  USING (
    (SELECT app_scope()) = 'partner'
    AND org_id IN (SELECT app_partner_tenants())
    AND direction = 'outgoing'
    AND supplier_partner_id = (SELECT app_partner_org())
    AND deleted_at IS NULL
  );
