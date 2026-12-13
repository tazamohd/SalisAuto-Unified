-- One live invoice per job card, and customer spend read from invoices.
--
-- ── 1. One live invoice per job card ──
--
-- Nothing stopped a job card from being billed twice. `POST /invoices` checked
-- that the job had reached delivery (DF-002) and `POST /estimates/:id/invoice`
-- that an estimate was invoiced once (0016), but two invoices could name the
-- same `job_card_id`: two drafts raised from the invoice form, or one raised
-- from the estimate and another typed in by hand. Staging holds exactly that —
-- INV-0004 and INV-0005 both bill job 35C871B7 — and every report summing
-- invoices counted that job's work twice.
--
-- The rule is now a partial unique index, `invoices_org_job_card_id_idx`, over
-- the invoices that still bill their job: not soft-deleted, and not in a status
-- that releases the job (`INVOICE_JOB_RELEASED_STATUSES` in the contract):
--
--   cancelled  a voided draft, or a ZATCA-rejected submission voided after it.
--   credited   an issued invoice reversed in full by credit notes. An issued
--              invoice is immutable, so credit-then-reissue is the only lawful
--              correction; holding the job on a reversed document would leave
--              the corrected supply with no way to be billed.
--
-- A draft holds the job. A second draft is exactly how the duplicates arose.
-- The routes check first so the caller gets the existing invoice's code; the
-- index is what decides a race between two requests.
--
-- ── 2. Existing duplicates: nothing is deleted ──
--
-- The index cannot be built while duplicates exist, so this migration resolves
-- them first, per (org, job card), keeping one invoice and dealing with each
-- other one according to what the lifecycle allows:
--
--   Which one is kept: an issued invoice before a draft (an issued one is a
--   tax document and may already carry money), then the earliest issued, then
--   the earliest created, then the lowest code. So a draft never displaces an
--   issued invoice.
--
--   A duplicate still in draft is CANCELLED — the one move the lifecycle
--   allows a draft by edit (`draft → cancelled`, INVOICE_STATUS_TRANSITIONS).
--   A draft carries no ZATCA chain position, no QR, no ledger posting and no
--   payment (`checkPayment` refuses a draft), so cancelling it moves no money.
--   The row stays, its note records why, and an audit_log row records the
--   change against the invoice so the trail reads it.
--
--   A duplicate that was already issued is NOT changed in any way that touches
--   money or the ZATCA document. Issued invoices are immutable and are only
--   reduced by a credit note, which is a finance decision with its own
--   approval — not something a migration may take. Such a row is FLAGGED
--   instead: `job_card_duplicate_of` names the invoice kept for that job, the
--   index ignores flagged rows so it can be built, and an audit_log row records
--   the flag. Finance then reverses the wrong one with a credit note in the
--   normal way. The flag is never set by the application: it marks only the
--   duplicates that predate this rule.
--
-- ── 3. Customer spend ──
--
-- `customers.total_spent_halalas` is shown on the customer list and is what
-- segments filter by, but nothing ever wrote it after the row was created: the
-- seed set it once and every real customer read zero however much they paid.
-- It is now kept from invoices the same way `invoice_summary_rollup` is (0129):
-- statement-level triggers with transition tables reduce each statement to one
-- signed delta per customer and add it with `x = x + delta`, which takes the
-- row lock and adds to the latest committed value, so concurrent payments for
-- one customer compose exactly under READ COMMITTED. Deltas are applied in
-- customer-id order so two statements cannot deadlock each other.
--
-- What counts is what the customer actually paid and kept paid: on every live
-- invoice that is not cancelled, `paid_halalas` less the part of its credit
-- notes that became refundable (`credited_halalas − credit_applied_halalas`,
-- 0032), floored at zero. A credit that reduced an unpaid balance moved no
-- money and is not subtracted; a credit against money already received is
-- money owed back. So a paid invoice credited in full and re-issued counts
-- once, not twice. A draft and a pending document have paid nothing, so they
-- add nothing; a cancelled invoice is skipped outright.
--
-- The delta is keyed by (org_id, customer_id) and the UPDATE matches both:
-- `invoices.customer_id` carries no foreign key, so an id from another tenant
-- must never reach that tenant's customer row through this definer function.
--
-- The functions are SECURITY DEFINER with `app.scope` raised to 'platform'
-- for their own body (the 0129 pattern), because the customer an invoice names
-- can sit in another branch than the writer may see. The customer row they
-- update must belong to the invoice's own org (matched on org_id and id).
--
-- `customer_spend_rebuild()` recomputes every customer from `invoices`: the
-- backfill below, and the repair after a bulk load that bypassed triggers.

ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "job_card_duplicate_of" varchar(26);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION pg_temp.salis_resolve_job_card_duplicates() RETURNS void
LANGUAGE plpgsql SET search_path = public SET app.scope = 'platform' AS $fn$
DECLARE
  dup record;
