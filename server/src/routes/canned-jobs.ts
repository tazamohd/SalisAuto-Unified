/** Canned Jobs — predefined, priced service packages (build-order item 5).
 *
 *  Two things live here that the generic collection router cannot do, for
 *  exactly the reason `estimates`' own create/update do not go through it
 *  either: a canned job's `lines` are a full-replace write with a price
 *  recomputed from them, never a partial column update.
 *
 *  - **Create.** `computeInvoiceTotals` (the same function
 *    `POST /estimates` uses) prices the bundle from its lines; nothing about
 *    the price is accepted from the client.
 *  - **Update.** A `lines` array replaces every existing line and reprices
 *    the job, the same delete-then-insert `PATCH /estimates/:id` runs.
 *    Other fields (`name`, `category`, `active`, …) may be sent alone.
 *
 *  Gated on the `estimates` module — the same people who can create or edit
 *  an estimate maintain the packages that get copied onto one.
 *
 *  The rules live in `modules/canned-jobs/canned-jobs.service.ts` and the
 *  queries in `canned-jobs.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { cannedJobCreate, cannedJobUpdate, fieldHidden } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as cannedJobs from '../modules/canned-jobs/canned-jobs.service'

function def() {
  const found = collectionByKey('cannedJobs')
  if (!found) throw new Error('collection "cannedJobs" is not registered')
  return found
}

export function registerCannedJobRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/canned-jobs', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const parsed = cannedJobCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid canned job.', issue?.path.join('.'))
    }
    const input = parsed.data

    const row = await withTenant(deps.db, principal, (tx) =>
      cannedJobs.createCannedJob(tx, principal, input, metaOf(request)),
    )

    reply.code(201)
    return presentRow(def(), principal, row as Record<string, unknown>)
  })

  app.patch('/canned-jobs/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const parsed = cannedJobUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid canned job.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      cannedJobs.updateCannedJob(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  /** `GET /canned-jobs/:id/lines` — the bundle's line items, the same
   *  sub-resource shape `GET /estimates/:id/lines` returns (raw drizzle
   *  rows, money in halalas), so converting one into estimate lines on the
   *  client is a field rename, not a translation. */
  app.get('/canned-jobs/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    const rows = await withTenant(deps.db, principal, (tx) => cannedJobs.cannedJobLines(tx, id))
    const hidePrices = fieldHidden('Estimate prices', principal.role)
    return { rows: hidePrices ? rows.map((row) => ({ ...row, unitPriceHalalas: null })) : rows }
  })
}
