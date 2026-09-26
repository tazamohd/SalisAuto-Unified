/** The call center's follow-up queue (BLK-013 pack R).
 *
 *  `GET /call-center/follow-ups?on=YYYY-MM-DD` — every open follow-up
 *  (`status = 'follow_up_required'`) due on or before `on`, oldest due first,
 *  with the overdue and due-today counts over the whole set.
 *
 *  Why an endpoint rather than the generic list: the generic filters are
 *  equality only (`query.ts`), and "due today *or earlier*" is a range. The
 *  counts are computed here for the §A10 reason as well — the row list is
 *  capped, and a console that counted the rows it holds would report a page's
 *  worth of backlog as the backlog. `truncated` says when the cap bit.
 *
 *  **"Today" is the caller's.** `on` is required and is the client's own local
 *  calendar date. The server assumes no organization time zone — there is no
 *  such setting — so deriving "today" here would silently use the server's
 *  UTC date and move the boundary by three hours for a workshop in Riyadh.
 *
 *  Gated on `callcenter:v`, the module the `callLogs` collection belongs to, so
 *  no cell in the RBAC matrix moves. Rows go through the collection's own
 *  `presentRow`, so they are the exact wire shape the list serves, redaction
 *  included. Tenant isolation is the table's FORCE'd RLS under `withTenant`.
 */
import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { isoDate } from '@salis/contract'
import { callLogs } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

/** The most rows one response carries. The counts are not capped. */
export const FOLLOW_UP_ROW_LIMIT = 200

export function registerCallCenterRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/call-center/follow-ups', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'callcenter', 'v')

    const parsed = isoDate.safeParse((request.query as Record<string, unknown> | undefined)?.on)
    if (!parsed.success) {
      throw badRequest('"on" is required: the calendar date to read the queue for, as YYYY-MM-DD.', 'on')
    }
    const on = parsed.data
    const def = collectionByKey('callLogs')!

    return withTenant(deps.db, principal, async (tx) => {
      const open = and(
        eq(callLogs.status, 'follow_up_required'),
        lte(callLogs.followUpDue, on),
        isNull(callLogs.deletedAt),
      )

      /* Both counts in one pass over the same predicate as the rows, so the
       * tiles and the list cannot disagree. The driver can hand counts back as
       * strings, hence `Number()`. */
      const [counts] = await tx
        .select({
          overdue: sql<number | string>`count(*) filter (where ${callLogs.followUpDue} < ${on})`,
          dueToday: sql<number | string>`count(*) filter (where ${callLogs.followUpDue} = ${on})`,
        })
        .from(callLogs)
        .where(open)

      const rows = (await tx
        .select()
        .from(callLogs)
        .where(open)
        .orderBy(asc(callLogs.followUpDue), asc(callLogs.startedAt))
        .limit(FOLLOW_UP_ROW_LIMIT)) as unknown as Record<string, unknown>[]

      const overdue = Number(counts?.overdue ?? 0)
      const dueToday = Number(counts?.dueToday ?? 0)
      const total = overdue + dueToday
      return {
        on,
        overdue,
        dueToday,
        total,
        truncated: total > rows.length,
        rows: rows.map((row) => presentRow(def, principal, row)),
      }
    })
  })
}
