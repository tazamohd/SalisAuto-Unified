/** Estimates: created from lines, approved against a ceiling.
 *
 *  The total is summed from the lines by the server. Approval checks three
 *  things in order — the permission, the SAR ceiling for the role, and
 *  segregation of duties — and an estimate that is already approved is a 409
 *  rather than a second approval on the same record.
 *
 *  The rules live in `modules/estimates/estimates.service.ts` and the queries
 *  in `estimates.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { declinedJobDeclineBody, estimateApproveBody, estimateCreate, estimateUpdate } from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest } from '../http/errors'
import { recordTrigger } from '../ai/triggers'
import { metaOf, principalOf } from '../http/context'
import { autoAdvanceJob } from '../modules/stage-gates/stage-gates.service'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { settleFindingsForLines } from '../services/finding-review'
import { presentRow, type RouteDeps } from './collections'
import { registerEstimateVersionRoutes } from './estimate-versions'
import * as estimatesService from '../modules/estimates/estimates.service'
import type { SettleFindings } from '../modules/estimates/estimates.service'

function def() {
  const found = collectionByKey('estimates')
  if (!found) throw new Error('collection "estimates" is not registered')
  return found
}

function declinedJobsDef() {
  const found = collectionByKey('declinedJobs')
  if (!found) throw new Error('collection "declinedJobs" is not registered')
  return found
}

/** GL-06: a staff-recorded decline settles the released findings on those
 *  lines, stamped as recorded by staff, with this request on their audit. */
function settleFindingsFor(principal: Principal, request: FastifyRequest): SettleFindings {
  return (tx, declinedLineIds) =>
    settleFindingsForLines(tx, {
      acceptedLineIds: [],
      declinedLineIds,
      source: 'staff',
      actor: principal,
      decidedBy: principal.userId,
      request,
    })
}

export function registerEstimateRoutes(app: FastifyInstance, deps: RouteDeps): void {
  registerEstimateVersionRoutes(app, deps)

  app.post('/estimates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const parsed = estimateCreate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid estimate.', issue?.path.join('.'))
    }
    const body = parsed.data

    const row = await withTenant(deps.db, principal, async (tx) => {
      const created = await estimatesService.createEstimate(tx, principal, body, metaOf(request))
      /* AI3: the outbox row for `estimate.created` commits with the estimate
       * itself, so the two cannot come apart. */
      await recordTrigger(request, tx, principal, 'estimate.created', String(created.id))
      return created
    })

    reply.code(201)
    return presentRow(def(), principal, row as Record<string, unknown>)
  })

  app.patch('/estimates/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'e')
    const parsed = estimateUpdate.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid estimate.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      estimatesService.updateEstimate(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  app.get('/estimates/:id/lines', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => estimatesService.estimateLinesFor(tx, principal, id))
  })

  app.post('/estimates/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const parsed = estimateApproveBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      if (issue?.code === 'unrecognized_keys' && issue.keys.includes('acceptedLineIds')) {
        throw badRequest(
          'Staff approval covers every line on the estimate. The customer chooses lines on the approval link; decline a single line with POST /estimates/:id/lines/:lineId/decline.',
          'acceptedLineIds',
        )
      }
      throw badRequest('Invalid approval body.')
    }
    const { id } = request.params as { id: string }

    const after = await withTenant(deps.db, principal, (tx) =>
      estimatesService.approveEstimate(tx, principal, id, parsed.data.reason ?? null, autoAdvanceJob, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  app.post('/estimates/:id/reject', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const { id } = request.params as { id: string }
    const reason = (request.body as { reason?: string } | undefined)?.reason
    if (!reason) throw badRequest('A rejection must say why.', 'reason')

    const after = await withTenant(deps.db, principal, (tx) =>
      estimatesService.rejectEstimate(tx, principal, id, reason, settleFindingsFor(principal, request), metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  app.post('/estimates/:id/lines/:lineId/decline', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'a')
    const parsed = declinedJobDeclineBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid decline.', issue?.path.join('.'))
    }
    const { id, lineId } = request.params as { id: string; lineId: string }

    const created = await withTenant(deps.db, principal, (tx) =>
      estimatesService.declineLine(
        tx,
        principal,
        id,
        lineId,
        parsed.data,
        settleFindingsFor(principal, request),
        metaOf(request),
      ),
    )

    reply.code(201)
    return presentRow(declinedJobsDef(), principal, created)
  })
}
