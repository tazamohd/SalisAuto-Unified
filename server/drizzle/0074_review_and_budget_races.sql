-- Two Codex review findings, both check-then-act races.
--
-- 1. One portal review per job (routes/portal.ts, POST /portal/customer/reviews).
--    The rule was a SELECT for an existing review followed by an INSERT, with
--    nothing in the database behind it: simultaneous submissions all passed the
--    check and each inserted a review. A partial unique index now decides.
--
--    It is scoped to the portal on purpose. The other writer of this table is
--    the generic `/customer-feedback` collection writer behind the staff capture
--    form (app/src/screens/registry/CustomerFeedback.tsx), which has no
--    one-per-job rule and legitimately records several ratings against one job
--    (a follow-up call; the form's own fallback to the first finished job). A
--    table-wide index would have turned the second of those into a 409.
--    Nothing in the row said who wrote it, so `source` is added:
--      staff   (default) every existing writer, and every row before 0074;
--      portal  set by the portal route only. `feedbackCreate` has no `source`
--              key and zod strips unknown keys, so no client can claim it.
--    The portal's own check still also refuses a review where staff feedback
--    already exists; the index only has to make that rule race-proof between
--    portal submissions, which is where the race was.
--
--    Backfill: a row authored by a `customer`-role login can only have come from
--    the portal, so it is marked `portal` — except a later duplicate on the same
--    job, which the old race may have produced and which the index would refuse.
--    Those keep `staff`, rather than being deleted or failing the migration.
--
-- 2. Budget codes (routes/budgets.ts). BUD-NNNN was `count(*) + 1`, so
--    concurrent creates proposed the same code and all but one hit
--    budgets_org_code_idx. They now come from `document_sequences` (0029) under
--    the doc_type `BUD`, period 0 (the format carries no year). The resync
--    learns BUD so existing codes seed the counter and a later resync (seed,
--    import) picks up any written outside the generator; it is otherwise 0061's
--    function unchanged — monotonic and idempotent, so re-running it here over
--    every other prefix is a no-op.
--
-- The migrator runs as the admin role, which in CI is not a superuser, so
-- FORCE RLS applies; the backfill and the resync need the platform scope to see
-- every tenant, and it is reset afterwards (as 0029 does).

ALTER TABLE "customer_feedback" ADD COLUMN IF NOT EXISTS "source" varchar(16) DEFAULT 'staff' NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "customer_feedback" ADD CONSTRAINT "customer_feedback_source_valid"
    CHECK ("source" IN ('staff', 'portal'));
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
SELECT set_config('app.scope', 'platform', true);
--> statement-breakpoint
UPDATE "customer_feedback" AS f
   SET "source" = 'portal'
  FROM (
    SELECT f2.id,
           row_number() OVER (PARTITION BY f2.job_card_id ORDER BY f2.created_at, f2.id) AS position
      FROM "customer_feedback" AS f2
      JOIN "users" AS u ON u.id = f2.created_by
     WHERE u.role = 'customer'
       AND f2.job_card_id IS NOT NULL
       AND f2.deleted_at IS NULL
  ) AS authored
 WHERE f.id = authored.id AND authored.position = 1;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "customer_feedback_portal_job_idx" ON "customer_feedback" ("job_card_id")
  WHERE "source" = 'portal' AND "job_card_id" IS NOT NULL AND "deleted_at" IS NULL;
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
