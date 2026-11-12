-- Parts Network: a request carries several part lines, and a quotation prices
-- each line (owner decision, 2026-11-12: "yes multiple part lines", "no
-- counter offers").
--
-- Until now a `parts_network_requests` row was one part (`part_sku`,
-- `part_name`, `part_number`, `qty`), a quotation one price
-- (`unit_price_halalas`, `qty_available`) and an order one part. Three line
-- tables take the parts over:
--
--   * `parts_network_request_lines`   — the 1..N parts a request asks for;
--   * `parts_network_quotation_lines` — the lines a quotation prices. A quote
--     may leave out a line its member cannot supply, never prices one twice
--     (unique on quotation + request line), and there is no counter-offer;
--   * `parts_network_order_lines`     — what an order bought, raised from the
--     accepted quotation's lines (or one line for an order agreed directly).
--
-- ─── The header columns stay, as a summary ─────────────────────────────────
--
-- Nothing that reads the header today has to change, because the header keeps
-- telling the truth about the lines, maintained by the server (`writers.ts`,
-- `routes/parts-network.ts`), never posted alongside lines:
--
--   * request:   `part_sku`, `part_name`, `part_number` are line 1's; `qty` is
--                the sum across lines;
--   * quotation: `unit_price_halalas` is its first priced line's price (lowest
--                request `line_no`); `qty_available` is summed across its
--                priced lines; and the new `total_halalas` is the quote's
--                total, Σ min(requested qty, qty available) × unit price —
--                exactly what accepting it with no quantities given orders;
--   * order:     `part_name` and `unit_price_halalas` are line 1's, `qty` the
--                sum, `total_halalas` the sum of the line totals.
--
-- For a single-line request — every row before this migration — each summary
-- is the old column's own meaning, so the supplier portal and the procurement
-- reports read the same figures they always did.
--
-- ─── Backfill ──────────────────────────────────────────────────────────────
--
-- Every existing request, quotation and order gets one line built from its
-- header, so old data reads correctly through the new line-aware screens. The
-- backfilled line takes its parent's own id: a ULID, unique within the line
-- table because it is unique within the parent table, and deterministic, so a
-- re-run's `NOT EXISTS` finds the line it wrote. A backfilled quotation line
-- and order line therefore name the request line by the request's id. An order
-- with no request (agreed directly) gets a line with no `request_line_id`.
--
-- ─── Tenancy ───────────────────────────────────────────────────────────────
--
-- Same policy set as the parents, in the wrapped `(SELECT app_*())` form 0078
-- and 0086 require: `p_tenant`, `r_branch`, `r_self`, `r_external`. Every key
-- to a parent is composite on `(org_id, …)` (ADR-009), so a line can never name
-- another organization's request. `r_external` lets a supplier reach exactly
-- the lines of the parents 0069 already lets it reach — the request lines of a
-- request addressed to it or broadcast, the lines of its own quotations and
-- orders — through subqueries that run under the supplier's own RLS, never a
-- competitor's price.

-- ──────────────────────────────────────────── the composite FK targets
CREATE UNIQUE INDEX IF NOT EXISTS "parts_network_orders_org_id_key" ON "parts_network_orders" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "parts_network_quotations" ADD COLUMN IF NOT EXISTS "total_halalas" bigint DEFAULT 0 NOT NULL;
--> statement-breakpoint

-- ───────────────────────────────────────────── parts_network_request_lines
CREATE TABLE IF NOT EXISTS "parts_network_request_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"request_id" varchar(26) NOT NULL,
	"line_no" integer NOT NULL,
	"part_sku" varchar(64),
	"part_name" varchar(200) NOT NULL,
	"part_number" varchar(64),
	"qty" integer NOT NULL,
	"notes" text,
	CONSTRAINT "parts_network_request_lines_qty_positive" CHECK ("qty" >= 1),
	CONSTRAINT "parts_network_request_lines_line_no_positive" CHECK ("line_no" >= 1)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_request_lines" ADD CONSTRAINT "parts_network_request_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_request_lines" ADD CONSTRAINT "parts_network_request_lines_request_fk"
    FOREIGN KEY ("org_id","request_id") REFERENCES "public"."parts_network_requests"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_request_lines_request_idx" ON "parts_network_request_lines" USING btree ("org_id","request_id","line_no");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_network_request_lines_request_line_no_idx" ON "parts_network_request_lines" USING btree ("request_id","line_no");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_network_request_lines_org_id_key" ON "parts_network_request_lines" USING btree ("org_id","id");
