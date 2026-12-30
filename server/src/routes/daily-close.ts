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
 *
 *  The rules live in `modules/daily-close/daily-close.service.ts` and the
 *  queries in its repository; this file parses, checks the grants, resolves
 *  the branch, replays an Idempotency-Key and presents.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { dailyCloseBody, type DailyCloseRow, type DailyCloseView } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { assertNotImpersonating } from '../security/impersonation'
import * as dailyClose from '../modules/daily-close/daily-close.service'
import type { DailyCloseRecord } from '../modules/daily-close/daily-close.repository'
import { idempotencyKeyOf, once } from './invoices'
import type { RouteDeps } from './collections'

const ENDPOINT = 'POST /daily-close'

/** `YYYY-MM-DD` that names a real calendar day. The contract's regex accepts
 *  `2026-02-31`; PostgreSQL would then fail the cast with a 500. */
function realDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function branchOf(principal: Principal, requested: unknown): string {
  if (principal.scope === 'all' || principal.scope === 'platform') {
    if (typeof requested === 'string' && requested.length > 0) return requested
  }
  if (principal.branchId) return principal.branchId
  throw badRequest('Choose the branch whose day you are closing.', 'branchId')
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
      const day = await dailyClose.view(tx, principal, branchId, asked)
      return { ...day, close: day.close ? present(day.close) : null }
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

    const result = await withTenant(deps.db, principal, (tx) =>
      once(tx, request, { principal, endpoint: ENDPOINT, status: 200, key }, async (): Promise<DailyCloseView> => {
        const day = await dailyClose.save(tx, principal, branchId, body, metaOf(request))
        return { ...day, close: present(day.close) }
      }),
    )

    reply.code(result.status)
    return result.body
  })
}
