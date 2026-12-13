/** The branch's end-of-day cash-up (Workshop Flow · finance, `drizzle/0146`).
 *
 *    GET  /daily-close?date=YYYY-MM-DD[&branchId=]   payments:v
 *    POST /daily-close                               payments:a, Idempotency-Key
 *
 *  The expected figures are the server's: the day's `payments` at the branch,
 *  by `paid_on` and tender (`dailyCloseBucketOf`), summed under the caller's
 *  own RLS. GET sums them live; POST sums them again inside the transaction
 *  that writes the record and freezes them on it, so what the cashier counted
 *  against is exactly what was stored. The client sends only the counted cash.
 *
 *  `open` saves a provisional count and may be repeated; `close` is final. A
 *  closed day refuses a second close or a recount with 409, and a non-zero
 *  variance needs a note. A future business date is refused: a day that has
 *  not happened has no till to count.
 *
 *  The branch is the caller's own for a branch-scoped role. An org-wide role
 *  (owner, accountant) has no single till, so it names one with `branchId`
 *  when its session carries no branch; with neither, the request is a 400
 *  rather than a guess. RLS (`r_branch`) is still the boundary — a branch the
 *  caller cannot see sums to nothing and its record reads as absent.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ulid } from 'ulid'
import {
  dailyCloseBody,
  dailyCloseBucketOf,
  type DailyCloseExpected,
  type DailyCloseRow,
  type DailyCloseView,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { orgTimeZone } from '../db/org-timezone'
import { branches, creditNoteRefunds, dailyCloses, payments } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import { idempotencyKeyOf, once } from './invoices'
import type { RouteDeps } from './collections'
import { assertTransition } from '../writers'

const ENDPOINT = 'POST /daily-close'

type DailyCloseRecord = typeof dailyCloses.$inferSelect

/** `YYYY-MM-DD` that names a real calendar day. The contract's regex accepts
 *  `2026-02-31`; PostgreSQL would then fail the cast with a 500. */
function realDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

/** Today's calendar day in the organization's own time zone. */
function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function branchOf(principal: Principal, requested: unknown): string {
  if (principal.scope === 'all' || principal.scope === 'platform') {
    if (typeof requested === 'string' && requested.length > 0) return requested
  }
  if (principal.branchId) return principal.branchId
  throw badRequest('Choose the branch whose day you are closing.', 'branchId')
}

/** A named branch must be one of this organization's (under the caller's
 *  RLS): `daily_closes.branch_id` has no foreign key, so without this a typo
 *  from an org-wide role would open a till for a branch that does not exist.
 *  Not found, never forbidden — the same answer for another tenant's branch. */
async function assertBranch(tx: Tx, branchId: string): Promise<void> {
  const [row] = await tx
    .select({ id: branches.id })
    .from(branches)
    .where(and(eq(branches.id, branchId), isNull(branches.deletedAt)))
    .limit(1)
  if (!row) throw notFound('Branch')
}

