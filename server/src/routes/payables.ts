/** Accounts payable: supplier bills, the payments against them, and the aging
 *  summary the Accounts Payable screen reads (BLK-013, Batch 4 pack S).
 *
 *  Why bespoke routes. The `supplierBills` collection is read-only through the
 *  generic router (registry.ts says why: a generic PATCH or DELETE would move
 *  a posted bill's money or remove it with its journal entry left behind), so
 *  every write is a named action here, modelled on `routes/expenses.ts` and
 *  the credit-note routes in `routes/invoices.ts`:
 *
 *   - create  POST  /accounting/supplier-bills              accounting:c   → draft
 *   - edit    PATCH /accounting/supplier-bills/:id          accounting:e   draft only
 *   - post    POST  /accounting/supplier-bills/:id/post     accounting:a   draft → posted
 *   - pay     POST  /accounting/supplier-bills/:id/payments accounting:e   → partially_paid | paid
 *   - void    POST  /accounting/supplier-bills/:id/void     draft: accounting:e; posted: accounting:a
 *   - read    GET   /accounting/supplier-bills/:id/payments accounting:v
 *   - summary GET   /accounting/payables/summary            accounting:v
 *
 *  The postings (normative in docs/21_DOMAIN_DOCUMENTATION/
 *  CHART_OF_ACCOUNTS_MAPPING.md), each in the transaction that moves the
 *  status and after its version-checked update, so a failed posting rolls the
 *  transition back:
 *
 *   - post: Dr expense account (net − accrual cleared), Dr 1400 input VAT /
 *     Cr 2000 accounts payable (VAT + net − accrual cleared). Dated the bill
 *     date — the supplier's tax point.
 *   - pay:  Dr 2000 / Cr 1000 for the amount, dated the paid-on date.
 *   - void of a posted bill: the exact mirror of the posting, read back from
 *     the ledger, dated today.
 *
 *  The goods-receipt accrual. `POST /procurement/purchase-orders/:id/receive`
 *  already credits 2000 with the received NET value (Dr 1200/6000). A bill for
 *  those goods must therefore not credit 2000 for that net again. A bill linked
 *  to the order CLEARS up to the received value not yet claimed by another
 *  live posted bill on the same order — measured under the order's row lock —
 *  and credits 2000 only for its VAT and any remainder. A bill whose net
 *  exceeds what is left to clear is refused (tolerance 0): a freight or other
 *  extra charge is a separate bill with no purchase order. There is no
 *  separate GRNI account; see the mapping doc's known gaps.
 *
 *  Authority. Posting and voiding a posted bill are `accounting:a` under the
 *  role's ceiling on the gross; posting also refuses the person who recorded
 *  the bill (segregation of duties) — ceiling first, then SOD, the order
 *  expenses and claims use. Paying is `accounting:e` under the ceiling on the
 *  bill's CUMULATIVE paid total (paid so far + this payment), so a payout
 *  cannot be split under the ceiling — the credit-note refund rule. Paying
 *  requires an `Idempotency-Key` (400 without), because it moves money.
 *
 *  Lock order: supplier bill → purchase order → chart_of_accounts (inside
 *  postJournalEntry) → the JE document sequence. The receive route takes
 *  purchase order → purchase_order_lines → parts → chart → sequence, so the two
 *  meet only in the same direction and cannot deadlock. */
import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  AP_AGING_BUCKETS,
  IDEMPOTENCY_HEADER,
  IF_MATCH_VERSION_HEADER,
  formatSar,
  idempotencyKey as idempotencyKeySchema,
  supplierBillPaymentCreate,
  supplierBillVoid,
  type ApAgingBucket,
} from '@salis/contract'
import { checkBillPaidOn, checkBillPayment } from '@salis/contract/rules'
import { documentPayable, partnerFor, partnerIdFor, supplierDocumentPosting } from '../accounting/accounts'
import { postOnce, postedEntryIdOf } from '../accounting/posting'
import { recordAccountPayment } from '../accounting/account-payments'
import { syncPaymentState } from '../accounting/document-postings'
import { matchLineAgainstEntries } from '../accounting/reconcile'
import { writeAudit } from '../audit/audit'
import { nextDocumentCode } from '../db/document-sequences'
import {
  auditLog,
  journalEntries,
  purchaseOrderLines,
  purchaseOrders,
  supplierBillPayments,
  supplierBills,
} from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated, versionConflict } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { findReplay, hashBody, recordResult } from '../http/idempotency'
import { collectionByKey } from '../registry'
import {
  ceilingHalalas,
  granted,
  requireApproval,
  requireDifferentApprover,
  requirePermission,
} from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { count } from '../present'
import { WRITERS, assertTransition } from '../writers'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'accounting'
/** The ceiling a supplier payment is held under — the same one customer
 *  refunds use, so every money-out action answers to one limit per role. */
