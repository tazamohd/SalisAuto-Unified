/** Daily close: the expected figures for a branch's day, and saving the
 *  cashier's provisional (`open`) or final (`close`) count against them.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `daily-close.repository.ts`. The route, `routes/daily-close.ts`, checks the
 *  `payments` grants, resolves the branch, wraps the save in its
 *  Idempotency-Key replay, and explains the design at its top.
 */
import { ulid } from 'ulid'
import { dailyCloseBucketOf, type DailyCloseBody, type DailyCloseExpected } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { assertTransition } from '../../writers/writers'
import * as repo from './daily-close.repository'
import type { DailyCloseRecord } from './daily-close.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Today's calendar day in the organization's own time zone. */
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** A named branch must be one of this organization's (under the caller's
 *  RLS): `daily_closes.branch_id` has no foreign key, so without this a typo
 *  from an org-wide role would open a till for a branch that does not exist.
 *  Not found, never forbidden — the same answer for another tenant's branch. */
async function assertBranch(tx: Tx, branchId: string): Promise<void> {
  const row = await repo.findBranch(tx, branchId)
  if (!row) throw notFound('Branch')
}

async function expectedFor(tx: Tx, branchId: string, businessDate: string): Promise<DailyCloseExpected> {
  const byMethod = await repo.paymentsByMethod(tx, branchId, businessDate)
  const invoiceRow = await repo.paidInvoiceCount(tx, branchId, businessDate)

  /* Money that left the till the same day. A credit-note refund is paid out
   * through `recordCreditNoteRefund` (modules/invoices/invoices.service.ts) as its own row in
   * `credit_note_refunds`, never as a negative payment, so the expected figure
   * must net it out: SAR 100 collected and SAR 20 refunded leaves SAR 80 in the
   * drawer, and a close that expects 100 would record a shortage that is not
   * one. Same branch, same business date, same tender bucket. */
  const refundsByMethod = await repo.refundsByMethod(tx, branchId, businessDate)

  const expected: DailyCloseExpected = {
    cashHalalas: 0,
    cardHalalas: 0,
    transferHalalas: 0,
    otherHalalas: 0,
    storeCreditHalalas: 0,
    invoiceCount: Number(invoiceRow?.n ?? 0),
    paymentCount: 0,
  }
  const add = (method: string, amount: number) => {
    switch (dailyCloseBucketOf(method)) {
      case 'cash':
        expected.cashHalalas += amount
        break
      case 'card':
        expected.cardHalalas += amount
        break
      case 'transfer':
        expected.transferHalalas += amount
        break
      case 'storeCredit':
        expected.storeCreditHalalas += amount
        break
      case 'other':
        expected.otherHalalas += amount
        break
    }
  }
  for (const row of byMethod) {
    expected.paymentCount += Number(row.n)
    add(row.method, Number(row.total))
  }
  for (const row of refundsByMethod) add(row.method, -Number(row.total))
  /* Store credit paid out in notes leaves the drawer like a cash refund. */
  for (const row of await repo.creditPaidOutByMethod(tx, branchId, businessDate)) {
    if (row.method) add(row.method, Number(row.total))
  }
  return expected
}

export interface DayStanding {
  businessDate: string
  branchId: string
  expected: DailyCloseExpected
  close: DailyCloseRecord | null
}

/** The live expected figures for a branch's day (today, in the org's zone,
 *  when no date is asked for) and the record saved for it, if any. */
export async function view(tx: Tx, principal: Principal, branchId: string, asked: string | undefined): Promise<DayStanding> {
  await assertBranch(tx, branchId)
  const businessDate = asked ?? todayIn(await orgTimeZone(tx, principal.orgId))
  const [expected, row] = await Promise.all([
    expectedFor(tx, branchId, businessDate),
    repo.findClose(tx, branchId, businessDate),
  ])
  return { businessDate, branchId, expected, close: row ?? null }
}

/** Saves an `open` (provisional) or `close` (final) count for a branch's day,
 *  freezing the expected figures summed in this same transaction. */
export async function save(
  tx: Tx,
  principal: Principal,
  branchId: string,
  body: DailyCloseBody,
  meta: AuditMeta = {},
): Promise<DayStanding & { close: DailyCloseRecord }> {
  const note = body.note && body.note.length > 0 ? body.note : null

  await assertBranch(tx, branchId)
  const today = todayIn(await orgTimeZone(tx, principal.orgId))
  if (body.businessDate > today) {
    throw ruleViolated('A day that has not happened yet cannot be opened or closed.', 'businessDate')
  }

  /* Create-if-absent first, then lock: two cashiers saving the same day
   * at once meet on the unique index here, not in a 500. */
  const inserted = await repo.insertCloseIfAbsent(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId,
    businessDate: body.businessDate,
    openedBy: principal.userId,
    status: 'open',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  const before = await repo.findClose(tx, branchId, body.businessDate, true)
  if (!before) {
    /* The insert was refused by RLS's WITH CHECK or the row is outside
     * the caller's view: the branch is not theirs. */
    throw badRequest('You cannot close the day for that branch.', 'branchId')
  }
  if (before.status === 'closed') {
    throw conflict(`The day ${body.businessDate} is already closed for this branch.`)
  }

  const expected = await expectedFor(tx, branchId, body.businessDate)
  const counted = body.countedCashHalalas ?? null
  const variance = counted === null ? null : counted - expected.cashHalalas
  const closing = body.action === 'close'
  assertTransition('dailyClose', before.status, closing ? 'closed' : 'open')
  if (closing && variance !== 0 && !note) {
    throw ruleViolated('Explain the difference between the counted and the expected cash.', 'note')
  }

  const after = await repo.updateClose(tx, before.id, {
    expectedCashHalalas: expected.cashHalalas,
    countedCashHalalas: counted,
    varianceHalalas: variance,
    cardTotalHalalas: expected.cardHalalas,
    transferTotalHalalas: expected.transferHalalas,
    invoiceCount: expected.invoiceCount,
    note,
    status: closing ? 'closed' : 'open',
    closedBy: closing ? principal.userId : null,
    closedAt: closing ? new Date() : null,
    updatedBy: principal.userId,
    updatedAt: new Date(),
  })
  if (!after) throw conflict('The daily close changed while it was being saved. Try again.')

  await writeAudit(tx, {
    actor: principal,
    action: closing ? 'transition' : inserted.length > 0 ? 'create' : 'update',
    entity: 'daily_close',
    entityId: after.id,
    before,
    after,
    reason: closing ? `daily close ${body.businessDate}` : null,
    ...meta,
  })
  return { businessDate: body.businessDate, branchId, expected, close: after }
}