async function expectedFor(tx: Tx, branchId: string, businessDate: string): Promise<DailyCloseExpected> {
  const live = and(
    eq(payments.branchId, branchId),
    eq(payments.paidOn, businessDate),
    isNull(payments.deletedAt),
  )
  const byMethod = await tx
    .select({
      method: payments.method,
      total: sql<string>`coalesce(sum(${payments.amountHalalas}), 0)`,
      n: sql<number>`count(*)::int`,
    })
    .from(payments)
    .where(live)
    .groupBy(payments.method)
  const [invoiceRow] = await tx
    .select({ n: sql<number>`count(distinct ${payments.invoiceId})::int` })
    .from(payments)
    .where(live)

  /* Money that left the till the same day. A credit-note refund is paid out
   * through `recordCreditNoteRefund` (routes/invoices.ts) as its own row in
   * `credit_note_refunds`, never as a negative payment, so the expected figure
   * must net it out: SAR 100 collected and SAR 20 refunded leaves SAR 80 in the
   * drawer, and a close that expects 100 would record a shortage that is not
   * one. Same branch, same business date, same tender bucket. */
  const refundsByMethod = await tx
    .select({
      method: creditNoteRefunds.method,
      total: sql<string>`coalesce(sum(${creditNoteRefunds.amountHalalas}), 0)`,
    })
    .from(creditNoteRefunds)
    .where(
      and(
        eq(creditNoteRefunds.branchId, branchId),
        eq(creditNoteRefunds.paidOn, businessDate),
        isNull(creditNoteRefunds.deletedAt),
      ),
    )
    .groupBy(creditNoteRefunds.method)

  const expected: DailyCloseExpected = {
    cashHalalas: 0,
    cardHalalas: 0,
    transferHalalas: 0,
    otherHalalas: 0,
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
  return expected
}

async function loadClose(
  tx: Tx,
  branchId: string,
  businessDate: string,
  lock = false,
): Promise<DailyCloseRecord | undefined> {
  const query = tx
    .select()
    .from(dailyCloses)
    .where(
      and(
        eq(dailyCloses.branchId, branchId),
        eq(dailyCloses.businessDate, businessDate),
        isNull(dailyCloses.deletedAt),
      ),
    )
    .limit(1)
  const [row] = lock ? await query.for('update') : await query
  return row
}

function present(row: DailyCloseRecord): DailyCloseRow {
  return {
    id: row.id,
    orgId: row.orgId,
    branchId: row.branchId,
    businessDate: row.businessDate,
    openedBy: row.openedBy,
    closedBy: row.closedBy,
    expectedCashHalalas: row.expectedCashHalalas,
    countedCashHalalas: row.countedCashHalalas,
    varianceHalalas: row.varianceHalalas,
    cardTotalHalalas: row.cardTotalHalalas,
    transferTotalHalalas: row.transferTotalHalalas,
    invoiceCount: row.invoiceCount,
    status: row.status === 'closed' ? 'closed' : 'open',
    note: row.note,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    version: row.version,
  }
}

function dateOf(request: FastifyRequest): string | undefined {
  const raw = (request.query as Record<string, unknown> | undefined)?.date
  if (raw === undefined || raw === '') return undefined
  if (typeof raw !== 'string' || !realDate(raw)) throw badRequest('date must be a real YYYY-MM-DD day.', 'date')
  return raw
}

export function registerDailyCloseRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/daily-close', async (request): Promise<DailyCloseView> => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    const branchId = branchOf(principal, (request.query as Record<string, unknown> | undefined)?.branchId)
    const asked = dateOf(request)

    return withTenant(deps.db, principal, async (tx) => {
      await assertBranch(tx, branchId)
      const businessDate = asked ?? todayIn(await orgTimeZone(tx, principal.orgId))
      const [expected, row] = await Promise.all([
        expectedFor(tx, branchId, businessDate),
        loadClose(tx, branchId, businessDate),
      ])
      return { businessDate, branchId, expected, close: row ? present(row) : null }
    })
  })

  app.post('/daily-close', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'a')
    assertNotImpersonating(principal, 'payments')
    const key = idempotencyKeyOf(request, 'A daily close')
    const parsed = dailyCloseBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid daily close.', issue?.path.join('.'))
    }
    const body = parsed.data
    if (!realDate(body.businessDate)) throw badRequest('businessDate must be a real day.', 'businessDate')
    const branchId = branchOf(principal, (request.body as Record<string, unknown> | undefined)?.branchId)
    const note = body.note && body.note.length > 0 ? body.note : null

    const result = await withTenant(deps.db, principal, (tx) =>
      once(tx, request, { principal, endpoint: ENDPOINT, status: 200, key }, async (): Promise<DailyCloseView> => {
        await assertBranch(tx, branchId)
        const today = todayIn(await orgTimeZone(tx, principal.orgId))
        if (body.businessDate > today) {
          throw ruleViolated('A day that has not happened yet cannot be opened or closed.', 'businessDate')
        }

        /* Create-if-absent first, then lock: two cashiers saving the same day
         * at once meet on the unique index here, not in a 500. */
        const inserted = await tx
          .insert(dailyCloses)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId,
            businessDate: body.businessDate,
            openedBy: principal.userId,
            status: 'open',
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .onConflictDoNothing()
          .returning({ id: dailyCloses.id })
        const before = await loadClose(tx, branchId, body.businessDate, true)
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

        const [after] = await tx
          .update(dailyCloses)
          .set({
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
          .where(eq(dailyCloses.id, before.id))
          .returning()
        if (!after) throw conflict('The daily close changed while it was being saved. Try again.')

        await writeAudit(tx, {
          actor: principal,
          action: closing ? 'transition' : inserted.length > 0 ? 'create' : 'update',
          entity: 'daily_close',
          entityId: after.id,
          before,
          after,
          reason: closing ? `daily close ${body.businessDate}` : null,
          ...metaOf(request),
        })
        return { businessDate: body.businessDate, branchId, expected, close: present(after) }
      }),
    )

    reply.code(result.status)
    return result.body
  })
}