const PAY_APPROVAL_MODULE = 'approvals'

/** The statuses in which a bill is on the books: posted, and not voided. */
const POSTED_STATUSES = ['posted', 'partially_paid', 'paid'] as const

function billsDef() {
  const found = collectionByKey('supplierBills')
  if (!found) throw new Error('collection "supplierBills" is not registered')
  return found
}

function writer() {
  const found = WRITERS.supplierBills
  if (!found) throw new Error('writer "supplierBills" is not registered')
  return found
}

/** Today in Riyadh, `YYYY-MM-DD`. The aging question — "how late is this
 *  bill?" — is asked in the workshop's own calendar, which observes no
 *  daylight saving; UTC would move every bill a day late for three hours each
 *  evening. */
function riyadhToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Today in UTC, the date every other posting route stamps an action with. */
function utcToday(): string {
  return new Date().toISOString().slice(0, 10)
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function realDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** The validated `Idempotency-Key`, or undefined when none was sent and none
 *  is required. Same rules as invoices.ts' private helper (which this module
 *  does not reach into): anything but one non-empty string is missing, and
 *  the refusal carries `field: 'Idempotency-Key'`. */
function idempotencyKeyOf(request: FastifyRequest, requiredFor: string | null): string | undefined {
  const raw = request.headers[IDEMPOTENCY_HEADER]
  const key = typeof raw === 'string' && raw.length > 0 ? raw : undefined
  if (key === undefined) {
    if (requiredFor) {
      throw badRequest(
        `${requiredFor} requires an Idempotency-Key header of 8–128 characters, so a retry cannot pay twice.`,
        'Idempotency-Key',
      )
    }
    return undefined
  }
  const parsed = idempotencyKeySchema.safeParse(key)
  if (!parsed.success) throw badRequest('Idempotency-Key must be 8–128 characters.', 'Idempotency-Key')
  return parsed.data
}

/** Runs `fn` once per key: a replay returns the stored response, the same key
 *  with a different body (or against a different bill — the params are
 *  hashed too) is 409. With no key `fn` simply runs; only draft creation
 *  takes that path, where a duplicate is a visible draft, not money moved. */
async function once<T>(
  tx: Tx,
  request: FastifyRequest,
  args: { principal: Principal; endpoint: string; status: number; key: string | undefined },
  fn: () => Promise<T>,
): Promise<{ status: number; body: unknown }> {
  if (!args.key) return { status: args.status, body: await fn() }
  const requestHash = hashBody({ params: request.params ?? null, body: request.body ?? null })
  const replay = await findReplay(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
  })
  if (replay) return replay
  const body = await fn()
  await recordResult(tx, {
    orgId: args.principal.orgId,
    key: args.key,
    endpoint: args.endpoint,
    requestHash,
    status: args.status,
    body,
  })
  return { status: args.status, body }
}

type BillRow = typeof supplierBills.$inferSelect
type PaymentRow = typeof supplierBillPayments.$inferSelect

/** By id or by code (`BILL-2026-0001`), live rows only, in the caller's tenant
 *  — RLS makes another organization's bill a 404, never a 403. */
async function loadBill(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<BillRow> {
  const base = tx
    .select()
    .from(supplierBills)
    .where(
      and(
        isNull(supplierBills.deletedAt),
        sql`(${supplierBills.id} = ${ref} or ${supplierBills.code} = ${ref})`,
      ),
    )
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Supplier bill')
  return row
}

function presentBill(principal: Principal, row: BillRow) {
  return presentRow(billsDef(), principal, row as unknown as Record<string, unknown>)
}

function presentPayment(row: PaymentRow) {
  return {
    _id: row.id,
    supplierBillId: row.supplierBillId,
    paidOn: row.paidOn,
    method: row.method,
    reference: row.reference ?? null,
    amountHalalas: count(row.amountHalalas),
    amount: formatSar(count(row.amountHalalas)),
    note: row.note ?? null,
  }
}

function parseOr400<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: (string | number)[] }[] } } }, body: unknown, fallback: string): T {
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

/** Refuses the post when `principal` ever edited this draft. The recorder and
 *  last-editor columns are checked by the caller; this is the audit-trail half
 *  that sees an edit a later edit overwrote. 403 forbidden, the status
 *  `requireDifferentApprover` uses for the same control. `audit_log` is FORCE RLS, org-scoped: the read cannot see
 *  another tenant's rows. */
async function requireNotAnEditor(tx: Tx, principal: Principal, billId: string): Promise<void> {
  const [hit] = await tx
    .select({ id: auditLog.id })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.entity, 'supplier_bill'),
        eq(auditLog.entityId, billId),
        inArray(auditLog.action, ['create', 'update']),
        eq(auditLog.actorId, principal.userId),
      ),
    )
    .limit(1)
  if (hit) throw forbidden('The person who edited this bill cannot also post it.')
}

