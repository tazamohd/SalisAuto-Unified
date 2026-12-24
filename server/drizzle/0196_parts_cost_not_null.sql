-- The cost of a part is not optional (task 3.3.4).
--
-- A part with no cost on record cannot be valued when it moves: its stock
-- never reaches the chart of accounts, and the stock figure is short by
-- whatever that stock is worth. The parts added from now on carry a cost
-- (`partCreate` requires it), so what is left is the catalogue that predates
-- that rule.
--
-- Those parts were priced by `scripts/backfill-part-costs.ts`, which writes
-- the price the organization itself paid -- the unit price of a purchase-order
-- line it actually received. A part with no purchase history is priced by a
-- person, because a number this codebase invented would be a number nobody
-- chose.
--
-- The guard below refuses the migration while any part still has no cost, and
-- says how many there are, so the operator is told what to price rather than
-- being left with a bare constraint violation.

DO $$
BEGIN
  IF EXISTS (select 1 from parts where cost_halalas is null) THEN
    RAISE EXCEPTION
      'parts.cost_halalas must not be null: % part(s) still carry no cost. Price them with scripts/backfill-part-costs.ts, or set each cost by hand, then run this migration again.',
      (select count(*) from parts where cost_halalas is null);
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "parts" ALTER COLUMN "cost_halalas" SET NOT NULL;