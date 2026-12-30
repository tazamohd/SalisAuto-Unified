/** Shift templates and staff rotation.
 *
 *    GET    /rotation?branchId=                 technicians:v
 *    POST   /shift-templates                    technicians:c
 *    PATCH  /shift-templates/:id                technicians:e
 *    DELETE /shift-templates/:id                technicians:d
 *    POST   /rotation-patterns                  technicians:c
 *    PATCH  /rotation-patterns/:id              technicians:e
 *    DELETE /rotation-patterns/:id              technicians:d
 *    POST   /rotation-assignments               technicians:c
 *    PATCH  /rotation-assignments/:id           technicians:e
 *    DELETE /rotation-assignments/:id           technicians:d
 *    POST   /rotation/preview                   technicians:c + technicians:e
 *    POST   /rotation/generate                  technicians:c + technicians:e
 *
 *  Generation both adds drafts and removes the ones it made before, hence both
 *  grants. The rules live in `modules/rotation/rotation.service.ts`, the queries
 *  in its repository.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import {
  rotationAssignmentCreate,
  rotationAssignmentUpdate,
  rotationGenerate,
  rotationPatternCreate,
  rotationPatternUpdate,
  shiftTemplateCreate,
  shiftTemplateUpdate,
  ulid,
  type RotationAssignment,
  type RotationOverview,
  type RotationPattern,
  type ShiftTemplate,
} from '@salis/contract'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { parseBody } from './crm-loyalty-common'
import type { RouteDeps } from './collections'
import * as rotation from '../modules/rotation/rotation.service'
import type { AssignmentRow, PatternRow, TemplateRow } from '../modules/rotation/rotation.repository'

const MODULE = 'technicians'

const presentTemplate = (row: TemplateRow): ShiftTemplate => ({
  id: row.id,
  branchId: row.branchId,
  code: row.code,
  name: row.name,
  nameAr: row.nameAr,
  startMinute: row.startMinute,
  endMinute: row.endMinute,
  breakMinutes: row.breakMinutes,
  roleLabel: row.roleLabel,
  active: row.active,
})

const presentPattern = ({ pattern, days }: { pattern: PatternRow; days: (string | null)[] }): RotationPattern => ({
  id: pattern.id,
  branchId: pattern.branchId!,
  name: pattern.name,
  nameAr: pattern.nameAr,
  anchorDate: String(pattern.anchorDate),
  days,
  active: pattern.active,
  notes: pattern.notes,
})

const presentAssignment = (row: {
  assignment: AssignmentRow
  employeeName: string | null
}): RotationAssignment => ({
  id: row.assignment.id,
  patternId: row.assignment.patternId,
  employeeId: row.assignment.employeeId,
  employeeName: row.employeeName ?? '',
  offsetDays: row.assignment.offsetDays,
  effectiveFrom: String(row.assignment.effectiveFrom),
  effectiveTo: row.assignment.effectiveTo === null ? null : String(row.assignment.effectiveTo),
})

/** An id that is not one is the same 404 as one that does not exist. */
function idOf(request: FastifyRequest, resource: string): string {
  const { id } = request.params as { id: string }
  if (!ulid.safeParse(id).success) throw notFound(resource)
  return id
}

export function registerRotationRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const inTenant = <T>(principal: Principal, work: Parameters<typeof withTenant<T>>[2]) =>
    withTenant(deps.db, principal, work)

  app.get('/rotation', async (request): Promise<RotationOverview> => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const branch = ulid.safeParse((request.query as Record<string, unknown>).branchId)
    if (!branch.success) throw badRequest('Choose a branch.', 'branchId')
    return inTenant(principal, async (tx) => {
      const found = await rotation.overview(tx, principal, branch.data)
      return {
        templates: found.templates.map(presentTemplate),
        patterns: found.patterns.map(presentPattern),
        assignments: found.assignments.map(presentAssignment),
      }
    })
  })

  app.post('/shift-templates', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseBody(shiftTemplateCreate, request.body, 'Invalid shift template.')
    reply.code(201)
    return inTenant(principal, async (tx) =>
      presentTemplate(await rotation.createTemplate(tx, principal, input, metaOf(request))),
    )
  })

  app.patch('/shift-templates/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const id = idOf(request, 'Shift template')
    const input = parseBody(shiftTemplateUpdate, request.body, 'Invalid shift template.')
    return inTenant(principal, async (tx) =>
      presentTemplate(await rotation.updateTemplate(tx, principal, id, input, metaOf(request))),
    )
  })

  app.delete('/shift-templates/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const id = idOf(request, 'Shift template')
    await inTenant(principal, (tx) => rotation.deleteTemplate(tx, principal, id, metaOf(request)))
    return reply.code(204).send()
  })

  app.post('/rotation-patterns', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseBody(rotationPatternCreate, request.body, 'Invalid rotation pattern.')
    reply.code(201)
    return inTenant(principal, async (tx) =>
      presentPattern(await rotation.createPattern(tx, principal, input, metaOf(request))),
    )
  })

  app.patch('/rotation-patterns/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const id = idOf(request, 'Rotation pattern')
    const input = parseBody(rotationPatternUpdate, request.body, 'Invalid rotation pattern.')
    return inTenant(principal, async (tx) =>
      presentPattern(await rotation.updatePattern(tx, principal, id, input, metaOf(request))),
    )
  })

  app.delete('/rotation-patterns/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const id = idOf(request, 'Rotation pattern')
    await inTenant(principal, (tx) => rotation.deletePattern(tx, principal, id, metaOf(request)))
    return reply.code(204).send()
  })

  app.post('/rotation-assignments', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    const input = parseBody(rotationAssignmentCreate, request.body, 'Invalid assignment.')
    reply.code(201)
    return inTenant(principal, async (tx) =>
      presentAssignment(await rotation.createAssignment(tx, principal, input, metaOf(request))),
    )
  })

  app.patch('/rotation-assignments/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')
    const id = idOf(request, 'Rotation assignment')
    const input = parseBody(rotationAssignmentUpdate, request.body, 'Invalid assignment.')
    return inTenant(principal, async (tx) =>
      presentAssignment(await rotation.updateAssignment(tx, principal, id, input, metaOf(request))),
    )
  })

  app.delete('/rotation-assignments/:id', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'd')
    const id = idOf(request, 'Rotation assignment')
    await inTenant(principal, (tx) => rotation.deleteAssignment(tx, principal, id, metaOf(request)))
    return reply.code(204).send()
  })

  app.post('/rotation/preview', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(rotationGenerate, request.body, 'Invalid date range.')
    return inTenant(principal, (tx) => rotation.preview(tx, principal, input))
  })

  app.post('/rotation/generate', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    requirePermission(principal, MODULE, 'e')
    const input = parseBody(rotationGenerate, request.body, 'Invalid date range.')
    return inTenant(principal, (tx) => rotation.generate(tx, principal, input, metaOf(request)))
  })
}
