# Correcting a duplicate invoice and a negative bank balance on staging

**Status:** PROPOSED, NOT EXECUTED · **Owner:** Workshop owner (approval), accountant (execution)
**Last reviewed:** 2026-12-27

> **Gate: the workshop owner signs section 7 before anyone runs section 3 or 5.**
> The queries in section 2 only read. Sections 3 and 5 write to the accounting
> records of the environment they are run in. An issued credit note cannot be
> withdrawn. Nothing in the product, its migrations or its jobs performs this
> correction by itself.

Two separate matters are covered. They have different causes and different
approvals, and one can be done without the other:

- **A. The duplicate invoice.** Ledger revenue reads 600 against actual sales of
  500, because one job was invoiced twice.
- **B. The bank balance.** Account 1010 reads −100 because of a journal entry
  posted by hand. This is not caused by A, and A does not change it.

The figures below are the ones reported from staging. They have not been read
again since; section 2 is how they are confirmed first.

## 1. How the duplicate came to be, and why it is still open

Before migration `0184_invoice_one_live_per_job_card`, nothing stopped a second
invoice for the same job card. `INV-2026-0004` and `INV-2026-0005` were both
raised for one job. The migration added the rule and dealt with what already
existed: a duplicate still in draft was cancelled, and a duplicate already
**issued** was flagged (`invoices.job_card_duplicate_of`) and left as it was,
because an issued invoice is a tax document and may only be corrected by a
credit note.

So the duplicate is open on purpose. It is waiting for the credit note in
section 3. New duplicates are refused.

## 2. Preconditions: read-only checks

**Connect** with `psql` as the application role: the one in the API's
`DATABASE_URL`, `salis_app` on the standard stack. Do not use the role in
`DATABASE_ADMIN_URL`, or the backup role. Those can bypass row-level security and
read every workshop's records. An invoice code such as `INV-2026-0005` is unique
only within one organization, so every query below names the organization itself
and gives the same answer whichever role runs it. That is a second line of
defence, not permission to use the admin role.

**Identify the organization.** Take its id from `GET /api/v1/auth/me` while signed
in as the workshop's own owner (`user.orgId`). Never look it up by a name or by an
invoice code. Then set it in `psql`, between the quotes shown:

```
\set org '01XXXXXXXXXXXXXXXXXXXXXXXX'
```

`:'org'` below is how `psql` puts that value into a query, already quoted. Paste
the whole block, and keep the output with the approval.

```sql
set default_transaction_read_only = on;
begin transaction read only;
select set_config('app.org_id', :'org', true), set_config('app.scope', 'all', true);

-- 2.0 Who is asking, and about whom. Exactly one row. Stop unless read_only is
--     "on", bypasses_rls is false, and the name, CR and VAT numbers are this
--     workshop's.
select current_user as connected_as,
       (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) as bypasses_rls,
       current_setting('transaction_read_only') as read_only,
       o.id as org_id, o.name, o.name_ar, o.cr_number, o.vat_number
  from organizations o
 where o.id = :'org';

-- 2.1 The two invoices. Exactly two rows.
select i.org_id, i.code, i.id, i.status, i.issued_at, i.due_date, i.customer_name,
       i.subtotal_halalas, i.tax_halalas, i.total_halalas,
       i.paid_halalas, i.credited_halalas, i.job_card_id,
       kept.code as duplicate_of, i.zatca_status, i.zatca_profile
  from invoices i
  left join invoices kept on kept.id = i.job_card_duplicate_of and kept.org_id = i.org_id
 where i.org_id = :'org'
   and i.code in ('INV-2026-0004', 'INV-2026-0005') and i.deleted_at is null
 order by i.code;

-- 2.2 What the duplicate posted.
select e.org_id, e.code, e.entry_date, e.status, l.account_code, l.debit_halalas, l.credit_halalas
  from invoices i
  join journal_entries e on e.source = 'invoice' and e.source_id = i.id and e.org_id = i.org_id
  join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
 where i.org_id = :'org' and i.code = 'INV-2026-0005'
   and i.deleted_at is null and e.deleted_at is null
 order by l.sort;

-- 2.3 Payments and credit notes already against it. Must return nothing.
select 'payment' as kind, p.org_id, p.id, p.amount_halalas
  from invoices i
  join payments p on p.invoice_id = i.id and p.org_id = i.org_id and p.deleted_at is null
 where i.org_id = :'org' and i.code = 'INV-2026-0005' and i.deleted_at is null
union all
select 'credit note', c.org_id, c.id, c.total_halalas
  from invoices i
  join credit_notes c on c.invoice_id = i.id and c.org_id = i.org_id and c.deleted_at is null
 where i.org_id = :'org' and i.code = 'INV-2026-0005' and i.deleted_at is null;

-- 2.4 Balances before.
select org_id, code, name, balance_halalas from chart_of_accounts
 where org_id = :'org' and deleted_at is null
   and (type = 'Revenue' or account_type in ('asset_receivable', 'asset_cash') or code = '2100')
 order by code;

-- 2.5 Everything that moved the bank account.
select e.org_id, e.code, e.entry_date, e.source, e.ref, e.narration, e.created_by, e.created_at,
       l.debit_halalas, l.credit_halalas, e.reversed_entry_id
  from journal_lines l
  join journal_entries e on e.id = l.journal_entry_id and e.org_id = l.org_id
 where l.org_id = :'org' and l.account_code = '1010' and e.deleted_at is null
 order by e.entry_date, e.created_at;

rollback;
```

