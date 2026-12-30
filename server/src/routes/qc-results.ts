/** Quality control that is recorded (workshop flow, phase 5).
 *
 *    GET   /workshop/qc-checklist   jobcards:v        the garage's checklist (D-220), or the standard seven
 *    POST  /jobs/:id/qc-result      jobcards:a | e    one QC attempt: pass (needs `a`) or return (`e` or `a`)
 *
 *  Job core C2 (0228) — rounds of the six fixed items, and the release gate:
 *
 *    GET   /jobs/:id/qc-rounds      jobcards:v        every round, oldest first
 *    POST  /jobs/:id/qc-rounds      jobcards:a | e    one round of all six: a pass (6/6) needs `a`;
 *                                                     a fail (`e` or `a`) flags rework and sends the card back to repair
 *    GET   /jobs/:id/release-gate   jobcards:v        the release checks and whether the card may be released
 *
 *  An attempt is a new `quality_control` row (0082, extended by 0144) holding
 *  what was checked, as the inspector saw it, the road test when there was one
 *  (0205), and the decision. It never moves
 *  the card: passing QC is a person's act, and the move out of `qc` stays on
 *  `POST /jobs/:id/transition`, where `jobcards:a` and segregation of duties
 *  are checked. The gate there (D-219) reads the latest attempt — a pass to go
 *  to delivery, a return with its reason to go back to repair.
 */
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { DEFAULT_QC_CHECKLIST, qcResultBody, qcRoundBody, type QcChecklistItem } from '@salis/contract'
import { qcRoundPassed } from '@salis/contract/rules'
import { evaluateReleaseGate, listQcRounds, submitQcRound } from '../services/jobcore'
import { writeAudit } from '../audit/audit'
import { qualityControl } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import { presentRow, type RouteDeps } from './collections'
import { collectionByKey } from '../registry'
import { readOrgDecision } from '../services/org-decisions'
import { loadJob } from '../modules/workshop/workshop.service'

/** The garage's QC checklist, or the standard seven when it has not set one. */
export async function readQcChecklist(tx: Tx, orgId: string): Promise<{ configured: boolean; items: readonly QcChecklistItem[] }> {
  const configured = await readOrgDecision(tx, orgId, 'workshop.qcChecklist')
  return configured ? { configured: true, items: configured } : { configured: false, items: DEFAULT_QC_CHECKLIST }
}

function qcDef() {
  const found = collectionByKey('qualityControl')
  if (!found) throw new Error('collection "qualityControl" is not registered')
  return found
}

export function registerQcResultRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/jobs/:id/qc-rounds', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => ({ rows: await listQcRounds(tx, (await loadJob(tx, id)).id) }))
  })

  app.post('/jobs/:id/qc-rounds', async (request, reply) => {
    const principal = principalOf(request)
    requireStaff(principal)
    const parsed = qcRoundBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid QC round.', issue?.path.join('.'))
    }
    const passes = qcRoundPassed(Object.fromEntries(parsed.data.items.map((i) => [i.key, i])))
    if (passes) requirePermission(principal, 'jobcards', 'a')
    else if (!hasPermission(principal, 'jobcards', 'a')) requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }
    const outcome = await withTenant(deps.db, principal, async (tx) =>
      submitQcRound(tx, principal, await loadJob(tx, id, { forUpdate: true }), parsed.data, metaOf(request)),
    )
    reply.code(201)
    return outcome
  })

  app.get('/jobs/:id/release-gate', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => evaluateReleaseGate(tx, principal, await loadJob(tx, id), metaOf(request)))
  })

  app.get('/workshop/qc-checklist', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, (tx) => readQcChecklist(tx, principal.orgId))
  })

  app.post('/jobs/:id/qc-result', async (request, reply) => {
    const principal = principalOf(request)
    const parsed = qcResultBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid QC result.', issue?.path.join('.'))
    }
    const body = parsed.data
    /* Passing is the approval the QC role is named for (`jobcards:a`, F-014);
     * a return for rework is also open to whoever may edit the card. */
    if (body.result === 'pass') requirePermission(principal, 'jobcards', 'a')
    else if (!hasPermission(principal, 'jobcards', 'a')) requirePermission(principal, 'jobcards', 'e')
    const { id } = request.params as { id: string }

    const row = await withTenant(deps.db, principal, async (tx) => {
      const job = await loadJob(tx, id, { forUpdate: true })
      if (job.stage !== 'qc') {
        throw ruleViolated(`Job card ${job.code} is at ${job.stage}; a QC result is recorded at quality check.`, 'stage')
      }

      /* Every item on the garage's list, once each, and nothing else: a pass
       * with an item missing is a pass nobody checked. */
      const { items: checklist } = await readQcChecklist(tx, principal.orgId)
      const given = new Map(body.items.map((item) => [item.key, item]))
      if (given.size !== body.items.length) throw badRequest('An item is listed twice.', 'items')
      const unknown = body.items.find((item) => !checklist.some((c) => c.key === item.key))
      if (unknown) throw badRequest(`"${unknown.key}" is not on this garage's QC checklist.`, 'items')
      const missing = checklist.find((c) => !given.has(c.key))
      if (missing) throw badRequest(`"${missing.label}" was not checked.`, 'items')
      const failed = checklist.filter((c) => !given.get(c.key)!.passed)
      if (body.result === 'pass' && failed.length > 0) {
        throw ruleViolated(`A pass needs every item passed; not passed: ${failed.map((c) => c.label).join(', ')}.`, 'items')
      }

      /* The car was driven after it came in, so its odometer cannot read less
       * than it did at the counter. */
      if (body.odometerAfterKm !== undefined && job.odometerKm != null && body.odometerAfterKm < job.odometerKm) {
        throw ruleViolated(
          `The odometer after the road test (${body.odometerAfterKm} km) is below the check-in reading (${job.odometerKm} km).`,
          'odometerAfterKm',
        )
      }

      const recorded = checklist.map((c) => ({
        key: c.key,
        label: c.label,
        ...(c.labelAr ? { labelAr: c.labelAr } : {}),
        passed: given.get(c.key)!.passed,
        ...(given.get(c.key)!.note ? { note: given.get(c.key)!.note } : {}),
      }))
      const [created] = await tx
        .insert(qualityControl)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: job.branchId,
          jobCardId: job.id,
          status: body.result === 'pass' ? 'passed' : 'returned',
          passed: body.result === 'pass',
          result: body.result,
          inspectedBy: principal.userId,
          inspectedAt: new Date(),
          notes: body.notes ?? null,
          checklist: recorded,
          roadTestM: body.roadTestM ?? null,
          odometerAfterKm: body.odometerAfterKm ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'quality_control',
        entityId: created!.id,
        after: { jobCardId: job.id, result: body.result, checklist: recorded, notes: body.notes ?? null, roadTestM: body.roadTestM ?? null, odometerAfterKm: body.odometerAfterKm ?? null },
        reason: body.result === 'return' ? (body.notes ?? null) : null,
        ...metaOf(request),
      })
      return created!
    })

    reply.code(201)
    return presentRow(qcDef(), principal, row as Record<string, unknown>)
  })
}
