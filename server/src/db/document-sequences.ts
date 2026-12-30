/** Org-wide document numbering and the invoice hash-chain head.
 *
 *  Every document code used to be `count(*) + 1` over its own table. Under RLS
 *  a branch-scoped caller counted only its own branch's rows while the unique
 *  index it had to satisfy is `(org_id, code)`, so two branches proposed the
 *  same code and the second got a 409; two concurrent requests raced on the
 *  same count; and the yearly formats never reset. `document_sequences`
 *  (`drizzle/0029`) replaces the count with one counter row per
 *  (org, document type, period), and this module is the only thing that
 *  advances it.
 *
 *  FORMATS — unchanged from before, now guaranteed unique per org:
 *    INV-YYYY-NNNN, RCP-YYYY-NNNN, JE-YYYY-NNNN, CN-YYYY-NNNN   yearly. The
 *        number restarts at 0001 each calendar year, by the UTC year (as
 *        `getUTCFullYear` always decided it), because the year is already in
 *        the code. CN (credit notes, S3-T4) is allocated at draft creation,
 *        as INV is, so a cancelled draft leaves a gap in the CN series;
 *        Batch 6 may move allocation to issue if ZATCA requires it.
 *    EST-, PO-, REQ-, INS-CLM-, NWM-, NRQ-, NQT-, NOR-, BUD-NNNN   never reset: the
 *        format carries no year, and adding one would change visible codes.
 *    APT-YY-NNNNN  yearly, five digits: a booking (0204). Moved on by the SQL
 *        function `next_appointment_number()` and not by this module, because
 *        a customer books from the portal and their scope cannot see this
 *        table. It is taken after the bay's booking lock, and a booking takes
 *        no other sequence row.
 *    NNNN is zero-padded to four digits and widens naturally past 9999.
 *
 *  ATOMICITY — the counter is advanced by INSERT … ON CONFLICT DO UPDATE …
 *  RETURNING inside the caller's `withTenant` transaction, the same one that
 *  inserts the document. The row lock the upsert takes is held to commit,
 *  which is what serializes concurrent allocators in one org. Never call this
 *  on a separate connection: the document and its number must commit or roll
 *  back together.
 *
 *  GAPLESSNESS — a table row, not a PostgreSQL SEQUENCE, so a rolled-back
 *  request rolls its increment back too. Gaps come only from soft deletes.
 *  The cost is contention: every create of one document type in one org
 *  queues on one row until commit. The transactions are short; that is the
 *  price of a gapless tax-document series.
 *
 *  TENANCY — the org is `app_org()`, i.e. whatever `withTenant` SET LOCAL-ed,
 *  never an argument. The helper cannot be pointed at another tenant, and a
 *  missing context fails closed (NOT NULL violation on `org_id`) instead of
 *  numbering into NULL. The table's RLS is org-only by design (no r_branch):
 *  the number space belongs to the organization, and a branch-narrowed view of
 *  it is precisely the old bug.
 *
 *  LOCK ORDER — kept, so a future change does not introduce a deadlock:
 *    the document row (invoice / estimate FOR UPDATE)
 *      → one sequence row (INV | RCP | EST | … | INV-CHAIN)
 *      → chart_of_accounts rows (postJournalEntry)
 *      → the journal's sequence row.
 *  Since finance F1-03 a journal entry is numbered from `journal_sequences`
 *  (`accounting/journal-sequences.ts`, `INV/2026/00001`), which takes the
 *  place of the JE row below in every chain this note lists; the `JE` prefix
 *  numbers no new entry. The on-demand template seed `resolveAccounts` may
 *  run first inside postJournalEntry (an advisory lock on the organization,
 *  then inserts) — before the chart rows are locked, so the order holds.
 *  No transaction takes a document-type sequence row after the JE row. Checked
 *  against every postJournalEntry caller (invoice issue, payment, procurement
 *  receiving, credit-note issue and refund). A deadlock would surface as
 *  40P01 → 500, not as a wrong number.
 *
 *  Credit notes (S3-T4) keep that order:
 *    create      the CN sequence row only (the invoice is read, not locked —
 *                a draft reserves nothing and is re-validated at issue);
 *    issue       invoice FOR UPDATE → credit_note FOR UPDATE
 *                  → chart_of_accounts (the 2300 provisioning insert, then
 *                    postJournalEntry's lock) → the JE sequence row;
 *    refund      the same order as issue;
 *    cancel      the credit_note row only.
 *
 *  ZATCA Phase 2 (`drizzle/0047`) keeps the same order:
 *    invoice issue   invoice (read at the version it was loaded) → INV-CHAIN
 *                      → zatca_submissions insert → chart_of_accounts → JE;
 *    credit issue    invoice FOR UPDATE → credit_note FOR UPDATE → INV-CHAIN
 *                      (an onboarded org's notes are chained) → submissions
 *                      insert → chart_of_accounts → JE;
 *    queue apply     zatca_submissions FOR UPDATE, then the document:
 *                      invoice FOR UPDATE; or invoice → credit_note FOR
 *                      UPDATE (the invoice first, as the issue and refund
 *                      routes take them — a standard note's deferred effects
 *                      move the invoice); or debit_note → credit_note FOR
 *                      UPDATE for a debit-note reversal; or the debit_note
 *                      alone (it never touches its invoice) →
 *                      chart_of_accounts → JE. It
 *                      never takes INV-CHAIN, and an issue only inserts a new
 *                      submission row, so issue and apply cannot cycle.
 *    debit issue     invoice FOR UPDATE → debit_note FOR UPDATE → INV-CHAIN
 *                      → submissions insert → chart_of_accounts → JE;
 *    reversal issue  debit_note FOR UPDATE → credit_note FOR UPDATE (the
 *                      invoice is read for buyer data, never locked) →
 *                      INV-CHAIN → submissions insert → chart_of_accounts → JE;
 *    reversal refund debit_note FOR UPDATE → credit_note FOR UPDATE →
 *                      chart_of_accounts → JE;
 *    queue lease     the zatca_submissions row alone, released before the
 *                      network call — no lock is held across Fatoora.
 *
 *  Card payments keep the same order around the gateway rows:
 *    capture, apply  gateway_payment FOR UPDATE → invoice FOR UPDATE → the
 *                      ledger, as a counter payment;
 *    card refund     to reserve: gateway_payment → invoice → credit_note →
 *                      gateway_refund; to book: invoice → credit_note →
 *                      gateway_refund → the ledger. No lock is held across the
 *                      gateway call.
 *  An issue inserts its submission row (a fresh key) and never locks an
 *  existing one, so issue and apply cannot wait on each other in a cycle.
 */