`server/tests/duplicate-invoice-procedure.test.ts` reads this block from this file
and runs it as the application role and as the admin role, with a second
organization that holds the same invoice codes.

Go on with A only if **all** of these hold. Otherwise stop and record what
differs:

1. Query 2.0 returned one row: this workshop, read-only, as a role that does not
   bypass row-level security.
2. `INV-2026-0005` is `unpaid` with a total of 11,500 halalas (115.00 SAR: 100.00
   net, 15.00 VAT), `paid_halalas` is 0,
   and `duplicate_of` names the other invoice.
3. Both invoices carry the same `job_card_id`, and the workshop confirms that the
   work was done and sold **once**.
4. `INV-2026-0005` is the wrong one of the two. If the customer was sent, or paid,
   `INV-2026-0005` and not the other, credit the other one instead: the figures
   below are the same, the documents are not.
5. Query 2.3 returns nothing. If the duplicate was paid, a full credit note makes
   the money refundable, and a refund needs its own approval.
6. The current month is open in the ledger. A credit note is posted on the day it
   is issued, never back-dated into the invoice's month. If that month's VAT return
   was filed, the reduction belongs in the current return.

## 3. A: crediting the duplicate

These are the product's own actions. Do not write SQL for any of this.

| Step | On screen | API |
| --- | --- | --- |
| 1 | Refund Management: raise a credit note for `INV-2026-0005`, reason "cancellation", for everything still creditable | `POST /api/v1/invoices/INV-2026-0005/credit-notes` with `{"reasonCode":"cancellation","reason":"Duplicate of INV-2026-0004 for the same job. Approved by <name>, <date>."}` |
| 2 | Check the draft: 100.00 net, 15.00 VAT, 115.00 total. If not, cancel the draft and stop | `GET /api/v1/credit-notes/<id>` |
| 3 | Issue the credit note, by a person whose approval ceiling covers it | `POST /api/v1/credit-notes/<id>/issue` |

Step 1 needs edit rights on invoices. A draft credit note changes no figure and
can be cancelled. **Step 3 is the point of no return.** On an environment
connected to ZATCA it also sends the note to the authority.

Step 3 posts one new entry, dated that day, that points back at the invoice's own:

| Account | Debit | Credit |
| --- | --- | --- |
| Revenue (the same accounts the invoice credited) | 100.00 | |
| 2100 Output VAT Payable | 15.00 | |
| Accounts receivable | | 115.00 |

The invoice's own entry is not touched.

## 4. A: expected figures

| Figure | Before | After | Change |
| --- | --- | --- | --- |
| Ledger revenue | 600.00 | 500.00 | −100.00 |
| Accounts receivable | R | R − 115.00 | −115.00 |
| 2100 Output VAT Payable | V | V − 15.00 | −15.00 |
| 1010 Bank | −100.00 | −100.00 | none |
| `INV-2026-0005` status, balance | unpaid, 115.00 | credited, 0.00 | |
| The kept invoice | as it was | as it was | none |

R and V are the balances query 2.4 returned. Run section 2 again afterwards and
file both outputs. `server/tests/invoice-correctness.test.ts` ("reads 600 for 500
of sales…") rebuilds this case and runs these steps through the API.

**If it goes wrong.** An issued credit note is not deleted or reversed. If the
wrong invoice was credited, credit the other one as well: that releases the job
card, and the job is invoiced once more, correctly. Do not reverse the credit
note's journal entry by hand; that would leave the documents and the ledger
saying different things.

## 5. B: the bank balance of −100

A bank account may truly be overdrawn, so −100 is not wrong in itself. Query 2.5
shows the entry that caused it. **Nothing is reversed until these are answered in
writing:**

1. Which entry is it, who posted it, and what for? It is expected to be a manual
   entry (`source` empty) made during the audit.
2. Does the bank statement show 100.00 leaving the account that day?
   - **Yes:** the entry is right and must stay. What is missing is the money that
     was in the account to begin with, or a receipt never recorded. Record that,
     with its own evidence, as an opening balance or a receipt.
   - **No:** the entry records something that did not happen. Reverse it.
3. What is on its other side? A reversal undoes that too. If it was an expense,
   profit rises by 100.00.
4. Has it been reversed already? (`reversed_entry_id` on a later entry.)

If the answer is to reverse, a person with accounting approval rights uses the
product's reversal. No screen offers it yet, so it is an API call:

`POST /api/v1/accounting/journal-entries/<entry id>/reverse` with
`{"reason":"<what was wrong>. Approved by <name>, <date>."}`

It posts the mirror entry, dated today. Expected: 1010 goes from −100.00 to 0.00,
the other account moves back by 100.00, and the original entry stays. The product
allows one reversal per entry and none of a reversal; if the reversal was the
mistake, post the entry again as a new one.

## 6. What stops this from happening again

- **Duplicates.** One live invoice per job card and per estimate, decided by unique
  indexes, so two requests at once cannot both succeed. A flagged duplicate that is
  still live also holds its job, and is marked on the invoice list and record.
- **Bank and cash.** A manual entry or a reversal that would leave a bank or cash
  account below zero is refused until the poster confirms it, and the audit record
  keeps the account and the balance.

## 7. Approval

Not to be executed without both lines for the part concerned.

| Part | Approved by (owner) | Date | Executed by | Date | Output of section 2 filed at |
| --- | --- | --- | --- | --- | --- |
| A. Credit note for `INV-2026-0005` | | | | | |
| B. Bank account 1010 | | | | | |
