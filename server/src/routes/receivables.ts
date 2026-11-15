/** Aging, both sides, and the partner ledger (finance F2-09).
 *
 *   - GET /accounting/reports/aging          accounting:v
 *   - GET /accounting/reports/partner-ledger accounting:v
 *
 *  Both are reads, both inside `withTenant`, so row-level security scopes
 *  every row to the caller's organization and branch; neither route names
 *  either. Gated on `accounting:v`, the same gate the trial balance and the
 *  General Ledger carry: a Billing role holds none and is refused here too.
 *
 *  The arithmetic is in `../accounting/aging.ts` — one five-bucket CASE for
 *  the two sides, and the line-based partner ledger — because the payables
 *  summary reads the same CASE from there. These routes are the boundary: they
 *  parse the query, name the permission, and shape the answer. */
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeAny, z } from 'zod'
import {
  agingQuery,
  partnerLedgerQuery,
  type AgingReport,
  type PartnerLedgerReport,
} from '@salis/contract'
import { aging, partnerLedger } from '../accounting/aging'
import type { Database } from '../db/client'
import { chartOfAccounts, partners } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'

const MODULE = 'accounting'

export interface ReceivablesDeps {
  db: Database
}

function parseQuery<S extends ZodTypeAny>(schema: S, query: unknown): z.infer<S> {
  const parsed = schema.safeParse(query ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.'))
  }
  return parsed.data
}

/** Today in Riyadh, `YYYY-MM-DD`. "How late is this document?" is asked in the
 *  workshop's own calendar, which observes no daylight saving; UTC would move
 *  every document a day late for three hours each evening. The same function
 *  the payables summary uses, for the same reason. */
function riyadhToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function registerReceivablesRoutes(app: FastifyInstance, deps: ReceivablesDeps): void {
  /** Aging for one side of the ledger: the five buckets over every open
   *  document, and the same five per counterparty, worst first. */
  app.get('/accounting/reports/aging', async (request): Promise<AgingReport> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = parseQuery(agingQuery, request.query)
    const asOf = query.asOf ?? riyadhToday()

    return withTenant(deps.db, principal, async (tx) => {
      const totals = await aging(tx, query.side, asOf)
      return { side: query.side, asOf, ...totals }
    })
  })

  /** One partner's movement on the reconcilable accounts, with a running
   *  balance and a server-computed opening balance. */
  app.get('/accounting/reports/partner-ledger', async (request): Promise<PartnerLedgerReport> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = parseQuery(partnerLedgerQuery, request.query)
    if (query.from && query.to && query.from > query.to) {
      throw badRequest('"from" cannot be later than "to".', 'from')
    }

    return withTenant(deps.db, principal, async (tx) => {
      /* The partner is read inside the tenant transaction, so a partner id
       * from another organization is a 404 rather than an empty ledger — the
       * caller learns the id is wrong instead of reading it as "no
       * movement". */
      const [partner] = await tx
        .select({ id: partners.id, name: partners.name })
        .from(partners)
        .where(and(eq(partners.id, query.partnerId), isNull(partners.deletedAt)))
        .limit(1)
      if (!partner) throw notFound('That partner could not be found.')

      if (query.accountId) {
        const [account] = await tx
          .select({ id: chartOfAccounts.id, reconcile: chartOfAccounts.reconcile })
          .from(chartOfAccounts)
          .where(and(eq(chartOfAccounts.id, query.accountId), isNull(chartOfAccounts.deletedAt)))
          .limit(1)
        if (!account) throw notFound('That account could not be found.')
        /* A non-reconcilable account carries no partner position: asking for
         * one would always answer "nothing", which reads as a settled partner
         * rather than as the wrong question. */
        if (!account.reconcile) {
          throw badRequest(
            'That account is not reconcilable, so it carries no partner ledger.',
            'accountId',
          )
        }
      }

      const ledger = await partnerLedger(tx, {
        partnerId: query.partnerId,
        from: query.from,
        to: query.to,
        accountId: query.accountId,
      })
      return {
        partnerId: partner.id,
        partnerName: partner.name,
        from: query.from ?? null,
        to: query.to ?? null,
        ...ledger,
      }
    })
  })
}

/* Exported for the test that holds the route's as-of default to the Riyadh
 * calendar date rather than the runner's. */
export { riyadhToday }
