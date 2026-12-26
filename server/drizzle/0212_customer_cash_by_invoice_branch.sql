-- 0212 — a branch's collected cash follows the invoice it settles.
--
-- `payments` and `account_payments` are filed under the branch of whoever took
-- the money, which is right for the till and the daily close and wrong for
-- "what did this branch collect". When an organization-wide accountant of
-- branch A took money for a branch B invoice, A's report showed it, B's showed
-- nothing, and B could not be shown it: `r_branch` hides the row.
--
-- `customer_cash_for_branch()` answers that one question, in two totals:
-- received and refunded over a period, for the caller's own branch, by the
-- branch of the invoice settled. The owner approved it on 2026-12-26. It
-- returns no row, no id and no other branch's figure, takes no branch or
-- organization as an argument, and changes no policy and no stored data. The
-- organization-wide figure does not use it (`customerCash` in
-- `finance-reports.repository.ts`); the two read the same rows by the same
-- dates, and tests/finance-branch-cash.test.ts holds them equal.
--
-- Which branch a movement belongs to:
--   - a payment, a debit-note payment or a credit-note refund: its invoice's;
--   - a payment registered in Accounting: split over the invoices it is matched
--     to, by the matched amounts. What is matched to no invoice is on account
--     and stays with the payment's own branch, so the parts always add up to
--     the payment, to the halala;
--   - a cancelled one: by the matches it held when it was cancelled. Cancelling
--     soft-deletes them in the transaction that posts the reversal, so they
--     carry its timestamp; matches undone earlier do not count.
-- A movement that ends with no branch counts for every branch, as `r_branch`
-- treats every other row without one, the invoice itself included.
--
-- Two halves, as `stock_network()` (0137): the inner raises the scope for its
-- own body and filters on `app_org()` itself; the outer reads the caller's real
-- scope and is the only one that may call it.
--
-- Renumber at merge if another migration has taken 0212 by then.

