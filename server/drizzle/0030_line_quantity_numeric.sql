-- Line quantities become exact decimals (S2-T8).
--
-- estimate_lines.qty, invoice_lines.qty and canned_job_lines.qty were
-- `double precision`. Each of them multiplies money: a line is worth
-- qty × unit_price_halalas, and the invoice subtotal is the rounded sum of
-- those. A binary float cannot hold 0.7 — it holds 0.69999999999999995559 —
-- so three lines of 0.7 × 45 halalas summed to 94.4999… and rounded to 94
-- instead of 95. The error is small per line and systematic across a ledger.
--
-- They become numeric(12,3): exact to the thousandth, up to 999,999,999.999
-- (the contract caps a quantity at 100,000). The money arithmetic moves to
-- integers in @salis/contract `computeInvoiceTotals` (thousandths × halalas,
-- summed as BigInt, divided by 1000 once, half-up — rounded at the subtotal,
-- never per line, exactly as rules/money.ts has always specified).
--
-- Why numeric(12,3) and not an integer count of milli-units: the column name,
-- its meaning and its TypeScript type (`number`, via drizzle's numeric
-- `mode: 'number'`) stay what every route, presenter and test already reads,
-- and the API keeps returning a JSON number (0.7, not "0.700" and not 700).
-- Exactness is what matters, and numeric gives it without renaming a field
-- across the contract.
--
-- canned_job_lines is included although the task named purchase-order lines:
-- purchase_order_lines.qty is already `integer` (0027 checks it >= 1), while
-- canned-job lines use the same `estimateLine` schema and are copied verbatim
-- into estimates, so a float there would carry float quantities straight back
-- into the estimates this migration fixes.
--
-- The conversion goes through `line_qty_from_float8`, which RAISES rather
-- than rounds. It is called inside ALTER … TYPE … USING, i.e. by the table
-- rewrite itself, which visits every heap row and is not subject to RLS. A
-- precheck in a DO block would not be: every tenant table is FORCE RLS, and a
-- non-superuser migration owner with app.scope unset would SELECT zero rows
-- and "verify" nothing. It refuses:
--   * NaN and ±Infinity. 0027's `qty > 0` let NaN through — in PostgreSQL
--     'NaN' sorts above every number, so 'NaN'::float8 > 0 is TRUE — and
--     'NaN'::float8::numeric succeeds, so a plain cast would carry it over;
--   * a value with more than three decimals, which numeric(12,3) would
--     otherwise round without complaint (float8 → numeric keeps 15 significant
--     digits, so a value that was written as 0.1 * 3 converts to 0.3, not to
--     0.30000000000000004 — only a genuine fourth decimal trips this);
--   * a magnitude beyond numeric(12,3).
-- Any one bad row fails the whole migration, naming the table and row id.
--
-- The function is kept, not dropped: it is IMMUTABLE and pure, and it is how
-- tests/line-quantity.test.ts proves the conversion is lossless and loud (the
-- test harness always migrates an empty database).
--
-- What the database does NOT refuse going forward: a raw write of 1.0005 to a
-- numeric(12,3) column is stored as 1.001 — the typmod rounds before any CHECK
-- can see the value. Refusal of a fourth decimal therefore lives at the API
-- boundary (`lineQuantity` in packages/contract/src/primitives.ts). The CHECKs
-- below close the NaN hole (numeric(12,3) already rejects ±Infinity with
-- "numeric field overflow").
--
-- 0027's estimate_lines_qty_positive / invoice_lines_qty_positive survive the
-- type change under the same names. No index, view, policy or default
-- references these columns; the bump_version triggers do not fire on a rewrite.
CREATE OR REPLACE FUNCTION line_qty_from_float8(v double precision, source text)
  RETURNS numeric
  LANGUAGE plpgsql
  IMMUTABLE STRICT
  SET search_path = pg_catalog
AS $$
DECLARE
  exact numeric;
BEGIN
  IF v = 'NaN'::float8 OR v = 'Infinity'::float8 OR v = '-Infinity'::float8 THEN
    RAISE EXCEPTION 'line quantity conversion: % holds %, which is not a finite number', source, v
      USING ERRCODE = 'numeric_value_out_of_range';
  END IF;
  exact := v::numeric;
  IF exact <> round(exact, 3) THEN
    RAISE EXCEPTION 'line quantity conversion: % holds %, more than three decimal places; numeric(12,3) would round it', source, exact
      USING ERRCODE = 'numeric_value_out_of_range';
  END IF;
  IF abs(exact) >= 1000000000 THEN
    RAISE EXCEPTION 'line quantity conversion: % holds %, beyond numeric(12,3)', source, exact
      USING ERRCODE = 'numeric_value_out_of_range';
  END IF;
  RETURN exact;
END;
$$;
--> statement-breakpoint
ALTER TABLE "estimate_lines" ALTER COLUMN "qty" TYPE numeric(12,3)
  USING line_qty_from_float8("qty", 'estimate_lines ' || "id");
--> statement-breakpoint
ALTER TABLE "invoice_lines" ALTER COLUMN "qty" TYPE numeric(12,3)
  USING line_qty_from_float8("qty", 'invoice_lines ' || "id");
--> statement-breakpoint
ALTER TABLE "canned_job_lines" ALTER COLUMN "qty" TYPE numeric(12,3)
  USING line_qty_from_float8("qty", 'canned_job_lines ' || "id");
--> statement-breakpoint
ALTER TABLE "estimate_lines" ADD CONSTRAINT "estimate_lines_qty_is_number" CHECK (qty <> 'NaN');
--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_qty_is_number" CHECK (qty <> 'NaN');
--> statement-breakpoint
-- 0027 skipped canned_job_lines entirely; it feeds estimates, so it takes the
-- same floor as estimate_lines (positive, and a number).
ALTER TABLE "canned_job_lines" ADD CONSTRAINT "canned_job_lines_qty_positive" CHECK (qty > 0 AND qty <> 'NaN');