export function registerPayablesRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* --------------------------------------------------------- create a draft */
  app.post('/accounting/supplier-bills', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseOr400<Record<string, unknown>>(writer().create, request.body, 'Invalid supplier bill.')
    const key = idempotencyKeyOf(request, null)

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(tx, request, { principal, endpoint: 'POST /accounting/supplier-bills', status: 201, key }, async () => {
        const columns = await writer().toColumns(input, { tx, principal }, null)
        const id = ulid()
        const [row] = await tx
          .insert(supplierBills)
          .values({
            ...(columns as Record<string, never>),
            id,
            orgId: principal.orgId,
            branchId: principal.branchId,
            code: await nextDocumentCode(tx, 'BILL', { yearly: true }),
            status: 'draft',
            paidHalalas: 0,
            accrualClearedHalalas: 0,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          } as typeof supplierBills.$inferInsert)
          .returning()
        if (!row) throw notFound('Supplier bill')
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'supplier_bill',
          entityId: id,
          after: row,
          ...metaOf(request),
        })
        return presentBill(principal, row)
      }),
    )
    reply.code(result.status)
    return result.body
  })

  /* ------------------------------------------------------------ edit a draft */
  app.patch('/accounting/supplier-bills/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const raw = (request.body ?? {}) as Record<string, unknown>
    /* `_version` is the optimistic-concurrency claim, not a field: lifted out
     * before the strict schema sees the body. */
    const { _version: bodyVersion, ...patchBody } = raw
    const input = parseOr400<Record<string, unknown>>(writer().update, patchBody, 'Invalid supplier bill.')
    const header = request.headers[IF_MATCH_VERSION_HEADER]
    const fromHeader = typeof header === 'string' ? Number(header) : Number.NaN
    const claimed = Number.isInteger(fromHeader)
      ? fromHeader
      : typeof bodyVersion === 'number' && Number.isInteger(bodyVersion)
        ? bodyVersion
        : null
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadBill(tx, id, { forUpdate: true })
      if (claimed !== null && claimed !== before.version) throw versionConflict()
      const columns = await writer().toColumns(input, { tx, principal }, before as unknown as Record<string, unknown>)
      const [after] = await tx
        .update(supplierBills)
        .set({ ...(columns as Record<string, never>), updatedBy: principal.userId })
        .where(and(eq(supplierBills.id, before.id), eq(supplierBills.version, before.version)))
        .returning()
      if (!after) throw versionConflict()
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'supplier_bill',
        entityId: after.id,
        before,
        after,
        ...metaOf(request),
      })
      return presentBill(principal, after)
    })
  })

  /* -------------------------------------------------------------------- post */
  app.post('/accounting/supplier-bills/:id/post', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* FOR UPDATE: two concurrent posts serialise here, and the second sees
       * `posted` and gets 409 — the primary guard against a double posting;
       * postOnce's (source, sourceId) check is the belt. */
      const before = await loadBill(tx, id, { forUpdate: true })
      if ((POSTED_STATUSES as readonly string[]).includes(before.status)) {
        throw conflict('This bill has already been posted.')
      }
      assertTransition('supplierBill', before.status, 'posted', { allowSame: false })

      /* Ceiling first, then segregation of duties — the order expenses and
       * claims use. Both before any write. */
      requireApproval(principal, before.grossHalalas, MODULE)
      /* Segregation of duties covers everyone who AUTHORED the figures, not
       * only the recorder. A draft's PATCH rewrites every money field — net,
       * VAT, supplier, expense account, PO link — so a colleague who edits a
       * placeholder draft and then posts it has written and approved the same
       * liability. Three checks, cheapest first: the recorder column, the
       * last-editor column (stamped by every PATCH), and the audit trail,
       * which catches an editor whose change was later overwritten by someone
       * else's (A records, B edits the figures, A touches a note, B posts —
       * `updatedBy` is A again, but B's `update` row is still in the log).
       * The audit row is written in the same transaction as the edit, so the
       * log cannot lag the bill. */
      requireDifferentApprover(principal, before.createdBy)
      requireDifferentApprover(principal, before.updatedBy)
      await requireNotAnEditor(tx, principal, before.id)

      /* How much of the net the linked order's goods receipts already put in
       * 2000. Measured under the order's row lock (the receive route takes the
       * same lock), so a concurrent receipt or a second bill's posting on the
       * same order is serialised, and the second bill sees the first's
       * clearance in `alreadyCleared`. */
      let cleared = 0
      let poCode: string | null = null
      if (before.purchaseOrderId) {
        const [po] = await tx
          .select({ id: purchaseOrders.id, code: purchaseOrders.code })
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, before.purchaseOrderId), isNull(purchaseOrders.deletedAt)))
          .limit(1)
          .for('update')
        if (!po) {
          throw ruleViolated('The purchase order this bill is linked to no longer exists.', 'purchaseOrderId')
        }
        poCode = po.code
        /* received_qty and qty are integers and unit_price_halalas a bigint,
         * so the received value is exact — the same figure the receipts
         * posted, Σ received × unit price. Raw SQL: sums arrive as strings. */
        const [received] = await rows<{ value: string | number | null }>(
          tx,
          sql`select coalesce(sum(received_qty::bigint * unit_price_halalas), 0)::bigint as value
                from purchase_order_lines
               where purchase_order_id = ${po.id} and deleted_at is null`,
        )
        const [claimedByOthers] = await rows<{ value: string | number | null }>(
          tx,
          sql`select coalesce(sum(accrual_cleared_halalas), 0)::bigint as value
                from supplier_bills
               where purchase_order_id = ${po.id}
                 and id <> ${before.id}
                 and deleted_at is null
                 and status in ('posted', 'partially_paid', 'paid')`,
        )
        const available = Number(received?.value ?? 0) - Number(claimedByOthers?.value ?? 0)
        if (before.netHalalas > available) {
          throw ruleViolated(
            `${before.code} is for ${formatSar(before.netHalalas)} net, but only ${formatSar(Math.max(available, 0))} received against ${po.code} is not yet billed. Record freight or other extra charges as a separate bill with no purchase order.`,
            'netHalalas',
          )
        }
        cleared = before.netHalalas
      }

      const postedAt = new Date()
      const [after] = await tx
        .update(supplierBills)
        .set({
          status: 'posted',
          postedAt,
          postedBy: principal.userId,
          accrualClearedHalalas: cleared,
          updatedBy: principal.userId,
        })
        .where(and(eq(supplierBills.id, before.id), eq(supplierBills.version, before.version)))
        .returning()
      if (!after) throw conflict('This bill changed since you loaded it.')

      /* Dr the expense for the part of the net no receipt accrued, Dr input
       * VAT for the supplier's VAT, Cr payables for both. A linked bill fully
       * cleared by its receipts with no VAT moves nothing, and postOnce posts
       * nothing for it: its 2000 credit already exists. */
      const expensed = after.netHalalas - cleared
      /* F1-05: the vendor's partner — its id, its own payable account (else
       * the default payable), and the due date from its payment term (else
       * the bill's own due date). */
      const counterparty = await supplierDocumentPosting(
        tx,
        after.orgId,
        after.supplierId,
        after.billDate,
        after.dueDate,
      )
      await postOnce(tx, principal, {
        journal: 'BILL',
        entryDate: after.billDate,
        ref: after.code,
        narration: `Supplier bill ${after.code} (${after.supplierName} ${after.supplierBillNumber})${poCode ? ` against ${poCode}` : ''}`,
        source: 'supplier_bill',
        sourceId: after.id,
        moveType: 'in_invoice',
        partnerId: counterparty.partnerId,
        invoiceDate: after.billDate,
        invoiceDateDue: counterparty.dueDate,
        /* The whole bill is what the supplier is owed, even when receipts
         * already accrued part of it on an earlier entry (`cleared`): this
         * entry's payable line carries only the rest, but the payment route
         * settles the full total. */
        residualHalalas: after.netHalalas + after.vatHalalas,
        lines: [
          /* The account the person chose on the bill — data, not a literal. */
          { accountCode: after.expenseAccountCode, debitHalalas: expensed, name: `Bill ${after.code}` },
          { role: 'inputVat', debitHalalas: after.vatHalalas, name: 'VAT' },
          {
            ...counterparty.payable,
            creditHalalas: after.vatHalalas + expensed,
            partnerId: counterparty.partnerId,
            name: `Bill ${after.code}`,
            dateMaturity: counterparty.dueDate,
          },
        ],
      })

      await writeAudit(tx, {
        actor: principal,
        action: 'post',
        entity: 'supplier_bill',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status, accrualClearedHalalas: cleared },
        reason: `supplier bill ${after.code} posted`,
        ...metaOf(request),
      })
      return presentBill(principal, after)
    })
  })

  /* --------------------------------------------------------------------- pay */
  app.post('/accounting/supplier-bills/:id/payments', async (request, reply) => {
    const principal = principalOf(request)
    /* OC-07, before the grant check (see `routes/expenses.ts`): paying a
     * supplier moves money outward. Reviewer finding on #154 — the first pass
     * guarded the customer-facing money routes and missed the payables side,
     * which is the direction that cannot be recalled. */
    assertNotImpersonating(principal, 'payments')
    /* Money out follows the refund precedent (POST /credit-notes/:id/refund):
     * the gate is `payments:c` — the grant that moves cash — plus sight of the
     * bill (`accounting:v`), and the ceiling below is the `approvals` one.
     * Gating on `accounting:e` + the accounting ceiling locked the owner out
     * (accounting is `vax` for the owner — no `e`) and capped everyone else at
     * the accountant's SAR 25,000, so a larger bill could be part-paid and
     * then never settled, nor voided. Now: the accountant pays up to its
     * ceiling cumulatively per bill, the manager up to its own within its
     * branch (RLS), the owner without limit; frontdesk and advisor hold
     * `payments:c` but no `accounting:v` and stay out. */
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(supplierBillPaymentCreate, request.body, 'Invalid payment.')
    const key = idempotencyKeyOf(request, 'Paying a supplier bill')

    const result = await withTenant(deps.db, principal, async (tx) =>
      once(
        tx,
        request,
        { principal, endpoint: 'POST /accounting/supplier-bills/:id/payments', status: 201, key },
        async () => {
          const { id } = request.params as { id: string }
          const bill = await loadBill(tx, id, { forUpdate: true })
          if (bill.status === 'paid') throw conflict('This bill has already been paid.')
          if (bill.status !== 'posted' && bill.status !== 'partially_paid') {
            /* A draft (not yet on the books) or a void bill: the lifecycle
             * table's 422 says which. */
            assertTransition('supplierBill', bill.status, 'paid', { allowSame: false })
          }

          const remaining = bill.grossHalalas - bill.paidHalalas
          const amount = input.amountHalalas ?? remaining
          const failure = checkBillPayment({
            grossHalalas: bill.grossHalalas,
            paidHalalas: bill.paidHalalas,
            amountHalalas: amount,
          })
          if (failure) throw ruleViolated(failure.message, failure.field)

          /* Money out, under the ceiling on the bill's RUNNING paid total, read
           * under the bill lock: several sub-ceiling payments cannot settle a
           * bill the role could not have paid in one. Above it, 403
           * approval_required and nothing is written. */
          requireApproval(principal, bill.paidHalalas + amount, PAY_APPROVAL_MODULE)

          const paid = bill.paidHalalas + amount
          const next = paid === bill.grossHalalas ? 'paid' : 'partially_paid'
          assertTransition('supplierBill', bill.status, next)

          /* ── a6-defects/minors ──
           * The paid-on date is bounded by the bill's own date and today, both
           * inclusive, checked under the bill lock before anything is written
           * (422 rule_violated, field `paidOn`). "Today" is the workshop's
           * Riyadh calendar date — the same clock the aging summary asks "how
           * late is it?" on — and the default is that date too: a UTC default
           * would be yesterday between midnight and 03:00 in Riyadh, and would
           * refuse a same-day bill paid in that window. Riyadh's date is never
           * behind UTC's, so nothing the old UTC default accepted is refused. */
          const today = riyadhToday()
          const paidOn = input.paidOn ?? today
          const dateFailure = checkBillPaidOn({ paidOn, billDate: String(bill.billDate), today })
          if (dateFailure) throw ruleViolated(dateFailure.message, dateFailure.field)
          /* ── end ── */
          const [payment] = await tx
            .insert(supplierBillPayments)
            .values({
              id: ulid(),
              orgId: principal.orgId,
              /* The bill's branch, not the caller's: the payment belongs with
               * the document it settles, and r_branch shows both or neither. */
              branchId: bill.branchId,
              supplierBillId: bill.id,
              paidOn,
              method: input.method,
              reference: input.reference ?? null,
              amountHalalas: amount,
              note: input.note ?? null,
              createdBy: principal.userId,
              updatedBy: principal.userId,
            })
            .returning()
          if (!payment) throw notFound('Payment')

          const [after] = await tx
            .update(supplierBills)
            .set({ paidHalalas: paid, status: next, updatedBy: principal.userId })
            .where(and(eq(supplierBills.id, bill.id), eq(supplierBills.version, bill.version)))
            .returning()
          if (!after) throw conflict('This bill changed since you loaded it.')

          /* Settles the payable. No `alreadyPosted` guard: the payment id was
           * minted above and cannot already be posted; a retried request is
           * stopped by the required Idempotency-Key before it gets here.
           * F1-07: an outbound `account_payments` row through the tender's
           * payment method line — the cash journal's own account for cash,
           * outstanding payments for a transfer or cheque from the bank. */
          /* F1-05: debits the payable the bill's own entry credited. */
          const payable = await documentPayable(tx, bill.orgId, bill.supplierId, 'supplier_bill', bill.id)
          const partner = await partnerFor(tx, { orgId: bill.orgId, supplierId: bill.supplierId })
          const recorded = await recordAccountPayment(tx, principal, {
            paymentType: 'outbound',
            partnerType: 'supplier',
            partnerRowId: partner?.id ?? null,
            linePartnerId: partner?.id ?? bill.supplierId,
            method: input.method,
            amountHalalas: amount,
            paymentDate: paidOn,
            memo: input.note ?? null,
            reference: input.reference ?? null,
            counterpart: payable,
            posting: {
              source: 'supplier_bill_payment',
              sourceId: payment.id,
              ref: bill.code,
              narration: `Payment to ${bill.supplierName} against ${bill.code}`,
              name: `Payment ${bill.code}`,
            },
            source: 'supplier_bill_payment',
            sourceId: payment.id,
          })
          await matchBillPayment(tx, principal, bill, recorded.counterpartLineId)
          await syncPaymentState(tx, 'supplier_bill', bill.id, {
            totalHalalas: after.grossHalalas,
            paidHalalas: after.paidHalalas,
            creditAppliedHalalas: 0,
          })

          await writeAudit(tx, {
            actor: principal,
            action: 'pay',
            entity: 'supplier_bill',
            entityId: bill.id,
            before: { status: bill.status, paidHalalas: bill.paidHalalas },
            after: { status: after.status, paidHalalas: after.paidHalalas, paymentId: payment.id },
            reason: input.note ?? null,
            ...metaOf(request),
          })
          return { payment: presentPayment(payment), bill: presentBill(principal, after) }
        },
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.get('/accounting/supplier-bills/:id/payments', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const bill = await loadBill(tx, id)
      const payments = await tx
        .select()
        .from(supplierBillPayments)
        .where(and(eq(supplierBillPayments.supplierBillId, bill.id), isNull(supplierBillPayments.deletedAt)))
        .orderBy(supplierBillPayments.createdAt)
      return { rows: payments.map(presentPayment) }
    })
  })

  /* ------------------------------------------------------------------- lines */

  /** `GET /accounting/supplier-bills/:id/lines` — the bill's "Invoice Lines"
   *  tab, and the purchase order behind it.
   *
   *  **A supplier bill has no lines of its own, and this route does not
   *  invent any.** A bill records the supplier's tax invoice as three
   *  figures — net, VAT and gross — because the supplier's document is the
   *  authority on what was bought; this system prices its own sales, not a
   *  supplier's invoice, and the schema has no table for a supplier's line
   *  detail. What it does have is the *order* the bill was raised against,
   *  and that order's lines.
   *
   *  Odoo shows exactly that on a bill raised from a purchase order: the
   *  order's lines, each labelled with the order's code, because the lines
   *  were copied from the order when the bill was created. So the lines here
   *  are the order's, labelled the same way, and `origin` says where they
   *  came from — `purchase_order`, or `none` for a bill with no order behind
   *  it, whose line detail this system simply does not hold.
   *
   *  The bill's own totals are NOT recomputed here. The supplier's net, VAT
   *  and gross are the bill's figures and stay the ones the server holds; a
   *  line table that did not add up to them is a fact about the order, not a
   *  reason to restate the bill. */
  app.get('/accounting/supplier-bills/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => {
      const bill = await loadBill(tx, id)
      if (!bill.purchaseOrderId) {
        return { purchaseOrder: null, lines: [], origin: 'none' as const }
      }

      const [order] = await tx
        .select({
          id: purchaseOrders.id,
          code: purchaseOrders.code,
          status: purchaseOrders.status,
          supplierName: purchaseOrders.supplierName,
          expectedAt: purchaseOrders.expectedAt,
          subtotalHalalas: purchaseOrders.subtotalHalalas,
          taxHalalas: purchaseOrders.taxHalalas,
          totalHalalas: purchaseOrders.totalHalalas,
        })
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, bill.purchaseOrderId), isNull(purchaseOrders.deletedAt)))
        .limit(1)
      if (!order) {
        /* The order was removed after the bill was linked to it. The bill
         * stands; its line detail does not exist, and the screen says so
         * rather than showing an empty table. */
        return { purchaseOrder: null, lines: [], origin: 'none' as const }
      }

      const lines = await tx
        .select({
          id: purchaseOrderLines.id,
          partSku: purchaseOrderLines.partSku,
          description: purchaseOrderLines.description,
          descriptionAr: purchaseOrderLines.descriptionAr,
          qty: purchaseOrderLines.qty,
          receivedQty: purchaseOrderLines.receivedQty,
          unitPriceHalalas: purchaseOrderLines.unitPriceHalalas,
          sort: purchaseOrderLines.sort,
        })
        .from(purchaseOrderLines)
        .where(
          and(
            eq(purchaseOrderLines.purchaseOrderId, order.id),
            isNull(purchaseOrderLines.deletedAt),
          ),
        )
        .orderBy(purchaseOrderLines.sort)

      return {
        purchaseOrder: {
          id: order.id,
          code: order.code,
          status: order.status,
          supplierName: order.supplierName,
          expectedAt: order.expectedAt ? order.expectedAt.toISOString() : null,
          subtotalHalalas: count(order.subtotalHalalas),
          taxHalalas: count(order.taxHalalas),
          totalHalalas: count(order.totalHalalas),
        },
        lines: lines.map((line) => ({
          label: `${order.code}: ${line.description}`,
          product: line.partSku ?? null,
          description: line.description,
          descriptionAr: line.descriptionAr ?? null,
          qty: line.qty,
          receivedQty: line.receivedQty,
          unitPriceHalalas: count(line.unitPriceHalalas),
          lineTotalHalalas: count(line.unitPriceHalalas) * line.qty,
          purchaseOrderCode: order.code,
        })),
        origin: 'purchase_order' as const,
      }
    })
  })

  /* -------------------------------------------------------------------- void */
  app.post('/accounting/supplier-bills/:id/void', async (request) => {
    const principal = principalOf(request)
    /* The floor before any read; the action's own grant (e for a draft, a for
     * a posted bill) is decided once the status is known. */
    requirePermission(principal, MODULE, 'v')
    const input = parseOr400(supplierBillVoid, request.body, 'A void needs a reason.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadBill(tx, id, { forUpdate: true })
      if (before.status === 'void') throw conflict('This bill has already been voided.')
      /* partially_paid and paid list no `void`: money has moved against them. */
      assertTransition('supplierBill', before.status, 'void', { allowSame: false })

      const wasPosted = before.status === 'posted'
      if (wasPosted) {
        /* Un-recognising a liability is an authorisation, under the same
         * ceiling as recognising it was. */
        requirePermission(principal, MODULE, 'a')
        requireApproval(principal, before.grossHalalas, MODULE)
      } else {
        requirePermission(principal, MODULE, 'e')
      }

      const [after] = await tx
        .update(supplierBills)
        .set({
          status: 'void',
          voidedAt: new Date(),
          voidedBy: principal.userId,
          voidReason: input.reason,
          updatedBy: principal.userId,
        })
        .where(and(eq(supplierBills.id, before.id), eq(supplierBills.version, before.version)))
        .returning()
      if (!after) throw conflict('This bill changed since you loaded it.')

      if (wasPosted) {
        /* The exact mirror of what was posted, read back from the ledger
         * rather than recomputed — so the reversal is right even if the rule
         * that produced the original ever changes. A cleared accrual returns
         * to 2000 (the void bill drops out of the order's Σ, so its receipts
         * are available to the next bill), the input VAT leaves 1400. A bill
         * whose posting moved nothing has nothing to mirror, and postOnce
         * posts nothing. */
        const posted = await rows<{
          account_id: string
          debit_halalas: string | number
          credit_halalas: string | number
          partner_id: string | null
          date_maturity: string | null
        }>(
          tx,
          sql`select l.account_id, l.debit_halalas, l.credit_halalas, l.partner_id, l.date_maturity::text as date_maturity
                from journal_lines l
                join journal_entries e on e.id = l.journal_entry_id
               where e.source = 'supplier_bill'
                 and e.source_id = ${before.id}
                 and e.deleted_at is null
                 and l.deleted_at is null
               order by l.sort`,
        )
        await postOnce(tx, principal, {
          journal: 'BILL',
          entryDate: utcToday(),
          ref: after.code,
          narration: `Supplier bill ${after.code} voided: ${input.reason}`,
          source: 'supplier_bill_void',
          sourceId: after.id,
          /* F1-04: a vendor credit note naming the bill's own entry as the one
           * it reverses; its lines keep the original's partner. */
          moveType: 'in_refund',
          partnerId: await partnerIdFor(tx, { orgId: after.orgId, supplierId: after.supplierId }),
          invoiceDate: utcToday(),
          invoiceDateDue: utcToday(),
          reversedEntryId: await postedEntryIdOf(tx, 'supplier_bill', before.id),
          lines: posted.map((line) => ({
            accountId: line.account_id,
            debitHalalas: Number(line.credit_halalas),
            creditHalalas: Number(line.debit_halalas),
            partnerId: line.partner_id,
            name: `Void ${after.code}`,
            dateMaturity: line.date_maturity,
          })),
        })
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'supplier_bill',
        entityId: after.id,
        before: { status: before.status },
        after: { status: after.status },
        reason: `voided: ${input.reason}`,
        ...metaOf(request),
      })
      return presentBill(principal, after)
    })
  })

  /* ----------------------------------------------------------------- summary */

  /** `GET /accounting/payables/summary?asOf=YYYY-MM-DD` — the Accounts Payable
   *  screen's KPIs and aging, computed in SQL over every open bill in the
   *  caller's scope (§A10: the list caps pageSize at 200, so a screen summing
   *  its own page would report a page's worth of payables as the whole).
   *
   *  "Open" is posted or partially paid; a draft is not yet owed and a paid or
   *  void bill no longer is. The balance is gross − paid. These are BILLS
   *  outstanding, not the 2000 ledger balance, which also carries receipts not
   *  yet billed and approved expenses.
   *
   *  `authority` is the caller's standing, as the server will judge it: the
   *  ceiling (null = unlimited) and which actions the matrix grants. The
   *  screen enables its buttons from this, and the server re-checks each
   *  action regardless. */
  app.get('/accounting/payables/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    let asOf = riyadhToday()
    if (query.asOf !== undefined && query.asOf !== '') {
      if (typeof query.asOf !== 'string' || !realDate(query.asOf)) {
        throw badRequest('"asOf" must be a real YYYY-MM-DD date.', 'asOf')
      }
      asOf = query.asOf
    }

    return withTenant(deps.db, principal, async (tx) => {
      const open = sql`deleted_at is null and status in ('posted', 'partially_paid')`
      const [totals] = await rows<{
        open_count: number
        outstanding: string | number
        overdue: string | number
        due_soon: string | number
      }>(
        tx,
        sql`select
              count(*)::int                                                                  as open_count,
              coalesce(sum(gross_halalas - paid_halalas), 0)::bigint                         as outstanding,
              coalesce(sum(gross_halalas - paid_halalas)
                       filter (where due_date < ${asOf}::date), 0)::bigint                    as overdue,
              coalesce(sum(gross_halalas - paid_halalas)
                       filter (where due_date >= ${asOf}::date
                                 and due_date <= ${asOf}::date + 7), 0)::bigint              as due_soon
            from supplier_bills
           where ${open}`,
      )
      /* The same boundaries as `apAgingBucket` in the contract: days past due
       * = asOf − due_date; ≤ 0 current, then 1–30, 31–60, 61–90, over 90. */
      const grouped = await rows<{ bucket: ApAgingBucket; n: number; balance: string | number }>(
        tx,
        sql`select
              case
                when (${asOf}::date - due_date) <= 0  then 'current'
                when (${asOf}::date - due_date) <= 30 then 'd1_30'
                when (${asOf}::date - due_date) <= 60 then 'd31_60'
                when (${asOf}::date - due_date) <= 90 then 'd61_90'
                else 'd90_plus'
              end                                                   as bucket,
              count(*)::int                                         as n,
              coalesce(sum(gross_halalas - paid_halalas), 0)::bigint as balance
            from supplier_bills
           where ${open}
           group by 1`,
      )
      const byBucket = new Map(grouped.map((row) => [row.bucket, row]))
      const role = principal.role
      return {
        asOf,
        openCount: Number(totals?.open_count ?? 0),
        outstandingHalalas: Number(totals?.outstanding ?? 0),
        overdueHalalas: Number(totals?.overdue ?? 0),
        dueNext7DaysHalalas: Number(totals?.due_soon ?? 0),
        buckets: AP_AGING_BUCKETS.map((bucket) => ({
          bucket,
          count: Number(byBucket.get(bucket)?.n ?? 0),
          balanceHalalas: Number(byBucket.get(bucket)?.balance ?? 0),
        })),
        authority: {
          ceilingHalalas: ceilingHalalas(role),
          canCreate: granted(MODULE, 'c', role),
          canEdit: granted(MODULE, 'e', role),
          canPost: granted(MODULE, 'a', role),
          /* Mirrors the pay route's gate exactly (payments:c + accounting:v +
           * approval authority); the ceiling above bounds the amount. */
          canPay:
            granted('payments', 'c', role) && granted(MODULE, 'v', role) && granted(PAY_APPROVAL_MODULE, 'a', role),
          canVoid: granted(MODULE, 'e', role) || granted(MODULE, 'a', role),
        },
      }
    })
  })
}