BEGIN
  FOR dup IN
    WITH live AS (
      SELECT i.id, i.org_id, i.branch_id, i.code, i.job_card_id, i.status, i.issued_at, i.notes,
             row_number() OVER (
               PARTITION BY i.org_id, i.job_card_id
               ORDER BY (i.issued_at IS NULL), i.issued_at, i.created_at, i.code
             ) AS rank,
             first_value(i.id) OVER (
               PARTITION BY i.org_id, i.job_card_id
               ORDER BY (i.issued_at IS NULL), i.issued_at, i.created_at, i.code
             ) AS kept_id,
             first_value(i.code) OVER (
               PARTITION BY i.org_id, i.job_card_id
               ORDER BY (i.issued_at IS NULL), i.issued_at, i.created_at, i.code
             ) AS kept_code
        FROM invoices i
       WHERE i.job_card_id IS NOT NULL
         AND i.deleted_at IS NULL
         AND i.job_card_duplicate_of IS NULL
         AND i.status NOT IN ('cancelled', 'credited')
    )
    SELECT * FROM live WHERE rank > 1 ORDER BY org_id, job_card_id, rank
  LOOP
    IF dup.status = 'draft' AND dup.issued_at IS NULL THEN
      UPDATE invoices
         SET status = 'cancelled',
             notes = concat_ws(E'\n', nullif(dup.notes, ''),
               format('Cancelled automatically: a duplicate draft for the same job card as %s (migration 0181, one live invoice per job card).', dup.kept_code)),
             updated_at = now(),
             version = version + 1
       WHERE id = dup.id;
      INSERT INTO audit_log (id, org_id, branch_id, action, entity, entity_id, before, after, reason, source)
      VALUES (public.mint_ulid(), dup.org_id, dup.branch_id, 'transition', 'invoice', dup.id,
              jsonb_build_object('status', dup.status),
              jsonb_build_object('status', 'cancelled', 'keptInvoiceId', dup.kept_id, 'keptInvoiceCode', dup.kept_code),
              format('duplicate draft for job card %s; %s kept (migration 0181)', dup.job_card_id, dup.kept_code),
              'job');
    ELSE
      UPDATE invoices
         SET job_card_duplicate_of = dup.kept_id,
             updated_at = now(),
             version = version + 1
       WHERE id = dup.id;
      INSERT INTO audit_log (id, org_id, branch_id, action, entity, entity_id, before, after, reason, source)
      VALUES (public.mint_ulid(), dup.org_id, dup.branch_id, 'update', 'invoice', dup.id,
              jsonb_build_object('jobCardDuplicateOf', null),
              jsonb_build_object('jobCardDuplicateOf', dup.kept_id, 'keptInvoiceCode', dup.kept_code, 'status', dup.status),
              format('issued duplicate for job card %s; %s kept; needs a credit note (migration 0181)', dup.job_card_id, dup.kept_code),
              'job');
    END IF;
  END LOOP;
END;
$fn$;
--> statement-breakpoint
SELECT pg_temp.salis_resolve_job_card_duplicates();
--> statement-breakpoint
DROP FUNCTION pg_temp.salis_resolve_job_card_duplicates();
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "invoices_org_job_card_id_idx" ON "invoices" ("org_id", "job_card_id")
  WHERE job_card_id IS NOT NULL
    AND deleted_at IS NULL
    AND job_card_duplicate_of IS NULL
    AND status NOT IN ('cancelled', 'credited');
