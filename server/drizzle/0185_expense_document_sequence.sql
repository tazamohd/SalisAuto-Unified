-- 0185 — an expense is numbered EXP-NNNN from the org's document counter.
-- (renumber at merge)
--
-- `POST /accounting/expenses` (FI11) records an expense, and its code comes
-- from `document_sequences` like every other generated document: EXP-NNNN,
-- never reset, the format expense rows already carry (the demo seed writes
-- EXP-0041…0045). Before this the only expense rows were seeded ones, so no
-- counter existed for the type.
--
-- A new counter starts at 0001. In a tenant that already holds expenses that
-- is a collision waiting: the 41st expense recorded would propose EXP-0041
-- and fail on `expenses_org_code_idx`. So the counter has to be taught the
-- codes already there before the first create, and the way a counter learns
-- existing codes is `document_sequences_resync()` (0029, last re-created in
-- 0074): it is re-created here with one more branch, `EXP`, and run once.
--
-- It is 0074's function unchanged apart from that branch: monotonic (a
-- counter only ever rises towards the highest code it can see) and
-- idempotent, so running it again over every other prefix is a no-op.
-- Soft-deleted expenses are counted like live ones: their codes are still
-- taken — the unique index does not look at `deleted_at` — and a reused
-- number is the one thing a gapless series must never produce.
--
-- The migrator runs as the admin role, which in CI is not a superuser, so
-- FORCE RLS applies; the resync needs the platform scope to see every tenant,
-- and it is reset afterwards (as 0029 and 0074 do).

SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION document_sequences_resync() RETURNS void
  LANGUAGE plpgsql SET search_path = public, pg_catalog AS
$$
BEGIN
  IF app_scope() IS DISTINCT FROM 'platform' THEN
    RAISE EXCEPTION 'document_sequences_resync() requires the platform scope'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO document_sequences AS ds (org_id, doc_type, period, last_value)
  SELECT org_id, doc_type, period, max(value)
  FROM (
    SELECT org_id, 'INV' AS doc_type,
           substring(code from '^INV-(\d{4})-')::int AS period,
           substring(code from '-(\d{1,15})$')::bigint AS value
      FROM invoices WHERE code ~ '^INV-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'RCP', substring(code from '^RCP-(\d{4})-')::int,
           substring(code from '-(\d{1,15})$')::bigint
      FROM receipts WHERE code ~ '^RCP-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'JE', substring(code from '^JE-(\d{4})-')::int,
           substring(code from '-(\d{1,15})$')::bigint
      FROM journal_entries WHERE code ~ '^JE-\d{4}-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'EST', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM estimates WHERE code ~ '^EST-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'REQ', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM requisitions WHERE code ~ '^REQ-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'PO', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM purchase_orders WHERE code ~ '^PO-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'INS-CLM', 0, substring(claim_number from '-(\d{1,15})$')::bigint
      FROM insurance_claims WHERE claim_number ~ '^INS-CLM-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'INS-INC', 0, substring(incident_number from '-(\d{1,15})$')::bigint
      FROM insurance_incidents WHERE incident_number ~ '^INS-INC-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'INS-RAA', 0,
           substring(authorization_number from '-(\d{1,15})$')::bigint
      FROM insurance_repair_authorizations
     WHERE authorization_number ~ '^INS-RAA-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'INS-SUP', 0, substring(supplement_number from '-(\d{1,15})$')::bigint
      FROM insurance_claim_supplements WHERE supplement_number ~ '^INS-SUP-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NWM', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_members WHERE code ~ '^NWM-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NRQ', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_requests WHERE code ~ '^NRQ-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NQT', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_quotations WHERE code ~ '^NQT-\d{1,15}$'
    UNION ALL
    SELECT org_id, 'NOR', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM parts_network_orders WHERE code ~ '^NOR-\d{1,15}$'
    UNION ALL
    -- 0074: budgets, BUD-NNNN, never reset.
    SELECT org_id, 'BUD', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM budgets WHERE code ~ '^BUD-\d{1,15}$'
    UNION ALL
    -- 0185: expenses, EXP-NNNN, never reset. Soft-deleted rows keep their code.
    SELECT org_id, 'EXP', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM expenses WHERE code ~ '^EXP-\d{1,15}$'
  ) AS issued
  -- The yearly patterns admit any four digits; the table's CHECK admits
  -- 2000..9999. A code outside that window is not one this system generated.
  WHERE period = 0 OR period BETWEEN 2000 AND 9999
  GROUP BY org_id, doc_type, period
  ON CONFLICT (org_id, doc_type, period) DO UPDATE
    SET last_value = GREATEST(ds.last_value, EXCLUDED.last_value),
        updated_at = now();

  INSERT INTO document_sequences (org_id, doc_type, period, last_value, chain_hash)
  SELECT DISTINCT ON (org_id)
         org_id, 'INV-CHAIN', 0, count(*) OVER (PARTITION BY org_id), hash_self
    FROM invoices
   WHERE hash_self IS NOT NULL
  ORDER BY org_id, issued_at DESC NULLS LAST, id DESC
  ON CONFLICT (org_id, doc_type, period) DO NOTHING;
END;
$$;
--> statement-breakpoint
SELECT document_sequences_resync();
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
