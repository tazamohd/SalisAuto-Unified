-- 0201 — a check that does not apply to the vehicle.
--
-- The inspection screen let a technician mark a point "N/A", but the record had
-- no such value, so the mark lived in the open page and was gone on reload: a
-- finished checklist read as unfinished to the next person who opened it.
--
-- `severity` now also takes `na`. It needs no column: `inspection_findings` is
-- one row per answered point and `severity` is the answer. The vocabulary is
-- the contract's (`inspectionVerdict` in
-- `packages/contract/src/entities/inspection.ts`), as it was before; this table
-- has never had a CHECK on it. `na` is not a rung of the ladder, so every read
-- that ranks, counts, prices or reports findings leaves it out.
--
-- The CHECK holds what makes that safe whoever writes the row: a point that
-- does not apply carries no reading and no estimate line, and never enters the
-- review that puts a finding in front of a customer.
--
-- No existing row is touched. None can hold `na`, which the contract refused
-- until now, so the constraint is satisfied by every row already stored.
--
-- Row security. No policy is added or altered: the table is already ENABLE +
-- FORCE ROW LEVEL SECURITY, and its policies govern the row whatever its
-- severity.
ALTER TABLE "inspection_findings"
  ADD CONSTRAINT "inspection_findings_na_bare"
  CHECK (
    "severity" <> 'na'
    OR ("review_status" = 'recorded' AND "estimate_line_id" IS NULL AND "measurements" = '[]'::jsonb)
  );
