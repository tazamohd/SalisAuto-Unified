/** Training sessions.
 *
 *    GET    /training/sessions                                      hr:v
 *    POST   /training/sessions                                      hr:c
 *    PATCH  /training/sessions/:id                                  hr:e
 *    POST   /training/sessions/:id/enrolments                       hr:c
 *    DELETE /training/sessions/:id/enrolments/:enrolmentId          hr:e
 *    PATCH  /training/sessions/:id/enrolments/:enrolmentId          hr:e  (attendance)
 *    GET    /training/mine                                          identity
 *
 *  `mine` needs no module grant: any staff login reads its own training. A
 *  customer or supplier has no employee record and is refused.
 */
import type { FastifyInstance } from 'fastify'
import type { z } from 'zod'
import {
  trainingAttendanceUpdate,
  trainingSessionCreate,
  trainingSessionEnrol,
  trainingSessionUpdate,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as sessions from '../modules/training-sessions/training-sessions.service'

const MODULE = 'hr'

function refuseNonStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden({
      en: 'Training records are for staff accounts.',
      ar: 'سجلات التدريب متاحة لحسابات الموظفين فقط.',
    })
  }
}

function parse<T extends z.ZodTypeAny>(schema: T, body: unknown): z.infer<T> {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.') || undefined)
  }
  return parsed.data
}

export function registerTrainingSessionRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const staff = (request: Parameters<typeof principalOf>[0], action: 'v' | 'c' | 'e') => {
    const principal = principalOf(request)
    refuseNonStaff(principal)
    requirePermission(principal, MODULE, action)
    return principal
  }

  app.get('/training/sessions', async (request) => {
    const principal = staff(request, 'v')
    return withTenant(deps.db, principal, async (tx) => ({ rows: await sessions.listSessions(tx, principal) }))
  })

  app.post('/training/sessions', async (request, reply) => {
    const principal = staff(request, 'c')
    const input = parse(trainingSessionCreate, request.body)
    const row = await withTenant(deps.db, principal, (tx) =>
      sessions.createSession(tx, principal, input, metaOf(request)),
    )
    return reply.code(201).send(row)
  })

  app.patch('/training/sessions/:id', async (request) => {
    const principal = staff(request, 'e')
    const input = parse(trainingSessionUpdate, request.body)
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) =>
      sessions.updateSession(tx, principal, id, input, metaOf(request)),
    )
  })

  app.post('/training/sessions/:id/enrolments', async (request, reply) => {
    const principal = staff(request, 'c')
    const { employeeId } = parse(trainingSessionEnrol, request.body)
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      sessions.bookSeat(tx, principal, id, employeeId, metaOf(request)),
    )
    return reply.code(201).send(row)
  })

  app.delete('/training/sessions/:id/enrolments/:enrolmentId', async (request) => {
    const principal = staff(request, 'e')
    const { id, enrolmentId } = request.params as { id: string; enrolmentId: string }
    return withTenant(deps.db, principal, (tx) =>
      sessions.removeBooking(tx, principal, id, enrolmentId, metaOf(request)),
    )
  })

  app.patch('/training/sessions/:id/enrolments/:enrolmentId', async (request) => {
    const principal = staff(request, 'e')
    const { attendance } = parse(trainingAttendanceUpdate, request.body)
    const { id, enrolmentId } = request.params as { id: string; enrolmentId: string }
    return withTenant(deps.db, principal, (tx) =>
      sessions.recordAttendance(tx, principal, id, enrolmentId, attendance, metaOf(request)),
    )
  })

  app.get('/training/mine', async (request) => {
    const principal = principalOf(request)
    refuseNonStaff(principal)
    return withTenant(deps.db, principal, (tx) => sessions.ownTraining(tx, principal))
  })
}
