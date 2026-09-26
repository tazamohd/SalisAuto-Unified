/** Vehicle checklists — walking a template on a car (BLK-013 wave 2 · pack AC).
 *
 *  `Vehicle-Checklist` was a zero-stat kit. Templates are an ordinary generic
 *  collection (`checklistTemplates`); walking one is here, because every
 *  answer has to be checked against the template's own points and a
 *  completed checklist has to have answered all of them. Both rules are also
 *  CHECKs in 0029, so a direct write cannot slip past this file either.
 *
 *  The template's points are COPIED onto the checklist when it is started, so
 *  editing a template later never rewrites a checklist that was already walked.
 *
 *  Gated on `jobcards` with `c` or `e`: the front desk (`vc`) starts an intake
 *  checklist at the counter, the technician (`ve`) walks one in the bay — the
 *  same "either letter" reasoning the DVHC findings route applies to `e`.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  mergeChecklistAnswers,
  tallyChecklist,
  vehicleChecklistAnswerBody,
  vehicleChecklistCreate,
  type ChecklistAnswer,
  type ChecklistTemplateItem,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { checklistTemplates, vehicleChecklists, vehicles } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { findOne } from '../../query'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, num, parseBody, requireAnyPermission, rows } from './shared'

function refuseUnknownKeys(items: readonly ChecklistTemplateItem[], answers: readonly ChecklistAnswer[]): void {
  const keys = new Set(items.map((item) => item.key))
  const unknown = answers.find((answer) => !keys.has(answer.key))
  if (unknown) throw badRequest(`"${unknown.key}" is not a point on this checklist.`, 'answers')
}

function outcome(items: readonly ChecklistTemplateItem[], answers: readonly ChecklistAnswer[], complete: boolean) {
  const tally = tallyChecklist(items, answers)
  if (complete && tally.unanswered > 0) {
    throw ruleViolated(
      `${tally.unanswered} point${tally.unanswered === 1 ? ' is' : 's are'} still unanswered; a checklist is completed only when every point has a result.`,
      'answers',
    )
  }
  return tally
}

export function registerVehicleChecklistRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/vehicle-checklists', async (request, reply) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'c'],
      ['jobcards', 'e'],
    ])
    const body = parseBody(vehicleChecklistCreate, request.body, 'Invalid checklist.')

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [template] = await tx
        .select()
        .from(checklistTemplates)
        .where(and(eq(checklistTemplates.id, body.templateId), isNull(checklistTemplates.deletedAt)))
        .limit(1)
      if (!template) throw notFound('Checklist template')
      if (!template.active) throw ruleViolated('This checklist template is retired.', 'templateId')
      const items = template.items as ChecklistTemplateItem[]

      /* The subject, resolved under the caller's RLS: a job card or vehicle
       * they cannot see is a 404 here, not a foreign-key error later. */
      let jobCardId: string | null = null
      let vehicleId: string | null = body.vehicleId ?? null
      let vehicleLabel = ''
      let branchId = principal.branchId
      if (body.jobCardId) {
        const job = await findOne(tx, def('jobs'), body.jobCardId)
        jobCardId = String(job.id)
        vehicleId = vehicleId ?? ((job.vehicleId as string | null) ?? null)
        vehicleLabel = String(job.vehicleLabel ?? '')
        branchId = (job.branchId as string | null) ?? branchId
      }
      if (vehicleId) {
        const [vehicle] = await tx
          .select({ id: vehicles.id, plate: vehicles.plate, makeModel: vehicles.makeModel })
          .from(vehicles)
          .where(and(eq(vehicles.id, vehicleId), isNull(vehicles.deletedAt)))
          .limit(1)
        if (!vehicle) throw notFound('Vehicle')
        vehicleLabel = vehicleLabel || `${vehicle.makeModel} · ${vehicle.plate}`
      }

      refuseUnknownKeys(items, body.answers)
      const answers = mergeChecklistAnswers(items, [], body.answers)
      const complete = body.complete === true
      const tally = outcome(items, answers, complete)

      const [row] = await tx
        .insert(vehicleChecklists)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId,
          templateId: template.id,
          templateName: template.name,
          jobCardId,
          vehicleId,
          vehicleLabel,
          items,
          answers,
          status: complete ? 'completed' : 'in_progress',
          passCount: tally.pass,
          failCount: tally.fail,
          naCount: tally.na,
          completedAt: complete ? new Date() : null,
          completedBy: complete ? principal.userId : null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Vehicle checklist')
      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'vehicle_checklist',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return presentRow(def('vehicleChecklists'), principal, row as Record<string, unknown>)
    })
    reply.code(201)
    return created
  })

  app.post('/vehicle-checklists/:id/answers', async (request) => {
    const principal = principalOf(request)
    requireAnyPermission(principal, [
      ['jobcards', 'e'],
      ['jobcards', 'c'],
    ])
    const body = parseBody(vehicleChecklistAnswerBody, request.body, 'Expected { answers }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [before] = await tx
        .select()
        .from(vehicleChecklists)
        .where(and(eq(vehicleChecklists.id, id), isNull(vehicleChecklists.deletedAt)))
        .limit(1)
        .for('update')
      if (!before) throw notFound('Vehicle checklist')
      if (before.status === 'completed') {
        throw ruleViolated('This checklist is completed; its answers are the record.', 'status')
      }
      const items = before.items as ChecklistTemplateItem[]
      refuseUnknownKeys(items, body.answers)
      const answers = mergeChecklistAnswers(items, before.answers as ChecklistAnswer[], body.answers)
      const complete = body.complete === true
      const tally = outcome(items, answers, complete)

      const [after] = await tx
        .update(vehicleChecklists)
        .set({
          answers,
          passCount: tally.pass,
          failCount: tally.fail,
          naCount: tally.na,
          status: complete ? 'completed' : 'in_progress',
          completedAt: complete ? new Date() : null,
          completedBy: complete ? principal.userId : null,
          updatedBy: principal.userId,
        })
        .where(and(eq(vehicleChecklists.id, before.id), eq(vehicleChecklists.version, before.version)))
        .returning()
      if (!after) throw conflict('This checklist changed since you loaded it.')
      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'vehicle_checklist',
        entityId: after.id,
        before: { answers: before.answers, status: before.status },
        after: { answers: after.answers, status: after.status },
        reason: complete ? 'checklist completed' : 'answers recorded',
        ...metaOf(request),
      })
      return presentRow(def('vehicleChecklists'), principal, after as Record<string, unknown>)
    })
  })

  /** Counted over every checklist in scope (§A10), not a page of them. */
  app.get('/workshop/checklists/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{
        total: number
        completed: number
        in_progress: number
        clean: number
        with_failures: number
        failed_items: number
      }>(
        tx,
        sql`
          select
            count(*)::int as total,
            count(*) filter (where status = 'completed')::int as completed,
            count(*) filter (where status = 'in_progress')::int as in_progress,
            count(*) filter (where status = 'completed' and fail_count = 0)::int as clean,
            count(*) filter (where status = 'completed' and fail_count > 0)::int as with_failures,
            coalesce(sum(fail_count) filter (where status = 'completed'), 0)::int as failed_items
          from ${vehicleChecklists}
          where deleted_at is null
        `,
      )
      const [templates] = await rows<{ active: number; total: number }>(
        tx,
        sql`select count(*) filter (where active)::int as active, count(*)::int as total
              from ${checklistTemplates} where deleted_at is null`,
      )
      return {
        checklists: num(totals?.total),
        completed: num(totals?.completed),
        inProgress: num(totals?.in_progress),
        completedClean: num(totals?.clean),
        completedWithFailures: num(totals?.with_failures),
        failedItems: num(totals?.failed_items),
        templates: num(templates?.total),
        activeTemplates: num(templates?.active),
      }
    })
  })
}