import { matchingNumberOf } from '@salis/contract'
import { and, eq, sql } from 'drizzle-orm'
import { documentSequences } from './schema'
import type { Tx } from './tenant'

/** Every prefix this module numbers. Only generated documents: master-data
 *  codes (SUP, WRN, ZN, TRN, EMP) are still counted in `writers.ts`. */
export type SequencePrefix =
  | 'INV'
  | 'RCP'
  | 'CN'
  | 'DN'
  /* Legacy: entries posted before finance F1-03. New postings are numbered
   * per journal (`accounting/journal-sequences.ts`). */
  | 'JE'
  | 'EST'
  | 'REQ'
  /* ── Wave 3 payer flows ── fleet statements, release overrides; insurance
   * claims, authorizations and remittances. Yearly. */
  | 'STM'
  | 'RLO'
  | 'CLM'
  | 'AUTH'
  | 'RMT'
  | 'PO'
  | 'INS-CLM'
  /* ── NS7 insurance cases ── INS-INC-NNNN, INS-RAA-NNNN, INS-SUP-NNNN —
   * incident numbers, repair authorisations and claim supplements, allocated
   * at creation like every other generated document here. Never reset. */
  | 'INS-INC'
  | 'INS-RAA'
  | 'INS-SUP'
  /* ── end NS7 ── */
  /* ── repair authorization workspace ── RAC-NNNN case numbers and RAUTH-NNNN
   * authorization numbers, allocated at creation / approval. Never reset. */
  | 'RAC'
  | 'RAUTH'
  /* ── end repair authorization ── */
  | 'NWM'
  | 'NRQ'
  | 'NQT'
  | 'NOR'
  /* ── BLK-013 pack R: call center ── CALL-YYYY-NNNN, yearly, a call log's
   * code. Allocated at creation like every other generated document here. */
  | 'CALL'
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ──
   * Supplier bills, BILL-YYYY-NNNN, allocated yearly at draft creation like
   * INV and CN. A voided draft keeps its number (a gap, never a reuse). */
  | 'BILL'
  /* ── end pack S ── */
  /* Budgets, BUD-NNNN, never reset (drizzle/0074). Was `count(*) + 1`, which
   * concurrent creates raced into budgets_org_code_idx. */
  | 'BUD'
  /* Part warranty claims against a supplier or the OEM, PWC-NNNN, never
   * reset (GL-07). Allocated when the claim is raised. */
  | 'PWC'
  /* Sales targets, TGT-NNNN, never reset (V5-10, drizzle/0090). The org's
   * revenue goal per period; the counter's row lock serialises concurrent
   * creates so the second does not collide on sales_targets_org_code_idx. */
  | 'TGT'
  /* Expenses, EXP-NNNN, never reset (FI11, drizzle/0192). Allocated when an
   * expense is recorded, in the format rows already carry; 0192's resync
   * teaches the counter the codes a tenant already holds. */
  | 'EXP'
  /* Repair guides written in the workshop, RG-NNNN, never reset (0214). An
   * imported guide keeps the code it came with. */
  | 'RG'
  /* ── C4 spare parts flow (drizzle/0228) ── PR-YYYY-NNNN parts requests,
   * RFQ-YYYY-NNNN requests for quotation, GRN-YYYY-NNNN goods receipts and
   * RTN-YYYY-NNNN supplier returns; yearly, allocated at creation. */
  | 'PR'
  | 'RFQ'
  | 'GRN'
  | 'RTN'
  /* ── end C4 ── */

