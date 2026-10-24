-- DEF-012 remainder: `/invoices/summary` reads an incrementally maintained
-- rollup instead of aggregating every invoice on every request.
--
-- After 0078 the summary was one grouped scan of the tenant's invoices: 40 ms
-- alone on the 133k-invoice scale drill, but 589 ms p95 at concurrency 20
-- against a 500 ms budget, because twenty concurrent repeats of a full
-- aggregate queue on the host's cores. The answer cannot get much cheaper
-- while it is recomputed from every row, so the totals are kept as they
-- change: one row per (org, branch, status) carrying the count and the money
-- sums the endpoint reports. The read is then a sum over a handful of rows.
--
-- ── Why triggers, not a short-TTL cache ──
--
-- A cache serves a stale figure for its TTL after every payment or
-- cancellation, and keying it correctly means keying it by every RLS input
-- (org, branch, scope) or it leaks one branch's totals to another — the
-- policy would be re-implemented in the cache key. The rollup instead lives
-- in the database, is written in the same transaction as the invoice change
-- (so it commits or rolls back with it, and no reader ever sees one without
-- the other), and is read through the same RLS policies as `invoices`.
--
-- ── Why the rollup's RLS answers the same question the live aggregate did ──
--
-- The live aggregate ran under the caller's view of `invoices`, which is
-- `p_tenant` (own org, or every org for `platform`), `r_branch` (branch-scoped
-- roles see their branch and the org-level NULL-branch rows), `r_self` (a
-- customer sees only their own) and `r_external` (nothing). The rollup is
-- keyed by exactly the columns the first two read — org_id and branch_id —
-- and carries the same two policies verbatim, so for every scope except
-- `self` the rollup rows a caller can see are the sums of precisely the
-- invoices that caller could see. `self` narrows by customer, which the
-- rollup does not carry: it is denied the rollup outright (`r_self`), and the
-- route answers a customer from the live aggregate over their own invoices —
-- a handful of rows. `external` is denied both, so both answer zero.
--
-- ── Concurrency ──
--
-- The triggers are statement-level with transition tables. Each statement's
-- change is reduced to one signed delta per (org, branch, status) and applied
-- with `INSERT … ON CONFLICT DO UPDATE SET x = x + delta`, which takes the
-- row lock and adds to the latest committed value, so concurrent writers'
-- deltas compose exactly under READ COMMITTED and none is lost. Deltas are
-- applied in key order, so two statements touching the same keys (a payment
-- moving issued → paid while a reversal moves paid → issued) lock them in the
-- same order and cannot deadlock each other. A statement whose tracked
-- columns did not move (a ZATCA status update, a note) nets to zero, is
-- filtered out, and takes no rollup lock at all. The cost is that invoice
-- writes in one (org, branch, status) now queue on its rollup row until
-- commit; issuance is already serialized per org on its INV-CHAIN head
-- (0029), so the new wait is no longer than one that already exists.
--
-- ── Writes ──
--
-- The trigger functions are SECURITY DEFINER with `app.scope` raised to
-- 'platform' for their own body (the 0031 / 0040 / 0106 pattern: a
-- function-level SET is restored when the function returns or raises). The
-- rollup row an invoice contributes to is derived only from that invoice's
-- own (org_id, branch_id, status), which the writer's own RLS already let it
-- write; the raised scope is what lets a `self`-scoped writer, denied the
-- rollup by `r_self`, still keep it correct. `scripts/migrate.ts` revokes
-- INSERT, UPDATE and DELETE on the rollup from the application role, so these
-- functions are its only writer. They are trigger functions and cannot be
-- called directly.
--
-- Not constrained: there is deliberately no CHECK (invoice_count >= 0) or
-- similar. If the rollup were ever wrong (a bulk load that bypassed triggers
-- without a rebuild), such a CHECK would turn a reporting error into a refusal
-- to invoice. `invoice_summary_rebuild()` recomputes it from `invoices`, and
-- tests/invoice-summary-rollup.test.ts pins rollup = aggregate.
--
-- ── Bulk loads ──
--
-- `scripts/scale-drill-dataset.ts` copies invoices with
-- `session_replication_role = replica`, which skips these triggers; it calls
-- `invoice_summary_rebuild()` afterwards. TRUNCATE of `invoices` empties the
-- rollup through its own statement trigger.
--
-- What stays live: a request with a `from`/`to` date range (bounded by the
-- range, and the rollup holds no dates) and any `self`-scoped request.