/* Exported for the unit test that holds the SQL CASE and `apAgingBucket` to
 * the same fixtures. */
export { riyadhToday }

/** Matches a bill payment's payable line (finance F1-07): first against the
 *  bill's own payable line, then — for a bill on a purchase order, whose net
 *  its goods receipts accrued to payables — against those receipts' payable
 *  lines, oldest first. */
export async function matchBillPayment(
  tx: Tx,
  principal: Principal,
  bill: typeof supplierBills.$inferSelect,
  paymentLineId: string,
): Promise<void> {
  const billEntryId = await postedEntryIdOf(tx, 'supplier_bill', bill.id)
  if (billEntryId) await matchLineAgainstEntries(tx, principal, paymentLineId, [billEntryId])
  if (!bill.purchaseOrderId || bill.accrualClearedHalalas <= 0) return
  const [po] = await tx
    .select({ code: purchaseOrders.code })
    .from(purchaseOrders)
    .where(eq(purchaseOrders.id, bill.purchaseOrderId))
    .limit(1)
  if (!po) return
  const receipts = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.orgId, bill.orgId),
        eq(journalEntries.source, 'goods_receipt'),
        eq(journalEntries.ref, po.code),
        isNull(journalEntries.deletedAt),
      ),
    )
  if (receipts.length) await matchLineAgainstEntries(tx, principal, paymentLineId, receipts.map((r) => r.id))
}
