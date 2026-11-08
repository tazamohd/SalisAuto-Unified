/** Receivables and payables as an accountant sees them — Phase 2 of
 *  docs/plans/FINANCE_ODOO_PARITY_PLAN.md.
 *
 *   - GET  /accounting/reports/aging            AR and AP, five buckets   accounting:v
 *   - GET  /accounting/reports/partner-ledger   one partner's statement   accounting:v
 *   - GET  /accounting/customer-payments        money received on account accounting:v
 *   - POST /accounting/customer-payments        record it, allocate some  payments:c + accounting:v
 *   - POST /accounting/customer-payments/:id/allocations  allocate more   payments:c + accounting:v
 *   - GET  /accounting/internal-transfers       the transfer list         accounting:v
 *   - POST /accounting/internal-transfers       cash ↔ bank               accounting:c
 *
 *  Modelled on `routes/payables.ts`, which is the house style for a bespoke
 *  money route: an `Idempotency-Key` on everything that moves money, the
 *  approval ceiling, row locks taken in a stated order, `withTenant` on every
 *  read, `writeAudit` on every write, and the server's own sentence as the
 *  refusal.
 *
 *  ── What was reused rather than rebuilt ─────────────────────────────────
 *
 *  **The aging computation.** `accounting/aging.ts` holds the one copy of the
 *  five-bucket CASE that `GET /accounting/payables/summary` has computed since
 *  pack S; both that endpoint and this one call it. Five buckets, not the
 *  plan's four: `AP_AGING_BUCKETS` already named five, `apAgingBucket` in the
 *  contract already mirrored five, and a test already held the two together. A
 *  four-bucket receivables shape beside a five-bucket payables shape would be
 *  two vocabularies for one question.
 *
 *  **Settling an invoice.** An allocation does not touch `invoices.paid_halalas`,
 *  `invoices.status`, the receipt or the posting itself. It calls
 *  `settleInvoice` in `routes/invoices.ts` — the function `POST
 *  /invoices/:id/payments` and `POST /receipts` already share — with one extra
 *  argument naming the account the money comes from. That keeps one writer of
 *  an invoice's paid total, which is the figure every receivables report reads.
 *
 *  ── The money model for an unallocated payment ──────────────────────────
 *
 *  Cash is recognised once, when it arrives, and never again:
 *
 *    receive  Dr 1000 Cash & Bank            / Cr 2400 Customer Advances
 *    allocate Dr 2400 Customer Advances      / Cr 1100 Accounts Receivable
 *
 *  Fully allocated, 2400 nets to zero and the pair is the Dr 1000 / Cr 1100
 *  that a counter payment posts in one entry. Partly allocated, 2400 carries
 *  exactly the money the workshop holds and has not yet earned the right to —
 *  which is what a liability is, and which is the figure that would be missing
 *  if an unapplied payment simply went unposted.
 *
 *  The receive entry is posted for the FULL amount even when allocations
 *  accompany it, and the allocations then move their part out of 2400 in the
 *  same transaction. Posting only the remainder to 2400 and the rest straight
 *  to cash would mean two shapes of entry for one event, and the shape would
 *  depend on how much the user happened to know at the time.
 *
 *  **2400, not 2300.** 2300 is Customer Refunds Payable
 *  (`accounting/credit-effects.ts`), 2200 Salaries Payable, 2210 Payroll
 *  Deductions Payable, 2150 Insurance Settlements Held. 2400 is the first free
 *  liability code. It is provisioned here, on first use, by the same
 *  `INSERT … ON CONFLICT DO NOTHING` that `ensureCustomerRefundsAccount` uses
 *  and for the same reason — rather than added to `PROVISIONED_ACCOUNTS`,
 *  because `accounting/posting.ts` is out of scope for this phase and because
 *  a code added to the catalogue shifts every row of the chart-of-accounts
 *  fixture comparison `seed-fidelity.test.ts` pins by index.
 *
 *  ── How allocation stays correct under concurrency ──────────────────────
 *
 *  1. The received payment row is taken `FOR UPDATE` first. Two requests
 *     allocating the same money serialise there, and the second re-reads an
 *     `allocated_halalas` that already includes the first.
 *  2. The allocation lines are sorted by invoice id before any invoice is
 *     touched, so two concurrent multi-invoice allocations take the invoice
 *     locks in the same order and cannot deadlock against each other.
 *  3. `settleInvoice` takes each invoice `FOR UPDATE` and re-checks the
 *     balance under that lock, so an allocation cannot overpay an invoice a
 *     counter payment settled a moment earlier.
 *  4. `payments_allocated_check` in the database holds
 *     `allocated_halalas ≤ amount_halalas` whatever the application believes,
 *     and `payment_allocations_payment_invoice_idx` makes a second allocation
 *     of one payment to one invoice a unique violation (409) rather than a
 *     doubled paid total.
 *  5. Both POSTs require an `Idempotency-Key`, so a timed-out retry returns
 *     the stored response instead of allocating again.
 *
 *  Every amount is an integer number of halalas end to end. Nothing here
 *  divides, so nothing rounds.
 *
 *  Lock order: payments (the received money) → invoices → chart_of_accounts
 *  (inside `postJournalEntry`) → the document sequences. Every other posting
 *  route starts at or after `invoices`, so none of them can meet this one
 *  head-on.
 *
 *  ── The reminder ladder is deliberately NOT here ────────────────────────
 *
 *  The plan lists "reminder ladder on overdue invoices" in this phase. It is
 *  not built: no schedule, no sender, no default, and no data model. Two
 *  parties have to answer first, and neither has. The owner has to say how many
 *  steps, on what days and over which channel (§6.4 of the plan says so in as
 *  many words — "this one touches customers, so it needs the owner's answer,
 *  not a default"). And counsel has to answer the open PDPL questions on
 *  notification consent recorded against **G-07** in
 *  `docs/gov-access/REGISTER.md`: the lawful basis for a payment reminder, and
 *  how long consent history is retained. `notify/customer-preferences.ts`
 *  already distinguishes `opted_out` from `preference` precisely because that
 *  distinction is the PDPL evidence. A ladder shipped with a default schedule
 *  would be a product sending unconsented messages to customers on a timer.
 *  See `docs/gov-access/reminder-ladder.md`.
 */
