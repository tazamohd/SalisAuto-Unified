-- 2030-XBS: stock held per branch, and the cross-branch view of it.
--
-- Until now a part's quantity was one number, `parts.on_hand`, and a transfer
-- wrote a debit and a credit row that summed to zero on that one number — so
-- the ledger said "five went to Jeddah" while nothing anywhere said how many
-- Jeddah held. This adds the split: one row per (part, branch) with the
-- quantity on that branch's shelf. `parts.on_hand` stays the organization's
-- total, and whatever the rows do not account for is stock not yet allocated
-- to any branch.
--
-- ── Who writes it ──
--
-- `part_branch_stock_apply()` is the only writer. `scripts/migrate.ts`
-- revokes INSERT, UPDATE and DELETE from the application role, the way 0129
-- does for its rollup. The movement endpoint and the goods-receipt endpoint
-- call it under the part's row lock (they lock `parts` FOR UPDATE first), so
-- every change to one part's split is serialized behind the same lock as the
-- change to its total, and the two commit or roll back together.
--
-- It is SECURITY DEFINER because a transfer *credits a branch the caller does
-- not work at*: a Riyadh storekeeper sending five to Jeddah writes Jeddah's
-- row. The function holds three lines itself rather than trusting the route:
-- the part and the branch must belong to the caller's organization (filtered
-- on `app_org()` explicitly — the owner may be a superuser, which RLS does not
-- bind even when FORCEd, as 0031 records); a branch-bound caller may only
-- *take* from its own branch's shelf, never from another's; and the part row
-- is locked FOR UPDATE, so a shelf cannot move without the lock its total
-- moves under. A row that would go below zero fails the CHECK.
--
-- ── Who reads it ──
--
-- The table carries `p_tenant`, `r_self` and `r_external` but deliberately no
-- `r_branch`: a branch-scoped account may read every branch's quantities in
-- its own organization. That is the decision this feature rests on — "branch
-- B has three" is only useful if branch A can see it — and the rows hold
-- nothing but ids and a count. 0003 made the same call for `branches`.
--
-- The names that make a quantity meaningful live on `parts`, which a
-- branch-scoped account can read only for its own branch and the
-- organization catalog. `stock_network()` returns, for the caller's
-- organization, each part's SKU, name, reorder level, total, reservation and
-- split — and nothing else: no price, no cost, no supplier. Its inner half
-- raises `app.scope` to 'all' for its own body (a function-level SET, restored
-- when it returns or raises — the 0031 / 0129 pattern), which lifts the branch
-- narrowing and keeps the tenant one. The outer half passes the caller's real
-- scope in, so `self` and `external` still get nothing.
--
-- ── Opening stock ──
--
-- A part created with opening stock at a branch puts that stock on the
-- branch's shelf (the AFTER INSERT trigger below). A part created by an
-- organization-wide account with no branch leaves its opening stock
-- unallocated, which the view reports as such rather than guessing a branch.
-- Existing parts are backfilled the same way: a part with a home branch has
-- its whole on-hand placed there, a part with none stays unallocated.
-- `scripts/scale-drill-dataset.ts` copies with replication role, which skips
-- the trigger; those parts read as unallocated, which is true of them.