--> statement-breakpoint
ALTER TABLE "parts_network_request_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_network_request_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_network_request_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_network_request_lines" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "parts_network_request_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "parts_network_request_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (request_id IN (SELECT id FROM parts_network_requests)))
  WITH CHECK ((SELECT app_scope()) <> 'external' OR (request_id IN (SELECT id FROM parts_network_requests)));
--> statement-breakpoint
CREATE TRIGGER parts_network_request_lines_bump_version BEFORE UPDATE ON "parts_network_request_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─────────────────────────────────────────── parts_network_quotation_lines
CREATE TABLE IF NOT EXISTS "parts_network_quotation_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"quotation_id" varchar(26) NOT NULL,
	"request_line_id" varchar(26) NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"qty_available" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "parts_network_quotation_lines_price_non_negative" CHECK ("unit_price_halalas" >= 0),
	CONSTRAINT "parts_network_quotation_lines_qty_non_negative" CHECK ("qty_available" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_quotation_lines" ADD CONSTRAINT "parts_network_quotation_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_quotation_lines" ADD CONSTRAINT "parts_network_quotation_lines_quotation_fk"
    FOREIGN KEY ("org_id","quotation_id") REFERENCES "public"."parts_network_quotations"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_quotation_lines" ADD CONSTRAINT "parts_network_quotation_lines_request_line_fk"
    FOREIGN KEY ("org_id","request_line_id") REFERENCES "public"."parts_network_request_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_quotation_lines_quotation_idx" ON "parts_network_quotation_lines" USING btree ("org_id","quotation_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_quotation_lines_request_line_idx" ON "parts_network_quotation_lines" USING btree ("org_id","request_line_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "parts_network_quotation_lines_quotation_line_idx" ON "parts_network_quotation_lines" USING btree ("quotation_id","request_line_id");
--> statement-breakpoint
ALTER TABLE "parts_network_quotation_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_network_quotation_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_network_quotation_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_network_quotation_lines" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "parts_network_quotation_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "parts_network_quotation_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (quotation_id IN (SELECT id FROM parts_network_quotations)))
  WITH CHECK ((SELECT app_scope()) <> 'external' OR (quotation_id IN (SELECT id FROM parts_network_quotations)));
--> statement-breakpoint
CREATE TRIGGER parts_network_quotation_lines_bump_version BEFORE UPDATE ON "parts_network_quotation_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ─────────────────────────────────────────────── parts_network_order_lines
CREATE TABLE IF NOT EXISTS "parts_network_order_lines" (
	"id" varchar(26) PRIMARY KEY NOT NULL,
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" varchar(26),
	"updated_by" varchar(26),
	"deleted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"order_id" varchar(26) NOT NULL,
	"request_line_id" varchar(26),
	"line_no" integer NOT NULL,
	"part_name" varchar(200) NOT NULL,
	"qty" integer NOT NULL,
	"unit_price_halalas" bigint NOT NULL,
	"total_halalas" bigint NOT NULL,
	CONSTRAINT "parts_network_order_lines_qty_positive" CHECK ("qty" >= 1),
	CONSTRAINT "parts_network_order_lines_line_no_positive" CHECK ("line_no" >= 1),
	CONSTRAINT "parts_network_order_lines_price_non_negative" CHECK ("unit_price_halalas" >= 0),
	CONSTRAINT "parts_network_order_lines_total_non_negative" CHECK ("total_halalas" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_order_lines" ADD CONSTRAINT "parts_network_order_lines_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_order_lines" ADD CONSTRAINT "parts_network_order_lines_order_fk"
    FOREIGN KEY ("org_id","order_id") REFERENCES "public"."parts_network_orders"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "parts_network_order_lines" ADD CONSTRAINT "parts_network_order_lines_request_line_fk"
    FOREIGN KEY ("org_id","request_line_id") REFERENCES "public"."parts_network_request_lines"("org_id","id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_order_lines_order_idx" ON "parts_network_order_lines" USING btree ("org_id","order_id","line_no");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "parts_network_order_lines_request_line_idx" ON "parts_network_order_lines" USING btree ("org_id","request_line_id");
--> statement-breakpoint
ALTER TABLE "parts_network_order_lines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "parts_network_order_lines" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "parts_network_order_lines" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "parts_network_order_lines" AS RESTRICTIVE FOR ALL
  USING (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  )
  WITH CHECK (
    (SELECT app_scope()) NOT IN ('branch','own','self','assigned','external')
    OR branch_id IS NULL
    OR branch_id = (SELECT app_branch())
  );
--> statement-breakpoint
CREATE POLICY r_self ON "parts_network_order_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "parts_network_order_lines" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external' OR (order_id IN (SELECT id FROM parts_network_orders)))
  WITH CHECK ((SELECT app_scope()) <> 'external' OR (order_id IN (SELECT id FROM parts_network_orders)));
--> statement-breakpoint
CREATE TRIGGER parts_network_order_lines_bump_version BEFORE UPDATE ON "parts_network_order_lines"
  FOR EACH ROW EXECUTE FUNCTION bump_version();
--> statement-breakpoint

-- ──────────────────────────────────────── backfill, under the platform scope
-- One line per existing row, from its header (see the head of this file).
-- Soft-deleted parents get a line too, so a restored row reads correctly. The
-- platform scope is what lets the migration role read every tenant's rows
-- through FORCEd RLS, as 0151 and 0153 do; it is cleared at the end.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
INSERT INTO "parts_network_request_lines"
  ("id","org_id","branch_id","created_at","updated_at","created_by","updated_by",
   "request_id","line_no","part_sku","part_name","part_number","qty")
SELECT r."id", r."org_id", r."branch_id", r."created_at", r."updated_at", r."created_by", r."updated_by",
       r."id", 1, r."part_sku", r."part_name", r."part_number", GREATEST(r."qty", 1)
  FROM "parts_network_requests" r
 WHERE NOT EXISTS (SELECT 1 FROM "parts_network_request_lines" l WHERE l."request_id" = r."id");
--> statement-breakpoint
INSERT INTO "parts_network_quotation_lines"
  ("id","org_id","branch_id","created_at","updated_at","created_by","updated_by",
   "quotation_id","request_line_id","unit_price_halalas","qty_available")
SELECT q."id", q."org_id", q."branch_id", q."created_at", q."updated_at", q."created_by", q."updated_by",
       q."id", q."request_id", q."unit_price_halalas", q."qty_available"
  FROM "parts_network_quotations" q
 WHERE NOT EXISTS (SELECT 1 FROM "parts_network_quotation_lines" l WHERE l."quotation_id" = q."id");
--> statement-breakpoint
UPDATE "parts_network_quotations" q
   SET "total_halalas" = LEAST(r."qty", q."qty_available")::bigint * q."unit_price_halalas"
  FROM "parts_network_requests" r
 WHERE r."id" = q."request_id" AND q."total_halalas" = 0;
--> statement-breakpoint
INSERT INTO "parts_network_order_lines"
  ("id","org_id","branch_id","created_at","updated_at","created_by","updated_by",
   "order_id","request_line_id","line_no","part_name","qty","unit_price_halalas","total_halalas")
SELECT o."id", o."org_id", o."branch_id", o."created_at", o."updated_at", o."created_by", o."updated_by",
       o."id", o."request_id", 1, o."part_name", GREATEST(o."qty", 1), o."unit_price_halalas", o."total_halalas"
  FROM "parts_network_orders" o
 WHERE NOT EXISTS (SELECT 1 FROM "parts_network_order_lines" l WHERE l."order_id" = o."id");
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