/** The doc_type of the invoice hash-chain head row. Not a code prefix. */
const INVOICE_CHAIN = 'INV-CHAIN'

/** Advances the org's counter for (docType, period) and returns the new value.
 *  The first allocation inserts the row at 1; every later one increments it.
 *  The row stays locked until the caller's transaction ends. */
async function allocate(tx: Tx, docType: string, period: number): Promise<number> {
  const [row] = await tx
    .insert(documentSequences)
    .values({ orgId: sql`app_org()`, docType, period, lastValue: 1 })
    .onConflictDoUpdate({
      target: [documentSequences.orgId, documentSequences.docType, documentSequences.period],
      set: { lastValue: sql`${documentSequences.lastValue} + 1`, updatedAt: sql`now()` },
    })
    .returning({ value: documentSequences.lastValue })
  if (!row) throw new Error(`document_sequences: no row returned for ${docType}/${period}`)
  return Number(row.value)
}

/** The next code for `prefix`, unique within the caller's organization.
 *
 *  One `year` value feeds both the counter key and the printed code, so the
 *  two can never disagree across midnight on 31 December. */
export async function nextDocumentCode(
  tx: Tx,
  prefix: SequencePrefix,
  opts: { yearly: boolean },
): Promise<string> {
  const year = new Date().getUTCFullYear()
  const n = await allocate(tx, prefix, opts.yearly ? year : 0)
  const pad = String(n).padStart(4, '0')
  return opts.yearly ? `${prefix}-${year}-${pad}` : `${prefix}-${pad}`
}

/** The organization's next matching number (finance F1-07, Odoo's
 *  `account.full.reconcile` name): `A00001`, `A00002`, … gapless per
 *  organization and never reset, from the same counter table as every
 *  document code, under its own key (`MATCH`, period 0). Taken by the
 *  matching engine inside the reconciling transaction, after the lines'
 *  reconcile-state rows, so it is the last lock a reconcile takes. */
export async function nextMatchingNumber(tx: Tx): Promise<string> {
  return matchingNumberOf(await allocate(tx, 'MATCH', 0))
}

/** Locks the org's invoice hash-chain head and returns the previous hash — the
 *  hash_self of the org's last chained document, or null for an empty chain —
 *  and the ICV the document being chained now takes.
 *
 *  `orgId` is the document's own org. For every staff scope RLS's WITH CHECK
 *  pins it to `app_org()` anyway, so it cannot reach another tenant's chain;
 *  it matters only for the platform scope, where a superadmin issuing another
 *  org's invoice must extend *that* org's chain, not their own.
 *
 *  `chain_hash` is not in the SET list, so RETURNING yields the head as it was
 *  before this statement, while `last_value` comes back already incremented:
 *  it is the chain's length including this document, which is exactly ZATCA's
 *  invoice counter value (KSA-16) for it. The upsert's row lock is held to
 *  commit: a concurrent issuer in the same org waits here, then reads the
 *  hash and count this transaction wrote — which is what makes the chain
 *  linear and the ICVs gapless (a rollback returns both).
 *
 *  Phase 2 (`drizzle/0047`) chains credit notes through the same head for an
 *  onboarded org; the lock order stays document row(s) → INV-CHAIN →
 *  chart_of_accounts → JE sequence. */
export async function lockChain(tx: Tx, orgId: string): Promise<{ previousHash: string | null; icv: number }> {
  const [row] = await tx
    .insert(documentSequences)
    .values({ orgId, docType: INVOICE_CHAIN, period: 0, lastValue: 1, chainHash: null })
    .onConflictDoUpdate({
      target: [documentSequences.orgId, documentSequences.docType, documentSequences.period],
      set: { lastValue: sql`${documentSequences.lastValue} + 1`, updatedAt: sql`now()` },
    })
    .returning({ hash: documentSequences.chainHash, icv: documentSequences.lastValue })
  if (!row) throw new Error('document_sequences: the invoice chain head could not be locked')
  return { previousHash: row.hash ?? null, icv: Number(row.icv) }
}

/** `lockChain`, for a caller that needs only the previous hash. */
export async function lockInvoiceChain(tx: Tx, orgId: string): Promise<string | null> {
  return (await lockChain(tx, orgId)).previousHash
}

/** Moves the org's chain head to `hash`. Must follow `lockInvoiceChain` in the
 *  same transaction; zero rows updated means it did not, which is a
 *  programming error rather than a request error. */
export async function advanceInvoiceChain(tx: Tx, orgId: string, hash: string): Promise<void> {
  const rows = await tx
    .update(documentSequences)
    .set({ chainHash: hash, updatedAt: sql`now()` })
    .where(
      and(
        eq(documentSequences.orgId, orgId),
        eq(documentSequences.docType, INVOICE_CHAIN),
        eq(documentSequences.period, 0),
      ),
    )
    .returning({ orgId: documentSequences.orgId })
  if (rows.length === 0) {
    throw new Error('document_sequences: advanceInvoiceChain without lockInvoiceChain')
  }
}