CREATE TABLE IF NOT EXISTS "part_branch_stock" (
	"org_id" varchar(26) NOT NULL,
	"part_id" varchar(26) NOT NULL,
	"branch_id" varchar(26) NOT NULL,
	"on_hand" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "part_branch_stock_pk" PRIMARY KEY ("org_id","part_id","branch_id"),
	-- A shelf cannot hold fewer than none, like the total it splits
	-- (`parts_on_hand_non_negative`, 0027).
	CONSTRAINT "part_branch_stock_on_hand_check" CHECK ("on_hand" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_branch_stock" ADD CONSTRAINT "part_branch_stock_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_branch_stock" ADD CONSTRAINT "part_branch_stock_part_id_parts_id_fk"
    FOREIGN KEY ("part_id") REFERENCES "public"."parts"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "part_branch_stock" ADD CONSTRAINT "part_branch_stock_branch_id_branches_id_fk"
    FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- "What does this branch hold": the per-branch read, and the FK's index.
CREATE INDEX IF NOT EXISTS "part_branch_stock_branch_idx" ON "part_branch_stock" ("org_id","branch_id");
--> statement-breakpoint
ALTER TABLE "part_branch_stock" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "part_branch_stock" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "part_branch_stock" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_self ON "part_branch_stock" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "part_branch_stock" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- Which branch's shelf a ledger row moved. For a transfer, the debit row
-- names the source and the credit row the destination; for every other
-- movement, the branch it was booked at. Null on rows written before 0137,
-- and on a movement that touched only the unallocated remainder.
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "stock_branch_id" varchar(26);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_stock_branch_id_branches_id_fk"
    FOREIGN KEY ("stock_branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- Add `p_delta` to one branch's shelf for one part, creating the row on first
-- receipt. Returns the new quantity. Callers hold the part's row lock.
CREATE OR REPLACE FUNCTION part_branch_stock_apply(p_part_id varchar, p_branch_id varchar, p_delta integer)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  org varchar := app_org();
  result integer;
BEGIN
  IF org IS NULL THEN
    RAISE EXCEPTION 'part_branch_stock_apply needs a tenant context' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_delta < 0 AND app_scope() NOT IN ('all', 'org', 'platform')
     AND p_branch_id IS DISTINCT FROM app_branch() THEN
    RAISE EXCEPTION 'a branch-bound account takes stock only from its own branch' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- The part is locked here as well as by the route: re-taking a lock this
  -- transaction holds costs nothing, and a caller that forgot it gets it.
  PERFORM 1 FROM parts WHERE id = p_part_id AND org_id = org AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'part % is not a live part of this organization', p_part_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM 1 FROM branches WHERE id = p_branch_id AND org_id = org AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'branch % is not a live branch of this organization', p_branch_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  -- A draw is a plain UPDATE: an INSERT … ON CONFLICT would have its
  -- proposed row (a negative quantity) checked against the CHECK before the
  -- conflict is resolved. A draw from a shelf that has no row is a draw of
  -- more than it holds, and fails the same CHECK on purpose.
  IF p_delta < 0 THEN
    UPDATE part_branch_stock SET on_hand = on_hand + p_delta, updated_at = now()
     WHERE org_id = org AND part_id = p_part_id AND branch_id = p_branch_id
    RETURNING on_hand INTO result;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'branch % holds none of part %', p_branch_id, p_part_id USING ERRCODE = 'check_violation';
    END IF;
    RETURN result;
  END IF;
  INSERT INTO part_branch_stock (org_id, part_id, branch_id, on_hand)
  VALUES (org, p_part_id, p_branch_id, p_delta)
  ON CONFLICT (org_id, part_id, branch_id)
  DO UPDATE SET on_hand = part_branch_stock.on_hand + EXCLUDED.on_hand, updated_at = now()
  RETURNING on_hand INTO result;
  RETURN result;
END
$fn$;
--> statement-breakpoint
-- Opening stock lands on the creating branch's shelf.
CREATE OR REPLACE FUNCTION part_branch_stock_opening() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  INSERT INTO part_branch_stock (org_id, part_id, branch_id, on_hand)
  VALUES (NEW.org_id, NEW.id, NEW.branch_id, NEW.on_hand)
  ON CONFLICT (org_id, part_id, branch_id)
  DO UPDATE SET on_hand = part_branch_stock.on_hand + EXCLUDED.on_hand, updated_at = now();
  RETURN NULL;
END
$fn$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS parts_opening_branch_stock ON parts;
--> statement-breakpoint
CREATE TRIGGER parts_opening_branch_stock AFTER INSERT ON parts
  FOR EACH ROW
  WHEN (NEW.branch_id IS NOT NULL AND NEW.on_hand > 0 AND NEW.deleted_at IS NULL)
  EXECUTE FUNCTION part_branch_stock_opening();
--> statement-breakpoint
-- The cross-branch read. Inner half: scope raised to 'all' for its body so a
-- branch-scoped caller sees every part of its organization; it filters on
-- `app_org()` itself, so the raised scope never widens the tenant.
CREATE OR REPLACE FUNCTION stock_network_rows(
  p_caller_scope text, p_query text, p_low boolean, p_limit integer, p_offset integer
)
RETURNS TABLE (
  part_id varchar, sku varchar, name varchar, reorder_level integer, total_on_hand integer,
  reserved integer, home_branch_id varchar, by_branch jsonb, allocated bigint, total_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public SET app.scope = 'all' AS $fn$
DECLARE
  pattern text;
BEGIN
  -- An allowlist, so a scope added later sees nothing until someone decides
  -- it should. `own` and `assigned` are the technicians, who issue parts.
  IF p_caller_scope IS NULL
     OR p_caller_scope NOT IN ('platform', 'all', 'org', 'branch', 'own', 'assigned')
     OR app_org() IS NULL THEN
    RETURN;
  END IF;
  IF p_query IS NOT NULL AND btrim(p_query) <> '' THEN
    pattern := '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;
  RETURN QUERY
  SELECT p.id, p.sku, p.name, p.reorder_level, p.on_hand, p.reserved, p.branch_id,
         coalesce(jsonb_object_agg(s.branch_id, s.on_hand) FILTER (WHERE s.branch_id IS NOT NULL), '{}'::jsonb),
         coalesce(sum(s.on_hand), 0)::bigint,
         count(*) OVER ()
    FROM parts p
    LEFT JOIN part_branch_stock s ON s.org_id = p.org_id AND s.part_id = p.id
   WHERE p.org_id = app_org()
     AND p.deleted_at IS NULL
     AND (pattern IS NULL OR p.sku ILIKE pattern OR p.name ILIKE pattern)
   GROUP BY p.id
  HAVING NOT coalesce(p_low, false)
      OR p.on_hand <= p.reorder_level
      OR coalesce(bool_or(s.on_hand > 0 AND s.on_hand <= p.reorder_level), false)
   ORDER BY p.sku, p.id
   LIMIT greatest(p_limit, 0) OFFSET greatest(p_offset, 0);
END
$fn$;
--> statement-breakpoint
-- Nothing but the outer half may call the inner one: it takes the scope as
-- an argument, so a direct call could claim any scope it liked.
REVOKE EXECUTE ON FUNCTION stock_network_rows(text, text, boolean, integer, integer) FROM PUBLIC;
--> statement-breakpoint
-- Outer half: SECURITY DEFINER so it may call the inner one, but with no
-- function-level SET, so `app_scope()` here still reads the caller's session.
CREATE OR REPLACE FUNCTION stock_network(p_query text, p_low boolean, p_limit integer, p_offset integer)
RETURNS TABLE (
  part_id varchar, sku varchar, name varchar, reorder_level integer, total_on_hand integer,
  reserved integer, home_branch_id varchar, by_branch jsonb, allocated bigint, total_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT * FROM stock_network_rows(app_scope(), p_query, p_low, p_limit, p_offset)
$fn$;
--> statement-breakpoint
-- Backfill: each live part with a live home branch has its whole on-hand
-- placed on that branch's shelf. A part homed at a deleted branch stays
-- unallocated: a shelf no movement may touch would trap its stock. Run under a raised scope because RLS is FORCEd on the
-- migration role too; the function is dropped once it has run.
CREATE OR REPLACE FUNCTION part_branch_stock_backfill_0137() RETURNS void
LANGUAGE sql SET search_path = public SET app.scope = 'platform' AS $fn$
  INSERT INTO part_branch_stock (org_id, part_id, branch_id, on_hand)
  SELECT p.org_id, p.id, p.branch_id, p.on_hand
    FROM parts p
    JOIN branches b ON b.id = p.branch_id AND b.org_id = p.org_id AND b.deleted_at IS NULL
   WHERE p.deleted_at IS NULL AND p.on_hand > 0
  ON CONFLICT (org_id, part_id, branch_id) DO NOTHING
$fn$;
--> statement-breakpoint
SELECT part_branch_stock_backfill_0137();
--> statement-breakpoint
DROP FUNCTION part_branch_stock_backfill_0137();
