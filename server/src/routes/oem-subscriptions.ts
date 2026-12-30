/** OEM Software Subscriptions (BLK-013) — the commercial terms of the OEM
 *  diagnostic tools in `oem_tools`.
 *
 *    GET   /integrations/oem-subscriptions/summary   totals (§A10)       settings:v
 *    POST  /integrations/oem-subscriptions           add a tool          settings:c
 *    PATCH /integrations/oem-subscriptions/:id       set its terms       settings:e
 *
 *  **Reuse, not duplication.** `oem_tools` already backs OEM Integrations
 *  (PRODUCTION_READY) and is served read-only by the `oemTools` collection;
 *  `drizzle/0043` added the terms to it as nullable columns. `expires_on` is
 *  the renewal date — writing `renewsOn` sets it and clears `expires_label`
 *  (the design's em-dash placeholder), so OEM Integrations shows the same real
 *  date this screen does rather than a second answer. The generic collection
 *  stays read-only: brand, tool, protocol and connection status are that
 *  screen's, and a generic PATCH would let this one rewrite them.
 *
 *  Gated on `settings`, the module `oemTools` already carries (owner/superadmin
 *  `vcedax`, manager `ve`, test). Nothing is widened.
 *
 *  **Counted only where recorded.** A tool with no seats recorded is not a tool
 *  with zero seats: `seats`/`seatsInUse`/`annualCost` sum over the tools that
 *  carry the figure, and `*Recorded` says how many that is.
 *
 *  The rules live in `modules/oem-subscriptions/oem-subscriptions.service.ts`
 *  and the queries in `oem-subscriptions.repository.ts`; this file is the HTTP
 *  half.
 */
import type { FastifyInstance } from 'fastify'
import type { z } from 'zod'
import { oemSubscriptionUpdate, oemToolCreate } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'
import * as oemSubscriptions from '../modules/oem-subscriptions/oem-subscriptions.service'

const MODULE = 'settings'

function toolsDef() {
  const def = collectionByKey('oemTools')
  if (!def) throw new Error('collection "oemTools" is not registered')
  return def
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
  }
  return parsed.data as z.infer<T>
}

export function registerOemSubscriptionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/integrations/oem-subscriptions/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => oemSubscriptions.subscriptionSummary(tx))
  })

  app.post('/integrations/oem-subscriptions', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parse(oemToolCreate, request.body)
    const created = await withTenant(deps.db, principal, async (tx) => {
      const row = await oemSubscriptions.addSubscribedTool(tx, principal, input, metaOf(request))
      return presentRow(toolsDef(), principal, row as unknown as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.patch('/integrations/oem-subscriptions/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const input = parse(oemSubscriptionUpdate, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const after = await oemSubscriptions.updateSubscriptionTerms(tx, principal, id, input, metaOf(request))
      return presentRow(toolsDef(), principal, after as unknown as Record<string, unknown>)
    })
  })
}