CREATE TABLE IF NOT EXISTS "invoice_summary_rollup" (
	"org_id" varchar(26) NOT NULL,
	"branch_id" varchar(26),
	"status" varchar(20) NOT NULL,
	"invoice_count" bigint DEFAULT 0 NOT NULL,
	"total_halalas" bigint DEFAULT 0 NOT NULL,
	"subtotal_halalas" bigint DEFAULT 0 NOT NULL,
	"tax_halalas" bigint DEFAULT 0 NOT NULL,
	"discount_halalas" bigint DEFAULT 0 NOT NULL,
	"paid_halalas" bigint DEFAULT 0 NOT NULL,
	"credited_halalas" bigint DEFAULT 0 NOT NULL,
	"credit_applied_halalas" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	-- NULLS NOT DISTINCT: the org-level (NULL-branch) invoices of one status
	-- are one row, not one row per invoice, and ON CONFLICT can infer it.
	CONSTRAINT "invoice_summary_rollup_key" UNIQUE NULLS NOT DISTINCT ("org_id","branch_id","status")
);
--> statement-breakpoint
-- CASCADE, not the usual RESTRICT: the rollup is derived data. A RESTRICT
-- here would let a zero-count summary row block removing an organization
-- whose invoices are already gone.
DO $$ BEGIN
  ALTER TABLE "invoice_summary_rollup" ADD CONSTRAINT "invoice_summary_rollup_org_id_organizations_id_fk"
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
ALTER TABLE "invoice_summary_rollup" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_summary_rollup" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY p_tenant ON "invoice_summary_rollup" AS PERMISSIVE FOR ALL
  USING ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()))
  WITH CHECK ((SELECT app_scope()) = 'platform' OR org_id = (SELECT app_org()));
--> statement-breakpoint
CREATE POLICY r_branch ON "invoice_summary_rollup" AS RESTRICTIVE FOR ALL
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
CREATE POLICY r_self ON "invoice_summary_rollup" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_external ON "invoice_summary_rollup" AS RESTRICTIVE FOR ALL
  USING ((SELECT app_scope()) <> 'external')
  WITH CHECK ((SELECT app_scope()) <> 'external');
--> statement-breakpoint
-- One statement's change, as signed deltas: +1 for each new row image, −1
-- for each old one, live (deleted_at IS NULL) rows only — so a soft delete
-- subtracts, a restore adds back, and a status change moves the invoice from
-- one key to the other. Grouped per key and applied in key order (the lock
-- order); keys whose every delta is zero are dropped and never locked.
--
-- One function serves all three events. A statically written query could not
-- name both transition tables, because the one an INSERT or DELETE trigger
-- lacks would fail to plan, so the source is chosen per TG_OP and run with
-- EXECUTE, which sees the trigger's transition tables like any query in it.
CREATE OR REPLACE FUNCTION invoice_summary_apply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'platform' AS $fn$
DECLARE
  src text;
