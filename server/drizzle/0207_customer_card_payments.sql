-- Card payment by the customer in the customer app.
--
-- `gateway_payments` gains what the flow needs and the database takes over two
-- rules the application must not be alone in holding:
--
--   * one open (`initiated`) checkout per invoice, so two tabs cannot both
--     charge the balance;
--   * a self-scoped customer may READ the card payments of their own invoices
--     and may write none of them (the API writes them after checking
--     ownership, under the tenant's own principal).
--
-- `captured_halalas` is what the gateway actually took when that differs from
-- the checkout's amount; a refund of unapplied money is bounded by it.
-- Unapplied money was never posted to the books, so its refund has no credit
-- note: `gateway_refunds.credit_note_id` becomes nullable.
--
-- `gateway_refunds` also notes when it was sent to the gateway and when the
-- gateway was last asked about it: `updated_at` is moved by the version
-- trigger on any write, so it cannot say how old the request is.
--
-- Rolling back:
--   * `credit_note_id SET NOT NULL` fails once one refund of unapplied money
--     exists (it has no credit note). Keep the column nullable; do not delete
--     those rows, they are the only record that the money went back.
--   * `r_self` on `gateway_payments` must go back to the full denial of 0065
--     (`FOR ALL USING (app_scope() <> 'self') WITH CHECK (...)`), dropping
--     `r_self_insert`, `r_self_update` and `r_self_delete` in the same step.
--   * the refund bound goes back to `refunded_halalas <= amount_halalas` only
--     if no row was refunded above its checkout amount.

ALTER TABLE "gateway_payments" ADD COLUMN IF NOT EXISTS "captured_halalas" bigint;
--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD COLUMN IF NOT EXISTS "receipt_code" varchar(32);
--> statement-breakpoint
-- When reconciliation last asked the gateway, so it can back off.
ALTER TABLE "gateway_payments" ADD COLUMN IF NOT EXISTS "checked_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_captured_not_negative"
  CHECK (captured_halalas IS NULL OR captured_halalas >= 0);
--> statement-breakpoint
ALTER TABLE "gateway_payments" DROP CONSTRAINT IF EXISTS "gateway_payments_refund_bounded";
--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_refund_bounded"
  CHECK (refunded_halalas >= 0 AND refunded_halalas <= coalesce(captured_halalas, amount_halalas));
--> statement-breakpoint
ALTER TABLE "gateway_refunds" ALTER COLUMN "credit_note_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "gateway_refunds" ADD COLUMN IF NOT EXISTS "sent_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "gateway_refunds" ADD COLUMN IF NOT EXISTS "checked_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "gateway_payments" ADD CONSTRAINT "gateway_payments_status_known"
  CHECK (status IN ('initiated','paid','unapplied','failed','cancelled','expired','partially_refunded','refunded'));
--> statement-breakpoint
-- Rows left open before this rule: keep the newest per invoice. An older one
-- is `cancelled`, which still accepts a late "paid" from the gateway.
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE "gateway_payments" g SET status = 'cancelled', failure_reason = 'superseded by a later checkout'
 WHERE g.status = 'initiated' AND g.deleted_at IS NULL
   AND EXISTS (
     SELECT 1 FROM "gateway_payments" n
      WHERE n.org_id = g.org_id AND n.invoice_id = g.invoice_id
        AND n.status = 'initiated' AND n.deleted_at IS NULL
        AND (n.created_at, n.id) > (g.created_at, g.id));
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "gateway_payments_one_open_idx"
  ON "gateway_payments" ("org_id","invoice_id") WHERE status = 'initiated' AND deleted_at IS NULL;
--> statement-breakpoint
DROP POLICY IF EXISTS r_self ON "gateway_payments";
--> statement-breakpoint
CREATE POLICY r_self ON "gateway_payments" AS RESTRICTIVE FOR SELECT
  USING ((SELECT app_scope()) <> 'self' OR invoice_id IN (SELECT id FROM invoices));
--> statement-breakpoint
CREATE POLICY r_self_insert ON "gateway_payments" AS RESTRICTIVE FOR INSERT
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_update ON "gateway_payments" AS RESTRICTIVE FOR UPDATE
  USING ((SELECT app_scope()) <> 'self')
  WITH CHECK ((SELECT app_scope()) <> 'self');
--> statement-breakpoint
CREATE POLICY r_self_delete ON "gateway_payments" AS RESTRICTIVE FOR DELETE
  USING ((SELECT app_scope()) <> 'self');