CREATE OR REPLACE FUNCTION customer_cash_for_branch_rows(p_caller_scope text, p_from date, p_to date)
RETURNS TABLE (received bigint, refunded bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public SET app.scope = 'all' AS $fn$
BEGIN
  -- An allowlist: the scopes `r_branch` narrows to one branch, less the
  -- customer and the external party, who may read no takings at all.
  IF p_caller_scope IS NULL
     OR p_caller_scope NOT IN ('branch', 'own', 'assigned')
     OR app_org() IS NULL THEN
    RETURN QUERY SELECT 0::bigint, 0::bigint;
    RETURN;
  END IF;
  RETURN QUERY
  WITH wizard AS (
    SELECT ap.id, ap.branch_id, ap.payment_type, ap.amount_halalas, ap.payment_date, ap.move_id,
           rev.entry_date AS reversed_on,
           CASE WHEN ap.state = 'canceled' THEN rev.created_at END AS canceled_at
      FROM account_payments ap
      LEFT JOIN journal_entries rev
        ON rev.org_id = ap.org_id AND rev.id = ap.reversal_move_id AND ap.state = 'canceled'
     WHERE ap.org_id = app_org()
       AND ap.deleted_at IS NULL
       AND ap.source = 'register_payment'
       AND ap.partner_type = 'customer'
       AND ap.state NOT IN ('draft', 'rejected')
       AND (((p_from IS NULL OR ap.payment_date >= p_from) AND (p_to IS NULL OR ap.payment_date <= p_to))
         OR ((p_from IS NULL OR rev.entry_date >= p_from) AND (p_to IS NULL OR rev.entry_date <= p_to)))
  ), matched AS (
    SELECT w.id, m.amount_halalas, other.journal_entry_id
      FROM wizard w
      JOIN journal_lines own ON own.org_id = app_org() AND own.journal_entry_id = w.move_id
      CROSS JOIN LATERAL (
        SELECT pr.credit_line_id AS line_id, pr.amount_halalas, pr.deleted_at
          FROM journal_line_partial_reconciles pr
         WHERE pr.org_id = app_org() AND pr.debit_line_id = own.id
        UNION ALL
        SELECT pr.debit_line_id, pr.amount_halalas, pr.deleted_at
          FROM journal_line_partial_reconciles pr
         WHERE pr.org_id = app_org() AND pr.credit_line_id = own.id
      ) m
      JOIN journal_lines other ON other.org_id = app_org() AND other.id = m.line_id
     WHERE m.deleted_at IS NOT DISTINCT FROM w.canceled_at
  ), settled AS (
    SELECT x.id, i.branch_id, x.amount_halalas
      FROM matched x
      JOIN journal_entries e ON e.org_id = app_org() AND e.id = x.journal_entry_id
      LEFT JOIN credit_notes cn ON e.source = 'credit_note' AND cn.org_id = app_org() AND cn.id = e.source_id
      LEFT JOIN debit_notes dn
        ON dn.org_id = app_org()
       AND dn.id = CASE e.source WHEN 'debit_note' THEN e.source_id WHEN 'credit_note' THEN cn.debit_note_id END
      JOIN invoices i
        ON i.org_id = app_org()
       AND i.id = CASE WHEN e.source = 'invoice' THEN e.source_id ELSE coalesce(cn.invoice_id, dn.invoice_id) END
  ), shares AS (
    SELECT s.id, s.branch_id, s.amount_halalas FROM settled s
    UNION ALL
    SELECT w.id, w.branch_id, w.amount_halalas - coalesce(t.total, 0)
      FROM wizard w
      LEFT JOIN (SELECT s.id, sum(s.amount_halalas) AS total FROM settled s GROUP BY s.id) t ON t.id = w.id
  ), moved (branch_id, moved_on, cash_in, cash_out) AS (
    SELECT CASE WHEN i.id IS NULL THEN p.branch_id ELSE i.branch_id END, p.paid_on, p.amount_halalas, 0::bigint
      FROM payments p
      LEFT JOIN invoices i ON i.org_id = p.org_id AND i.id = p.invoice_id
     WHERE p.org_id = app_org() AND p.deleted_at IS NULL
    UNION ALL
    SELECT CASE WHEN i.id IS NULL THEN dp.branch_id ELSE i.branch_id END, dp.paid_on, dp.amount_halalas, 0::bigint
      FROM debit_note_payments dp
      LEFT JOIN debit_notes dn ON dn.org_id = dp.org_id AND dn.id = dp.debit_note_id
      LEFT JOIN invoices i ON i.org_id = dp.org_id AND i.id = dn.invoice_id
     WHERE dp.org_id = app_org() AND dp.deleted_at IS NULL
    UNION ALL
    SELECT CASE WHEN i.id IS NULL THEN r.branch_id ELSE i.branch_id END, r.paid_on, 0::bigint, r.amount_halalas
      FROM credit_note_refunds r
      LEFT JOIN debit_notes dn ON dn.org_id = r.org_id AND dn.id = r.debit_note_id
      LEFT JOIN invoices i ON i.org_id = r.org_id AND i.id = coalesce(r.invoice_id, dn.invoice_id)
     WHERE r.org_id = app_org() AND r.deleted_at IS NULL
    UNION ALL
    SELECT s.branch_id, w.payment_date,
           CASE WHEN w.payment_type = 'inbound' THEN s.amount_halalas ELSE 0 END,
           CASE WHEN w.payment_type = 'outbound' THEN s.amount_halalas ELSE 0 END
      FROM wizard w JOIN shares s ON s.id = w.id
    UNION ALL
    SELECT s.branch_id, w.reversed_on,
           CASE WHEN w.payment_type = 'outbound' THEN s.amount_halalas ELSE 0 END,
           CASE WHEN w.payment_type = 'inbound' THEN s.amount_halalas ELSE 0 END
      FROM wizard w JOIN shares s ON s.id = w.id
     WHERE w.reversed_on IS NOT NULL
  )
  SELECT coalesce(sum(m.cash_in), 0)::bigint, coalesce(sum(m.cash_out), 0)::bigint
    FROM moved m
   WHERE (m.branch_id IS NULL OR m.branch_id = app_branch())
     AND (p_from IS NULL OR m.moved_on >= p_from)
     AND (p_to IS NULL OR m.moved_on <= p_to);
END
$fn$;
--> statement-breakpoint
-- The inner half takes the scope as an argument, so nothing but the outer half
-- may call it.
REVOKE EXECUTE ON FUNCTION customer_cash_for_branch_rows(text, date, date) FROM PUBLIC;
--> statement-breakpoint
-- No function-level `app.scope` here, so `app_scope()` is still the caller's.
CREATE OR REPLACE FUNCTION customer_cash_for_branch(p_from date, p_to date)
RETURNS TABLE (received bigint, refunded bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT * FROM customer_cash_for_branch_rows(app_scope(), p_from, p_to)
$fn$;