BEGIN
  src := CASE TG_OP
    WHEN 'INSERT' THEN 'SELECT 1 AS sign, * FROM invoice_summary_new'
    WHEN 'DELETE' THEN 'SELECT -1 AS sign, * FROM invoice_summary_old'
    ELSE 'SELECT 1 AS sign, * FROM invoice_summary_new UNION ALL SELECT -1 AS sign, * FROM invoice_summary_old'
  END;
  EXECUTE format($q$
    INSERT INTO invoice_summary_rollup AS r (
      org_id, branch_id, status, invoice_count, total_halalas, subtotal_halalas, tax_halalas,
      discount_halalas, paid_halalas, credited_halalas, credit_applied_halalas, updated_at
    )
    SELECT d.org_id, d.branch_id, d.status,
           sum(d.sign),
           sum(d.sign * d.total_halalas),
           sum(d.sign * d.subtotal_halalas),
           sum(d.sign * d.tax_halalas),
           sum(d.sign * d.discount_halalas),
           sum(d.sign * d.paid_halalas),
           sum(d.sign * d.credited_halalas),
           sum(d.sign * d.credit_applied_halalas),
           now()
      FROM (%s) d
     WHERE d.deleted_at IS NULL
     GROUP BY d.org_id, d.branch_id, d.status
    HAVING sum(d.sign) <> 0
        OR sum(d.sign * d.total_halalas) <> 0
        OR sum(d.sign * d.subtotal_halalas) <> 0
        OR sum(d.sign * d.tax_halalas) <> 0
        OR sum(d.sign * d.discount_halalas) <> 0
        OR sum(d.sign * d.paid_halalas) <> 0
        OR sum(d.sign * d.credited_halalas) <> 0
        OR sum(d.sign * d.credit_applied_halalas) <> 0
     ORDER BY d.org_id, d.branch_id NULLS FIRST, d.status
    ON CONFLICT ON CONSTRAINT invoice_summary_rollup_key DO UPDATE SET
      invoice_count          = r.invoice_count          + EXCLUDED.invoice_count,
      total_halalas          = r.total_halalas          + EXCLUDED.total_halalas,
      subtotal_halalas       = r.subtotal_halalas       + EXCLUDED.subtotal_halalas,
      tax_halalas            = r.tax_halalas            + EXCLUDED.tax_halalas,
      discount_halalas       = r.discount_halalas       + EXCLUDED.discount_halalas,
      paid_halalas           = r.paid_halalas           + EXCLUDED.paid_halalas,
      credited_halalas       = r.credited_halalas       + EXCLUDED.credited_halalas,
      credit_applied_halalas = r.credit_applied_halalas + EXCLUDED.credit_applied_halalas,
      updated_at             = now()
  $q$, src);
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION invoice_summary_truncated() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'platform' AS $fn$
BEGIN
  DELETE FROM invoice_summary_rollup;
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
-- Recomputes the rollup from `invoices`: the backfill below, and the repair
-- after a load that bypassed triggers (scripts/scale-drill-dataset.ts). The
-- SHARE lock blocks invoice writes until the caller commits, so no trigger
-- delta can land between the recompute and the commit. Not SECURITY DEFINER,
-- and EXECUTE is revoked from PUBLIC: the application role cannot write the
-- rollup and has no reason to lock `invoices`; the owner and superusers can.
CREATE OR REPLACE FUNCTION invoice_summary_rebuild() RETURNS void
LANGUAGE plpgsql SET search_path = public SET app.scope = 'platform' AS $fn$
BEGIN
  LOCK TABLE invoices IN SHARE MODE;
  DELETE FROM invoice_summary_rollup;
  INSERT INTO invoice_summary_rollup (
    org_id, branch_id, status, invoice_count, total_halalas, subtotal_halalas, tax_halalas,
    discount_halalas, paid_halalas, credited_halalas, credit_applied_halalas
  )
  SELECT org_id, branch_id, status, count(*), sum(total_halalas), sum(subtotal_halalas), sum(tax_halalas),
         sum(discount_halalas), sum(paid_halalas), sum(credited_halalas), sum(credit_applied_halalas)
    FROM invoices
   WHERE deleted_at IS NULL
   GROUP BY org_id, branch_id, status;
END;
$fn$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION invoice_summary_rebuild() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER invoices_summary_insert AFTER INSERT ON "invoices"
  REFERENCING NEW TABLE AS invoice_summary_new
  FOR EACH STATEMENT EXECUTE FUNCTION invoice_summary_apply();
--> statement-breakpoint
CREATE TRIGGER invoices_summary_update AFTER UPDATE ON "invoices"
  REFERENCING OLD TABLE AS invoice_summary_old NEW TABLE AS invoice_summary_new
  FOR EACH STATEMENT EXECUTE FUNCTION invoice_summary_apply();
--> statement-breakpoint
CREATE TRIGGER invoices_summary_delete AFTER DELETE ON "invoices"
  REFERENCING OLD TABLE AS invoice_summary_old
  FOR EACH STATEMENT EXECUTE FUNCTION invoice_summary_apply();
--> statement-breakpoint
CREATE TRIGGER invoices_summary_truncate AFTER TRUNCATE ON "invoices"
  FOR EACH STATEMENT EXECUTE FUNCTION invoice_summary_truncated();
--> statement-breakpoint
-- The backfill. CREATE TRIGGER above already holds a lock on `invoices` that
-- excludes writers until this migration commits, so the rows counted here and
-- the triggers that maintain them from now on meet exactly.
SELECT invoice_summary_rebuild();
