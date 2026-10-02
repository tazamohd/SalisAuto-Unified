-- Auto-reorder rules and the purchase-order receipt timestamp (BLK-013 wave 2,
-- pack AB).
--
-- ─── reorder_rules ─────────────────────────────────────────────────────────
--
-- `parts/AutomatedReordering.tsx` and the feature-map `Parts-Auto-Reorder`
-- screen rendered a gap state: nothing recorded which parts should be
-- reordered automatically, at what point, or in what quantity. This table
-- records exactly that, one rule per part, and nothing more:
--
--   reorder_point          reorder when available stock (on_hand - reserved)
--                          is at or below this — a figure a person sets
--   reorder_qty            how many units the drafted requisition asks for
--   preferred_supplier_id  optional; carried onto the draft's notes
--   status                 active | paused, with `paused_at` derived from the
--                          transition in `server/src/writers.ts`
--
-- The evaluation (`POST /procurement/reorder/evaluate`) writes only
-- `last_triggered_at` and `last_requisition_id` (each run itself is an audit
-- row, so rules the run merely looked at are not rewritten). What it
-- creates are **draft** rows in the existing `requisitions` table — never a
-- parallel requisition model, never a submitted or approved one, never a
-- purchase order. The lifecycle, the approval ceiling and segregation of
-- duties stay exactly where `0010_procurement.sql` put them.
--
-- One live rule per part is a partial unique index rather than an application
-- check alone, so two concurrent creates cannot both land. A soft-deleted rule
-- does not block a new one.
CREATE TABLE IF NOT EXISTS "reorder_rules" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"part_id" varchar(26) NOT NULL,
	"reorder_point" integer NOT NULL,
	"reorder_qty" integer NOT NULL,
	"preferred_supplier_id" varchar(26),
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"paused_at" timestamp with time zone,
	"last_triggered_at" timestamp with time zone,
	"last_requisition_id" varchar(26),
	"notes" text,
	CONSTRAINT "reorder_rules_point_nonneg" CHECK ("reorder_point" >= 0),
	CONSTRAINT "reorder_rules_qty_positive" CHECK ("reorder_qty" > 0),
	CONSTRAINT "reorder_rules_status_known" CHECK ("status" IN ('active','paused'))
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- `restrict`: a part with a reorder rule is soft-deleted like every part, and
-- a hard delete should not silently take the rule's history with it.
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_part_id_parts_id_fk"
    FOREIGN KEY ("part_id") REFERENCES "public"."parts"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_preferred_supplier_id_suppliers_id_fk"
    FOREIGN KEY ("preferred_supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_last_requisition_id_requisitions_id_fk"
    FOREIGN KEY ("last_requisition_id") REFERENCES "public"."requisitions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reorder_rules_org_part_live_idx" ON "reorder_rules" ("org_id","part_id") WHERE "deleted_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reorder_rules_org_idx" ON "reorder_rules" ("org_id","branch_id","status");
--> statement-breakpoint
-- RLS written out literally (see 0025): tenant isolation permissive, branch
-- narrowing restrictive, and the external scopes — a customer on the portal, a
-- supplier — denied outright. Which parts this workshop reorders, and at what
-- point, is its own purchasing position; a supplier holding `procurement:v`
-- for its portal has no business reading it.
--> statement-breakpoint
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
CREATE POLICY r_external ON "reorder_rules" AS RESTRICTIVE FOR ALL
  USING (app_scope() NOT IN ('self','external'))
  WITH CHECK (app_scope() NOT IN ('self','external'));
--> statement-breakpoint
CREATE TRIGGER reorder_rules_bump_version BEFORE UPDATE ON "reorder_rules"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint
-- ─── purchase_orders.received_at ────────────────────────────────────────────
--
-- The procurement reports need lead time from order to receipt, and nothing
-- recorded *when* an order finished arriving: `status` says `received` but not
-- since when. `received_at` is written by the receiving route at the moment
-- the last outstanding line is met — derived from that transition, never
-- accepted as input — and left null on every order that has not fully arrived.
-- Existing orders stay null: no receipt date is back-filled, because none was
-- recorded, and the report counts them as "received, no receipt date" rather
-- than inventing one.
ALTER TABLE "purchase_orders" ADD COLUMN IF NOT EXISTS "received_at" timestamp with time zone;
