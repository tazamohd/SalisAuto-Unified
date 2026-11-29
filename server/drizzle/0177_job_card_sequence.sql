-- Live audit M6/B4: job-card display codes join the per-tenant sequence.
--
-- Every other document a customer or an auditor sees carries a sequential,
-- readable number (INV-2026-0143, EST-0231, PO-0001); the job card alone was
-- an eight-character random hex fragment (A3F8B2C1) minted by `jobCode()` in
-- writers.ts. New cards are now numbered JC-0001, JC-0002, … per organization
-- from `document_sequences` (0029) under the doc_type `JC`, period 0 (the
-- format carries no year), allocated inside the creating transaction exactly
-- as EST/PO/BUD are — the counter's row lock is what serialises concurrent
-- creates so two counters cannot propose the same code against
-- job_cards' (org_id, code) uniqueness.
--
-- Existing cards KEEP their hex codes, deliberately (0074's precedent for
-- BUD): the code is the card's public identity — printed on job-card sheets
-- and gate passes, snapshotted into `job_code` columns on call logs, time
-- entries, part requests and QC records, and used as the `?id=` the app
-- navigates by. Rewriting them would orphan every printed document and stale
-- link for no operational gain; a hex code and a JC code cannot collide, so
-- the two shapes coexist under the same unique index.
--
-- The schema needs no change — `document_sequences.doc_type` is an open
-- varchar — so this migration does what 0074 did for BUD: it teaches
-- `document_sequences_resync()` the JC prefix, so codes written outside the
-- generator (a seed, an import, a restored dump) seed the counter and the
-- series continues above them instead of reissuing JC-0001. The function is
-- otherwise 0074's unchanged; re-running it over every other prefix is
-- monotonic and idempotent, hence a no-op.
--
-- The migrator runs as the admin role, which in CI is not a superuser, so
-- FORCE RLS applies; the resync needs the platform scope to see every tenant,
-- and it is reset afterwards (as 0029 and 0074 do).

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
    -- 0172: job cards, JC-NNNN, never reset (M6/B4). Legacy eight-hex codes
    -- do not match the pattern and are left alone, exactly as intended.
    SELECT org_id, 'JC', 0, substring(code from '-(\d{1,15})$')::bigint
      FROM job_cards WHERE code ~ '^JC-\d{1,15}$'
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
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
SELECT document_sequences_resync();
--> statement-breakpoint
SELECT set_config('app.scope', '', true);