--> statement-breakpoint
-- The flag names an invoice of the same org (ADR-009 composite shape).
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_job_card_duplicate_of_fk"
    FOREIGN KEY ("org_id", "job_card_duplicate_of") REFERENCES "public"."invoices"("org_id", "id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION customer_spend_apply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public SET app.scope = 'platform' AS $fn$
DECLARE
  src text;
  d record;
BEGIN
  src := CASE TG_OP
    WHEN 'INSERT' THEN 'SELECT 1 AS sign, * FROM customer_spend_new'
    WHEN 'DELETE' THEN 'SELECT -1 AS sign, * FROM customer_spend_old'
    ELSE 'SELECT 1 AS sign, * FROM customer_spend_new UNION ALL SELECT -1 AS sign, * FROM customer_spend_old'
  END;
  FOR d IN EXECUTE format($q$
    SELECT x.org_id, x.customer_id,
           sum(x.sign * greatest(x.paid_halalas - (x.credited_halalas - x.credit_applied_halalas), 0))::bigint AS delta
      FROM (%s) x
     WHERE x.customer_id IS NOT NULL
       AND x.deleted_at IS NULL
       AND x.status <> 'cancelled'
     GROUP BY x.org_id, x.customer_id
    HAVING sum(x.sign * greatest(x.paid_halalas - (x.credited_halalas - x.credit_applied_halalas), 0)) <> 0
     ORDER BY x.org_id, x.customer_id
  $q$, src)
  LOOP
    UPDATE customers
       SET total_spent_halalas = total_spent_halalas + d.delta
     WHERE org_id = d.org_id AND id = d.customer_id;
  END LOOP;
  RETURN NULL;
END;
$fn$;
--> statement-breakpoint
-- Not SECURITY DEFINER, and EXECUTE is revoked from PUBLIC (as
-- invoice_summary_rebuild): the application role has no reason to rewrite
-- every customer's spend or lock `invoices`. It sets each customer to exactly
-- what their invoices show, so any opening figure written outside invoices
-- (the demo seed's design figures) is replaced by it.
CREATE OR REPLACE FUNCTION customer_spend_rebuild() RETURNS void
LANGUAGE plpgsql SET search_path = public SET app.scope = 'platform' AS $fn$
BEGIN
  LOCK TABLE invoices IN SHARE MODE;
  UPDATE customers c
     SET total_spent_halalas = coalesce(s.spent, 0)
    FROM (
      SELECT cu.id, sum(greatest(i.paid_halalas - (i.credited_halalas - i.credit_applied_halalas), 0)) AS spent
        FROM customers cu
        LEFT JOIN invoices i
          ON i.customer_id = cu.id
         AND i.org_id = cu.org_id
         AND i.deleted_at IS NULL
         AND i.status <> 'cancelled'
       GROUP BY cu.id
    ) s
   WHERE s.id = c.id
     AND c.total_spent_halalas IS DISTINCT FROM coalesce(s.spent, 0);
END;
$fn$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION customer_spend_rebuild() FROM PUBLIC;
--> statement-breakpoint
DROP TRIGGER IF EXISTS invoices_customer_spend_insert ON "invoices";
--> statement-breakpoint
CREATE TRIGGER invoices_customer_spend_insert AFTER INSERT ON "invoices"
  REFERENCING NEW TABLE AS customer_spend_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_spend_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS invoices_customer_spend_update ON "invoices";
--> statement-breakpoint
CREATE TRIGGER invoices_customer_spend_update AFTER UPDATE ON "invoices"
  REFERENCING OLD TABLE AS customer_spend_old NEW TABLE AS customer_spend_new
  FOR EACH STATEMENT EXECUTE FUNCTION customer_spend_apply();
--> statement-breakpoint
DROP TRIGGER IF EXISTS invoices_customer_spend_delete ON "invoices";
--> statement-breakpoint
CREATE TRIGGER invoices_customer_spend_delete AFTER DELETE ON "invoices"
  REFERENCING OLD TABLE AS customer_spend_old
  FOR EACH STATEMENT EXECUTE FUNCTION customer_spend_apply();
--> statement-breakpoint
-- The backfill. CREATE TRIGGER above holds a lock on `invoices` that excludes
-- writers until this migration commits, so the spend computed here and the
-- triggers that keep it from now on meet exactly.
SELECT customer_spend_rebuild();
