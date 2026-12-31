-- 0229 — what was agreed with a fleet (BOARD-057, workshop-flow `FleetAccount`).
--
-- The board's contract box shows the labour rate, the parts discount, the days
-- to pay and the credit limit agreed with the fleet. None had a column. They
-- are a record staff read while they price a job; nothing computes from them.
--
-- All nullable with no default, so no table is rewritten and an existing fleet
-- says "not agreed" rather than zero. The parts discount is basis points. The
-- columns fall under the policies `fleets` already has.

ALTER TABLE "fleets"
  ADD COLUMN IF NOT EXISTS "labour_rate_halalas" bigint,
  ADD COLUMN IF NOT EXISTS "parts_discount_bps" integer,
  ADD COLUMN IF NOT EXISTS "payment_days" integer,
  ADD COLUMN IF NOT EXISTS "credit_limit_halalas" bigint;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "fleets" ADD CONSTRAINT "fleets_agreed_terms_check" CHECK (
    "labour_rate_halalas" >= 0
    AND "parts_discount_bps" BETWEEN 0 AND 10000
    AND "payment_days" BETWEEN 0 AND 365
    AND "credit_limit_halalas" >= 0
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;
