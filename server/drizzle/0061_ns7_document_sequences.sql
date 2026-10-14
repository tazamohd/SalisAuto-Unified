-- NS7 document numbering — resync knows the new insurance-case prefixes.
--
-- `document_sequences_resync()` (0029) scans every coded document table so
-- that the first API allocation after a re-seed does not collide with a
-- seeded code. It never learned about the NS7 prefixes, so a fresh seed left
-- the INS-INC / INS-RAA / INS-SUP counters at 0 underneath INS-INC-0001 and
-- the first create 409'd on the unique index. This migration replaces the
-- function with the same shape plus the three new unions. Period 0: the
-- formats carry no year, and adding one would change visible codes.
--
-- Same platform-scope guard, same GREATEST monotonic upsert, same INV-CHAIN
-- head treatment. CALL/BILL prefixes (BLK-013 packs R/S) are left as they
-- are — those packs ship their own resync updates if they need one.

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
  ) AS issued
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
