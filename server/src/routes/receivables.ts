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
 *  parse the query, name the permission, and shape the answer.
 *
 *  The rules live in `modules/receivables/receivables.service.ts` and the
 *  lookups in its repository; this file parses and checks the grant. */
import type { FastifyInstance } from 'fastify'
import type { ZodTypeAny, z } from 'zod'
import {
  agingQuery,
  partnerLedgerQuery,
  type AgingReport,
  type PartnerLedgerReport,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { riyadhToday } from '../modules/payables/payables.service'
import { requirePermission } from '../security/permissions'
import * as receivables from '../modules/receivables/receivables.service'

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

export function registerReceivablesRoutes(app: FastifyInstance, deps: ReceivablesDeps): void {
  /** Aging for one side of the ledger: the five buckets over every open
   *  document, and the same five per counterparty, worst first. */
  app.get('/accounting/reports/aging', async (request): Promise<AgingReport> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const query = parseQuery(agingQuery, request.query)
    const asOf = query.asOf ?? riyadhToday()

    return withTenant(deps.db, principal, (tx) => receivables.agingOnSide(tx, query.side, asOf))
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

    return withTenant(deps.db, principal, (tx) => receivables.partnerLedgerFor(tx, query))
  })
}

/* Exported for the test that holds the route's as-of default to the Riyadh
 * calendar date rather than the runner's. "How late is this document?" is
 * asked in the workshop's own calendar, which observes no daylight saving;
 * UTC would move every document a day late for three hours each evening.
 * The function is the payables module's own — one Riyadh "today" for both
 * sides of the ledger. */
export { riyadhToday }