import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  AP_AGING_BUCKETS,
  LIQUID_FUNDS_CODE_RANGE,
  agingSide,
  customerPaymentCreate,
  formatSar,
  internalTransferCreate,
  isLiquidFundsCode,
  partnerKind as partnerKindSchema,
  paymentAllocationCreate,
  type AgingBucket,
  type PartnerKind,
} from '@salis/contract'
import { checkAllocationTotal, unallocatedHalalas } from '@salis/contract/rules'
import { payablesAging, receivablesAging, type AgingReport } from '../accounting/aging'
import { ACCOUNT, postJournalEntry } from '../accounting/posting'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { nextDocumentCode } from '../db/document-sequences'
import {
  chartOfAccounts,
  customers,
  internalTransfers,
  invoices,
  paymentAllocations,
  payments,
  suppliers,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { granted, requireApproval, requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { count } from '../present'
import { idempotencyKeyOf, once, settleInvoice } from './invoices'

export interface ReceivablesDeps {
  db: Database
}

const MODULE = 'accounting'

/** Money received from a customer and not yet applied to an invoice. A
 *  liability: the workshop holds it and has not yet earned it. */
export const CUSTOMER_ADVANCES_ACCOUNT = {
  code: '2400',
  name: 'Customer Advances',
  type: 'Liabilities',
  /* Odoo's technical type, required since finance F1-01 (`drizzle/0147`).
   * `liability_current`, exactly as `CUSTOMER_REFUNDS_ACCOUNT` (2300) carries
   * it — unapplied customer money is a current liability, and
   * `accountClassOf('liability_current')` is `'Liabilities'`, which the
   * 0147 trigger requires to agree with `type` above. */
  accountType: 'liability_current',
} as const

/** Creates account 2400 if the organization has none. The same shape as
 *  `ensureCustomerRefundsAccount`: org-level (`branch_id` null, visible to
 *  every branch under `r_branch`), in the caller's transaction, a no-op on a
 *  concurrent first use or an existing row. A soft-deleted 2400 also conflicts
 *  and nothing is inserted — `postJournalEntry` then refuses by name, which is
 *  right for an account somebody retired on purpose. */
async function ensureCustomerAdvancesAccount(tx: Tx, principal: Principal): Promise<void> {
  await tx
    .insert(chartOfAccounts)
    .values({
      id: ulid(),
      orgId: principal.orgId,
      branchId: null,
      code: CUSTOMER_ADVANCES_ACCOUNT.code,
      name: CUSTOMER_ADVANCES_ACCOUNT.name,
      type: CUSTOMER_ADVANCES_ACCOUNT.type,
      accountType: CUSTOMER_ADVANCES_ACCOUNT.accountType,
      balanceHalalas: 0,
      childrenCount: 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .onConflictDoNothing({ target: [chartOfAccounts.orgId, chartOfAccounts.code] })
}

/** Today in Riyadh, `YYYY-MM-DD`. "How late is this?" is asked in the
 *  workshop's own calendar, which observes no daylight saving — the same
 *  choice, for the same reason, as `riyadhToday` in `routes/payables.ts`. */
function riyadhToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function realDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** A `YYYY-MM-DD` query parameter, or the fallback. 400 with the field named
 *  when it is present and not a real date — a report run against a date the
 *  caller mistyped should refuse, not quietly answer about today. */
function dateParam(query: Record<string, unknown>, field: string, fallback: string): string {
  const raw = query[field]
  if (raw === undefined || raw === '') return fallback
  if (typeof raw !== 'string' || !realDate(raw)) {
    throw badRequest(`"${field}" must be a real YYYY-MM-DD date.`, field)
  }
  return raw
}

function parseOr400<T>(
  schema: {
    safeParse(
      v: unknown,
    ): { success: true; data: T } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } }
  },
  body: unknown,
  fallback: string,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? fallback, issue?.path.join('.') || undefined)
  }
  return parsed.data
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ------------------------------------------------------------ presentation */

function presentAging(side: 'receivable' | 'payable', report: AgingReport) {
  return {
    side,
    openCount: report.openCount,
    outstandingHalalas: report.outstandingHalalas,
    outstanding: formatSar(report.outstandingHalalas),
    overdueHalalas: report.overdueHalalas,
    overdue: formatSar(report.overdueHalalas),
    dueNext7DaysHalalas: report.dueNext7DaysHalalas,
    dueNext7Days: formatSar(report.dueNext7DaysHalalas),
    buckets: report.buckets.map((bucket) => ({
      ...bucket,
      balance: formatSar(bucket.balanceHalalas),
    })),
  }
}

type PaymentRow = typeof payments.$inferSelect

function presentReceivedPayment(row: PaymentRow) {
  const unallocated = unallocatedHalalas({
    amountHalalas: count(row.amountHalalas),
    allocatedHalalas: count(row.allocatedHalalas),
  })
  return {
    _id: row.id,
    customerId: row.customerId ?? null,
    paidOn: row.paidOn,
    method: row.method,
    reference: row.reference ?? null,
    note: row.note ?? null,
    amountHalalas: count(row.amountHalalas),
    amount: formatSar(count(row.amountHalalas)),
    allocatedHalalas: count(row.allocatedHalalas),
    allocated: formatSar(count(row.allocatedHalalas)),
    unallocatedHalalas: unallocated,
    unallocated: formatSar(unallocated),
    /* Derived here so three screens cannot each decide where the boundaries
     * are. `unallocated` is the state the queue is filtered on. */
    state:
      unallocated === count(row.amountHalalas)
        ? ('unallocated' as const)
        : unallocated === 0
          ? ('allocated' as const)
          : ('partially_allocated' as const),
  }
}

/** The received payment, live rows only, in the caller's tenant — RLS makes
 *  another organization's row a 404, never a 403. Only a row that names no
 *  invoice: a payment recorded against one invoice is that invoice's and has
 *  nothing to allocate. */
async function loadReceivedPayment(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<PaymentRow> {
  const base = tx
    .select()
    .from(payments)
    .where(and(eq(payments.id, id), isNull(payments.deletedAt), isNull(payments.invoiceId)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  const row = found[0]
  if (!row) throw notFound('Payment on account')
  return row
}

/* ---------------------------------------------------------------- the work */

/** Applies `lines` of `payment` to their invoices, and returns what moved.
 *
 *  The caller must already hold `payment` FOR UPDATE and must have provisioned
 *  2400 — both are stated here rather than done here because both belong to
 *  the transaction the caller owns, and doing them twice (the create path does
 *  them before it posts the receipt entry) would be two locks and two inserts
 *  for one event.
 */
async function applyAllocations(
  tx: Tx,
  request: FastifyRequest,
  principal: Principal,
  args: {
    payment: PaymentRow
    lines: readonly { invoiceId: string; amountHalalas: number }[]
    allocatedOn: string
  },
) {
  const failure = checkAllocationTotal({
    amountHalalas: count(args.payment.amountHalalas),
    allocatedHalalas: count(args.payment.allocatedHalalas),
    lines: args.lines,
  })
  if (failure) throw ruleViolated(failure.message, failure.field)

  /* Sorted before any invoice is touched: two concurrent allocations that name
   * overlapping invoices then take the locks in the same order and queue
   * instead of deadlocking. */
  const ordered = [...args.lines].sort((a, b) => (a.invoiceId < b.invoiceId ? -1 : a.invoiceId > b.invoiceId ? 1 : 0))

  /* One customer's money settles that customer's invoices.
   *
   * Only checkable when the payment names a customer: a walk-in payer who is
   * not a `customers` row has `customer_id` null, and there is nothing to
   * compare — the person at the counter said which invoices they were paying,
   * and the invoice's own balance check is the control. Where it IS checkable
   * it is checked, because allocating A's payment to B's invoice is never an
   * intention and the result reads as a settled invoice for ever. Done in one
   * read before any invoice is locked, so a refusal takes no locks: the ids
   * came from the caller and are not yet trusted.
   *
   * An invoice in another organization is invisible under RLS, so it does not
   * appear in `owners` and is refused here by the same sentence — one read
   * instead of two, and the message names the invoice rather than leaking
   * whether it exists elsewhere. */
  if (args.payment.customerId) {
    const owners = await tx
      .select({ id: invoices.id, code: invoices.code, customerId: invoices.customerId })
      .from(invoices)
      .where(
        and(
          inArray(invoices.id, ordered.map((line) => line.invoiceId)),
          isNull(invoices.deletedAt),
        ),
      )
    const byId = new Map(owners.map((row) => [row.id, row]))
    for (const line of ordered) {
      const invoice = byId.get(line.invoiceId)
      if (!invoice || invoice.customerId !== args.payment.customerId) {
        throw ruleViolated(
          `${invoice?.code ?? line.invoiceId} is not an invoice of the customer this payment came from. A payment settles that customer's own invoices.`,
          'allocations',
        )
      }
    }
  }

  const applied: {
    allocationId: string
    invoiceId: string
    invoiceCode: string | null
    amountHalalas: number
    amount: string
  }[] = []

  for (const line of ordered) {
    /* `settleInvoice` locks the invoice, re-checks the balance under that
     * lock, moves the paid total and the status, writes the `payments` row and
     * the receipt, and posts — with the counter account swapped to 2400,
     * because the cash was recognised when this money arrived. */
    const settled = await settleInvoice(tx, request, principal, line.invoiceId, {
      amountHalalas: line.amountHalalas,
      method: args.payment.method,
      paidOn: args.allocatedOn,
      reference: args.payment.reference ?? undefined,
      note: args.payment.note ?? undefined,
      via: 'allocation',
      fromAccountCode: CUSTOMER_ADVANCES_ACCOUNT.code,
    })
    const allocationId = ulid()
    await tx.insert(paymentAllocations).values({
      id: allocationId,
      orgId: principal.orgId,
      /* The received payment's branch, not the caller's: an allocation belongs
       * with the money it splits, and `r_branch` shows both or neither. */
      branchId: args.payment.branchId,
      paymentId: args.payment.id,
      invoiceId: settled.payment.invoiceId ?? line.invoiceId,
      settlementPaymentId: settled.payment.id,
      amountHalalas: line.amountHalalas,
      allocatedOn: args.allocatedOn,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    applied.push({
      allocationId,
      invoiceId: settled.payment.invoiceId ?? line.invoiceId,
      invoiceCode: settled.invoice?.code ?? null,
      amountHalalas: line.amountHalalas,
      amount: formatSar(line.amountHalalas),
    })
  }

  const total = ordered.reduce((sum, line) => sum + line.amountHalalas, 0)
  const [after] = await tx
    .update(payments)
    .set({
      allocatedHalalas: count(args.payment.allocatedHalalas) + total,
      updatedBy: principal.userId,
    })
    .where(and(eq(payments.id, args.payment.id), eq(payments.version, args.payment.version)))
    .returning()
  if (!after) throw conflict('This payment changed since you loaded it.')

  return { payment: after, applied, totalHalalas: total }
}

export function registerReceivablesRoutes(app: FastifyInstance, deps: ReceivablesDeps): void {
  /* ------------------------------------------------------------- aging */

  /** `GET /accounting/reports/aging?side=receivable|payable|both&asOf=`
   *
   *  Five buckets per side, computed in SQL over every open document in the
   *  caller's scope (§A10). `both` is the default, because the report drawer
   *  renders the two side by side and two requests for one view would show a
   *  receivable and a payable as of two different instants. */
  app.get('/accounting/reports/aging', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const asOf = dateParam(query, 'asOf', riyadhToday())
    const sideRaw = query.side === undefined || query.side === '' ? 'both' : query.side
    const parsedSide = agingSide.safeParse(sideRaw)
    if (!parsedSide.success) {
      throw badRequest('"side" must be receivable, payable or both.', 'side')
    }
    const side = parsedSide.data

    return withTenant(deps.db, principal, async (tx) => ({
      asOf,
      /* The bucket vocabulary travels with the report, so a screen renders the
       * five columns the server computed rather than a list of its own. */
      buckets: AP_AGING_BUCKETS as readonly AgingBucket[],
      receivable:
        side === 'payable' ? null : presentAging('receivable', await receivablesAging(tx, asOf)),
      payable: side === 'receivable' ? null : presentAging('payable', await payablesAging(tx, asOf)),
    }))
  })

  /* ---------------------------------------------------- partner ledger */

  /** `GET /accounting/reports/partner-ledger?partnerKind=&partnerId=&from=&to=`
   *
   *  One partner's statement: every document that created an obligation and
   *  every payment that discharged it, in date order, with a running balance.
   *
   *  **The running balance is a window function, not a client loop.** `sum(…)
   *  over (order by …)` in Postgres over the whole period, so the balance on
   *  row 40 is right whether or not the client ever asked for rows 1–39. A
   *  client that accumulated a page of rows would print a statement whose
   *  opening balance was wherever the page happened to start (§A10).
   *
   *  **Sign convention**, stated once because a statement that gets it
   *  backwards still adds up: a positive balance is what the partner owes
   *  *us* on the receivable side, and what *we* owe them on the payable side.
   *  So a customer invoice is `+`, a customer payment and a credit note `−`;
   *  a supplier bill is `+` and a payment to the supplier `−`. Each side's
   *  balance therefore reads "outstanding", never "net of direction".
   *
   *  **A payment on account appears in full, allocated or not.** The row that
   *  arrives is the money the customer sent, so the statement credits all of
   *  it; the settlement rows an allocation produces are excluded, or the same
   *  riyal would appear twice. The unallocated part is still the customer's
   *  money and belongs on their account — a statement that credited only the
   *  applied part would tell a customer who paid SAR 300,000 that they had
   *  paid 50,000, which is the opposite of what a current account is for.
   *  Which invoices it was applied to is
   *  `GET /accounting/customer-payments/:id/allocations`.
   *
   *  `from` defaults to the start of the current year and `to` to today, so a
   *  bare request is a year-to-date statement rather than the whole history of
   *  the partner.
   */
  app.get('/accounting/reports/partner-ledger', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const parsedKind = partnerKindSchema.safeParse(query.partnerKind)
    if (!parsedKind.success) throw badRequest('"partnerKind" must be customer or supplier.', 'partnerKind')
    const kind: PartnerKind = parsedKind.data
    const partnerId = typeof query.partnerId === 'string' ? query.partnerId.trim() : ''
    if (!partnerId) throw badRequest('"partnerId" names the partner the statement is for.', 'partnerId')
    const today = riyadhToday()
    const to = dateParam(query, 'to', today)
    const from = dateParam(query, 'from', `${today.slice(0, 4)}-01-01`)
    if (from > to) throw badRequest('"from" cannot be after "to".', 'from')

    return withTenant(deps.db, principal, async (tx) => {
      /* The partner itself first, so an id in another tenant (or one that was
       * retired) is a 404 before any aggregate is computed. */
      let partnerName: string
      if (kind === 'customer') {
        const [row] = await tx
          .select({ name: customers.name })
          .from(customers)
          .where(and(eq(customers.id, partnerId), isNull(customers.deletedAt)))
          .limit(1)
        if (!row) throw notFound('Customer')
        partnerName = row.name
      } else {
        const [row] = await tx
          .select({ name: suppliers.name })
          .from(suppliers)
          .where(and(eq(suppliers.id, partnerId), isNull(suppliers.deletedAt)))
          .limit(1)
        if (!row) throw notFound('Supplier')
        partnerName = row.name
      }

      /* Opening balance: everything before `from`, as one figure from the
       * server. The running balance below starts from it, so the statement is
       * a continuous ledger rather than a window that pretends the partner
       * owed nothing the day before it begins. */
      const movements =
        kind === 'customer'
          ? sql`
              select i.issued_at::date            as on_date,
                     'invoice'                    as kind,
                     i.code                       as doc_code,
                     i.id                         as doc_id,
                     i.total_halalas              as signed_halalas,
                     coalesce(i.notes, '')        as memo
                from invoices i
               where i.customer_id = ${partnerId}
                 and i.deleted_at is null
                 and i.issued_at is not null
                 and i.status not in ('draft', 'cancelled', 'rejected', 'pending_clearance')
              union all
              select p.paid_on                    as on_date,
                     'payment'                    as kind,
                     coalesce(i.code, '')         as doc_code,
                     p.id                         as doc_id,
                     -p.amount_halalas            as signed_halalas,
                     coalesce(p.reference, '')    as memo
                from payments p
                left join invoices i on i.id = p.invoice_id and i.deleted_at is null
               where p.deleted_at is null
                 and coalesce(p.customer_id, i.customer_id) = ${partnerId}
                 -- An allocation writes a second payments row against the
                 -- invoice; counting both it and its parent would show the
                 -- money twice. The parent (invoice_id null) is the money that
                 -- arrived, so the settlement rows an allocation produced are
                 -- excluded. A plain counter payment has no allocation row
                 -- and is counted.
                 and not exists (
                   select 1 from payment_allocations a
                    where a.settlement_payment_id = p.id and a.deleted_at is null
                 )
              union all
              select c.issued_at::date            as on_date,
                     'credit_note'                as kind,
                     c.code                       as doc_code,
                     c.id                         as doc_id,
                     -c.total_halalas             as signed_halalas,
                     c.reason                     as memo
                from credit_notes c
               where c.customer_id = ${partnerId}
                 and c.deleted_at is null
                 and c.issued_at is not null
                 and c.status not in ('draft', 'cancelled')`
          : sql`
              select b.bill_date                  as on_date,
                     'supplier_bill'              as kind,
                     b.code                       as doc_code,
                     b.id                         as doc_id,
                     b.gross_halalas              as signed_halalas,
                     coalesce(b.notes, '')        as memo
                from supplier_bills b
               where b.supplier_id = ${partnerId}
                 and b.deleted_at is null
                 and b.status in ('posted', 'partially_paid', 'paid')
              union all
              select sp.paid_on                   as on_date,
                     'supplier_payment'           as kind,
                     b.code                       as doc_code,
                     sp.id                        as doc_id,
                     -sp.amount_halalas           as signed_halalas,
                     coalesce(sp.reference, '')   as memo
                from supplier_bill_payments sp
                join supplier_bills b on b.id = sp.supplier_bill_id and b.deleted_at is null
               where sp.deleted_at is null
                 and b.supplier_id = ${partnerId}`

      const [opening] = await rows<{ value: string | number | null }>(
        tx,
        sql`select coalesce(sum(signed_halalas), 0)::bigint as value
              from (${movements}) m
             where m.on_date < ${from}::date`,
      )
      const openingHalalas = Number(opening?.value ?? 0)

      /* 500 lines is a screen limit, not a ledger one — the same limit
       * `account-activity` uses. The totals above and below cover every line
       * in the period whether or not it is listed, and `truncated` tells the
       * screen to say so rather than letting the reader assume the list is
       * complete. */
      const LIMIT = 500
      const lines = await rows<{
        on_date: string
        kind: string
        doc_code: string
        doc_id: string
        signed_halalas: string | number
        memo: string
        running: string | number
      }>(
        tx,
        sql`select m.on_date::text                                       as on_date,
                   m.kind,
                   m.doc_code,
                   m.doc_id,
                   m.signed_halalas,
                   m.memo,
                   ${openingHalalas}::bigint
                     + sum(m.signed_halalas) over (
                         order by m.on_date, m.kind, m.doc_code, m.doc_id
                         rows between unbounded preceding and current row
                       )                                                  as running
              from (${movements}) m
             where m.on_date >= ${from}::date and m.on_date <= ${to}::date
             order by m.on_date, m.kind, m.doc_code, m.doc_id
             limit ${LIMIT + 1}`,
      )
      const truncated = lines.length > LIMIT
      const listed = truncated ? lines.slice(0, LIMIT) : lines

      /* The period's own totals, over every line in it — not over `listed`. */
      const [periodTotals] = await rows<{ charged: string | number; settled: string | number }>(
        tx,
        sql`select coalesce(sum(signed_halalas) filter (where signed_halalas > 0), 0)::bigint as charged,
                   coalesce(-sum(signed_halalas) filter (where signed_halalas < 0), 0)::bigint as settled
              from (${movements}) m
             where m.on_date >= ${from}::date and m.on_date <= ${to}::date`,
      )
      const chargedHalalas = Number(periodTotals?.charged ?? 0)
      const settledHalalas = Number(periodTotals?.settled ?? 0)
      const closingHalalas = openingHalalas + chargedHalalas - settledHalalas

      return {
        partnerKind: kind,
        partnerId,
        partnerName,
        period: { from, to },
        totals: {
          openingHalalas,
          opening: formatSar(openingHalalas),
          chargedHalalas,
          charged: formatSar(chargedHalalas),
          settledHalalas,
          settled: formatSar(settledHalalas),
          closingHalalas,
          closing: formatSar(closingHalalas),
        },
        truncated,
        rows: listed.map((line) => ({
          onDate: line.on_date,
          kind: line.kind,
          docCode: line.doc_code || null,
          docId: line.doc_id,
          signedHalalas: Number(line.signed_halalas),
          signed: formatSar(Number(line.signed_halalas)),
          balanceHalalas: Number(line.running),
          balance: formatSar(Number(line.running)),
          memo: line.memo || null,
        })),
      }
    })
  })

  /* --------------------------------------------- money received on account */

  /** `GET /accounting/customer-payments?state=unallocated|all&customerId=`
   *
   *  The queue of money received whose destination is not fully decided. The
   *  unallocated total is a server aggregate over every such payment in scope,
   *  not a sum of the page. */
  app.get('/accounting/customer-payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const state = query.state === 'all' ? 'all' : 'unallocated'
    const customerId = typeof query.customerId === 'string' && query.customerId ? query.customerId : null

    return withTenant(deps.db, principal, async (tx) => {
      const conditions = [isNull(payments.deletedAt), isNull(payments.invoiceId)]
      if (customerId) conditions.push(eq(payments.customerId, customerId))
      if (state === 'unallocated') {
        conditions.push(sql`${payments.allocatedHalalas} < ${payments.amountHalalas}`)
      }
      const found = await tx
        .select()
        .from(payments)
        .where(and(...conditions))
        .orderBy(asc(payments.paidOn))
        .limit(200)
      const [totals] = await rows<{ n: number; unallocated: string | number }>(
        tx,
        sql`select count(*)::int                                                   as n,
                   coalesce(sum(amount_halalas - allocated_halalas), 0)::bigint     as unallocated
              from payments
             where deleted_at is null
               and invoice_id is null
               and allocated_halalas < amount_halalas`,
      )
      return {
        /* Always the whole organization's open figure, whatever `state` or
         * `customerId` narrowed the list to: a KPI that moved when a filter
         * moved would be a filter total wearing a KPI's clothes. */
        openCount: Number(totals?.n ?? 0),
        unallocatedHalalas: Number(totals?.unallocated ?? 0),
        unallocated: formatSar(Number(totals?.unallocated ?? 0)),
        truncated: found.length === 200,
        rows: found.map(presentReceivedPayment),
      }
    })
  })

  /** `POST /accounting/customer-payments` — record money received, and apply
   *  as much of it as is already decided.
   *
   *  The gate is the one `POST /invoices/:id/payments` uses: `payments:c`, the
   *  grant that moves cash, plus sight of the books (`accounting:v`), under
   *  the `approvals` ceiling on the amount. Impersonation is refused before
   *  anything is read, as on every money route (OC-07). */
  app.post('/accounting/customer-payments', async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(customerPaymentCreate, request.body, 'Invalid payment.')
    const key = idempotencyKeyOf(request, 'Recording a payment on account')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: 'POST /accounting/customer-payments', status: 201, key },
        async () => {
          requireApproval(principal, input.amountHalalas, 'approvals')
          const today = riyadhToday()
          const receivedOn = input.receivedOn ?? today
          if (receivedOn > today) {
            throw ruleViolated(
              `A payment cannot be dated in the future (today is ${today}).`,
              'receivedOn',
            )
          }

          await ensureCustomerAdvancesAccount(tx, principal)

          const paymentId = ulid()
          const [received] = await tx
            .insert(payments)
            .values({
              id: paymentId,
              orgId: principal.orgId,
              branchId: principal.branchId,
              /* Null: this is money, not yet a settlement of any one invoice.
               * The column has been nullable since 0137 for exactly this. */
              invoiceId: null,
              customerId: input.customerId ?? null,
              paidOn: receivedOn,
              method: input.method,
              methodAr: null,
              reference: input.reference ?? null,
              amountHalalas: input.amountHalalas,
              allocatedHalalas: 0,
              note: input.note ?? null,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          if (!received) throw notFound('Payment')

          /* Cash in, recognised once, for the full amount. The allocations
           * below move their part out of 2400 in this same transaction. */
          await postJournalEntry(tx, principal, {
            entryDate: receivedOn,
            ref: input.reference ?? null,
            narration: `Payment on account from ${input.customerName}`,
            source: 'customer_payment',
            sourceId: paymentId,
            lines: [
              { accountCode: ACCOUNT.cash, debitHalalas: input.amountHalalas },
              { accountCode: CUSTOMER_ADVANCES_ACCOUNT.code, creditHalalas: input.amountHalalas },
            ],
          })

          const allocation =
            input.allocations.length > 0
              ? await applyAllocations(tx, request, principal, {
                  payment: received,
                  lines: input.allocations,
                  allocatedOn: receivedOn,
                })
              : { payment: received, applied: [], totalHalalas: 0 }

          await writeAudit(tx, {
            actor: principal,
            action: 'create',
            entity: 'payment',
            entityId: paymentId,
            after: {
              amountHalalas: input.amountHalalas,
              customerName: input.customerName,
              allocatedHalalas: count(allocation.payment.allocatedHalalas),
            },
            reason: input.note ?? null,
            ...metaOf(request),
          })

          return {
            payment: presentReceivedPayment(allocation.payment),
            customerName: input.customerName,
            allocations: allocation.applied,
          }
        },
      ),
    )
    reply.code(result.status)
    return result.body
  })

  /** `POST /accounting/customer-payments/:id/allocations` — apply more of an
   *  already-recorded payment.
   *
   *  No new cash: the money was recognised when it arrived. This moves it out
   *  of 2400 and into the receivables it settles. */
  app.post('/accounting/customer-payments/:id/allocations', async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(paymentAllocationCreate, request.body, 'Invalid allocation.')
    const key = idempotencyKeyOf(request, 'Allocating a payment')
    const { id } = request.params as { id: string }

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: 'POST /accounting/customer-payments/:id/allocations', status: 201, key },
        async () => {
          /* First lock, first thing: two allocations of the same money
           * serialise here and the second re-reads the first's total. */
          const received = await loadReceivedPayment(tx, id, { forUpdate: true })
          const unallocated = unallocatedHalalas({
            amountHalalas: count(received.amountHalalas),
            allocatedHalalas: count(received.allocatedHalalas),
          })
          if (unallocated <= 0) {
            throw conflict('This payment is already fully allocated.')
          }
          const today = riyadhToday()
          const allocatedOn = input.allocatedOn ?? today
          if (allocatedOn < String(received.paidOn)) {
            throw ruleViolated(
              `An allocation cannot be dated before the payment arrived (${received.paidOn}).`,
              'allocatedOn',
            )
          }
          if (allocatedOn > today) {
            throw ruleViolated(`An allocation cannot be dated in the future (today is ${today}).`, 'allocatedOn')
          }

          await ensureCustomerAdvancesAccount(tx, principal)
          const allocation = await applyAllocations(tx, request, principal, {
            payment: received,
            lines: input.allocations,
            allocatedOn,
          })

          await writeAudit(tx, {
            actor: principal,
            action: 'update',
            entity: 'payment',
            entityId: received.id,
            before: { allocatedHalalas: count(received.allocatedHalalas) },
            after: {
              allocatedHalalas: count(allocation.payment.allocatedHalalas),
              allocations: allocation.applied.map((row) => ({
                invoiceId: row.invoiceId,
                amountHalalas: row.amountHalalas,
              })),
            },
            reason: `allocated ${formatSar(allocation.totalHalalas)}`,
            ...metaOf(request),
          })

          return {
            payment: presentReceivedPayment(allocation.payment),
            allocations: allocation.applied,
          }
        },
      ),
    )
    reply.code(result.status)
    return result.body
  })

  /** `GET /accounting/customer-payments/:id/allocations` — what this money
   *  settled, and which invoice each slice went to. */
  app.get('/accounting/customer-payments/:id/allocations', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const received = await loadReceivedPayment(tx, id)
      const found = await tx
        .select()
        .from(paymentAllocations)
        .where(and(eq(paymentAllocations.paymentId, received.id), isNull(paymentAllocations.deletedAt)))
        .orderBy(asc(paymentAllocations.allocatedOn))
      const codes = found.length
        ? await tx
            .select({ id: invoices.id, code: invoices.code })
            .from(invoices)
            .where(inArray(invoices.id, found.map((row) => row.invoiceId)))
        : []
      const byId = new Map(codes.map((row) => [row.id, row.code]))
      return {
        payment: presentReceivedPayment(received),
        rows: found.map((row) => ({
          _id: row.id,
          invoiceId: row.invoiceId,
          invoiceCode: byId.get(row.invoiceId) ?? null,
          amountHalalas: count(row.amountHalalas),
          amount: formatSar(count(row.amountHalalas)),
          allocatedOn: row.allocatedOn,
        })),
      }
    })
  })

  /* ------------------------------------------------------ internal transfers */

  /** `GET /accounting/internal-transfers` — the list, most recent first. */
  app.get('/accounting/internal-transfers', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const found = await tx
        .select()
        .from(internalTransfers)
        .where(isNull(internalTransfers.deletedAt))
        .orderBy(sql`${internalTransfers.transferDate} desc, ${internalTransfers.code} desc`)
        .limit(100)
      /* The period figure is the server's, over every transfer in scope. */
      const [totals] = await rows<{ n: number; moved: string | number }>(
        tx,
        sql`select count(*)::int                                as n,
                   coalesce(sum(amount_halalas), 0)::bigint      as moved
              from internal_transfers
             where deleted_at is null`,
      )
      /* Which accounts a transfer may name, read from the live chart rather
       * than guessed by the form: the picker shows exactly what the server
       * will accept. */
      const accounts = await liquidAccounts(tx)
      return {
        count: Number(totals?.n ?? 0),
        movedHalalas: Number(totals?.moved ?? 0),
        moved: formatSar(Number(totals?.moved ?? 0)),
        accounts,
        truncated: found.length === 100,
        rows: found.map((row) => ({
          _id: row.id,
          code: row.code,
          transferDate: row.transferDate,
          fromAccountCode: row.fromAccountCode,
          toAccountCode: row.toAccountCode,
          amountHalalas: count(row.amountHalalas),
          amount: formatSar(count(row.amountHalalas)),
          reference: row.reference ?? null,
          note: row.note ?? null,
          journalEntryId: row.journalEntryId,
        })),
      }
    })
  })

  /** `POST /accounting/internal-transfers` — cash to bank, or bank to cash.
   *
   *  No money leaves the organization, so this is not the money-out gate a
   *  supplier payment takes; it is a ledger movement, under the accounting
   *  ceiling on the amount because emptying the till into an account is an
   *  amount somebody should be allowed to move.
   *
   *  **`accounting:c` OR `accounting:a`**, over a floor of `accounting:v`.
   *  `accounting:c` alone — which is what `POST /accounting/journal-entries`
   *  takes — locks the owner out: the matrix gives the owner `vax` and no `c`,
   *  and the first version of this route refused the owner with "the owner
   *  role may not create accounting". `routes/payables.ts` records the same
   *  trap on its pay route. Either grant is the right answer here because both
   *  are the ledger's own authority: the accountant posts (`c`), the owner
   *  authorises (`a`), and no new module id is invented for the pair.
   *
   *  An `Idempotency-Key` is required: a retried transfer would post twice and
   *  the books would show the same money in two places. */
  app.post('/accounting/internal-transfers', async (request, reply) => {
    const principal = principalOf(request)
    assertNotImpersonating(principal, 'payments')
    requirePermission(principal, MODULE, 'v')
    if (!granted(MODULE, 'c', principal.role) && !granted(MODULE, 'a', principal.role)) {
      /* Raises the refusal the matrix would have raised, naming the grant a
       * data-entry role would be expected to hold. */
      requirePermission(principal, MODULE, 'c')
    }
    const input = parseOr400(internalTransferCreate, request.body, 'Invalid transfer.')
    const key = idempotencyKeyOf(request, 'Recording an internal transfer')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: 'POST /accounting/internal-transfers', status: 201, key },
        async () => {
          requireApproval(principal, input.amountHalalas, MODULE)
          const today = riyadhToday()
          const transferDate = input.transferDate ?? today
          if (transferDate > today) {
            throw ruleViolated(`A transfer cannot be dated in the future (today is ${today}).`, 'transferDate')
          }

          /* Both accounts must be live Asset accounts in the liquid-funds
           * block, checked against the chart rather than inferred from the
           * code: "1010 looks like a bank account" is not the same statement
           * as "1010 exists and is an Asset". The refusal names the range,
           * because out of the box a tenant has only 1000 and has to open a
           * bank account of their own — which Phase 1 made possible. */
          const allowed = new Map((await liquidAccounts(tx)).map((row) => [row.code, row]))
          for (const [field, code] of [
            ['fromAccountCode', input.fromAccountCode],
            ['toAccountCode', input.toAccountCode],
          ] as const) {
            if (!isLiquidFundsCode(code) || !allowed.has(code)) {
              throw ruleViolated(
                `${code} is not a cash or bank account. A transfer moves money between live Asset accounts coded ${LIQUID_FUNDS_CODE_RANGE.first}–${LIQUID_FUNDS_CODE_RANGE.last}; this chart has ${
                  allowed.size === 0 ? 'none' : [...allowed.keys()].join(', ')
                }.`,
                field,
              )
            }
          }

          const id = ulid()
          /* Dr where the money went, Cr where it came from. One entry, and the
           * only posting this route makes. */
          const entryId = await postJournalEntry(tx, principal, {
            entryDate: transferDate,
            ref: input.reference ?? null,
            narration: `Internal transfer ${input.fromAccountCode} → ${input.toAccountCode}${
              input.note ? `: ${input.note}` : ''
            }`,
            source: 'internal_transfer',
            sourceId: id,
            lines: [
              { accountCode: input.toAccountCode, debitHalalas: input.amountHalalas },
              { accountCode: input.fromAccountCode, creditHalalas: input.amountHalalas },
            ],
          })

          const [row] = await tx
            .insert(internalTransfers)
            .values({
              id,
              orgId: principal.orgId,
              branchId: principal.branchId,
              code: await nextDocumentCode(tx, 'XFER', { yearly: true }),
              transferDate,
              fromAccountCode: input.fromAccountCode,
              toAccountCode: input.toAccountCode,
              amountHalalas: input.amountHalalas,
              reference: input.reference ?? null,
              note: input.note ?? null,
              journalEntryId: entryId,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          if (!row) throw notFound('Internal transfer')

          await writeAudit(tx, {
            actor: principal,
            action: 'create',
            entity: 'internal_transfer',
            entityId: id,
            after: {
              code: row.code,
              fromAccountCode: row.fromAccountCode,
              toAccountCode: row.toAccountCode,
              amountHalalas: count(row.amountHalalas),
              journalEntryId: entryId,
            },
            reason: input.note ?? null,
            ...metaOf(request),
          })

          return {
            _id: row.id,
            code: row.code,
            transferDate: row.transferDate,
            fromAccountCode: row.fromAccountCode,
            toAccountCode: row.toAccountCode,
            amountHalalas: count(row.amountHalalas),
            amount: formatSar(count(row.amountHalalas)),
            reference: row.reference ?? null,
            note: row.note ?? null,
            journalEntryId: entryId,
          }
        },
      ),
    )
    reply.code(result.status)
    return result.body
  })
}

/** The live Asset accounts a transfer may name: the liquid-funds block, read
 *  from the organization's own chart. Shared by the list endpoint (so the
 *  form's picker shows what the server accepts) and the create endpoint (so
 *  the picker and the guard cannot disagree). */
async function liquidAccounts(tx: Tx): Promise<{ code: string; name: string }[]> {
  const found = await tx
    .select({ code: chartOfAccounts.code, name: chartOfAccounts.name })
    .from(chartOfAccounts)
    .where(
      and(
        isNull(chartOfAccounts.deletedAt),
        eq(chartOfAccounts.type, 'Assets'),
        sql`${chartOfAccounts.code} between ${LIQUID_FUNDS_CODE_RANGE.first} and ${LIQUID_FUNDS_CODE_RANGE.last}`,
      ),
    )
    .orderBy(asc(chartOfAccounts.code))
  return found
}
