/** RBAC matrix management (BLK-013 pack Q) — the editable PERMS matrix.
 *
 *  The static PERMS constant in `packages/contract/src/rbac.ts` is the
 *  canonical fallback; this route makes it editable at runtime. The table
 *  `rbac_matrix` stores module→role→actions cells. Authorization reads the
 *  effective matrix from `security/permission-matrix.ts` (static overlaid by
 *  this org's active cells). Every write invalidates that org's cache.
 *
 *  Gated on `admin` via **static** `PERMS` (`requireStaticPermission`), not
 *  the editable matrix. Only `owner`/`superadmin` hold `vcedax` there in the
 *  shipped table; `manager` holds `v` (read-only). Static authority is what
 *  keeps this editor from locking itself out or handing lesser roles control
 *  of every other grant — see `security/permissions.ts`. Matrix rows still
 *  govern every other surface through the auth hook's effective matrix.
 *
 *  The effective-matrix read and the cell writes live in
 *  `modules/rbac-matrix/rbac-matrix.service.ts` and the queries in
 *  `rbac-matrix.repository.ts`; this file is HTTP only. */
import { rbacMatrixCreate, rbacMatrixUpdate } from '@salis/contract'
import { rbacModule, rbacRole, rbacActions } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { invalidatePermissionMatrix, loadPermissionMatrix } from '../security/permission-matrix'
import { requireStaticPermission } from '../security/permissions'
import { presentRow } from './collections'
import type { Database } from '../db/client'
import * as rbac from '../modules/rbac-matrix/rbac-matrix.service'

const MODULE = 'admin'

function def() {
  const found = collectionByKey('rbacMatrix')
  if (!found) throw new Error('collection "rbacMatrix" is not registered')
  return found
}

export function registerRbacMatrixRoutes(app: import('fastify').FastifyInstance, deps: { db: Database }): void {
  app.get('/admin/rbac-matrix', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      return rbac.loadPermsMatrix(tx, principal)
    })
  })

  app.get('/admin/rbac-matrix/:module', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    const { module } = request.params as { module: string }
    if (!rbacModule.safeParse(module).success) throw badRequest('Unknown module', 'module')
    return withTenant(deps.db, principal, async (tx) => {
      const matrix = await rbac.loadPermsMatrix(tx, principal)
      return { module, roles: matrix[module] ?? {} }
    })
  })

  app.get('/admin/rbac-matrix/:module/:role', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    const { module, role } = request.params as { module: string; role: string }
    if (!rbacModule.safeParse(module).success) throw badRequest('Unknown module', 'module')
    if (!rbacRole.safeParse(role).success) throw badRequest('Unknown role', 'role')
    return withTenant(deps.db, principal, async (tx) => {
      const matrix = await rbac.loadPermsMatrix(tx, principal)
      return { module, role, actions: matrix[module]?.[role] ?? '' }
    })
  })

  app.post('/admin/rbac-matrix', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'c')
    const parsed = rbacMatrixCreate.safeParse(request.body)
    if (!parsed.success) throw badRequest('Invalid RBAC matrix cell', parsed.error.issues[0]?.path.join('.'))
    const input = parsed.data

    const result = await withTenant(deps.db, principal, async (tx) => {
      const row = await rbac.createCell(tx, principal, input, metaOf(request))
      return presentRow(def(), principal, row as Record<string, unknown>)
    })

    invalidatePermissionMatrix(principal.orgId)
    reply.code(201)
    return result
  })

  app.patch('/admin/rbac-matrix/:module/:role', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const parsed = rbacMatrixUpdate.safeParse(request.body)
    if (!parsed.success) throw badRequest('Invalid RBAC matrix cell', parsed.error.issues[0]?.path.join('.'))
    const { module, role } = request.params as { module: string; role: string }
    if (!rbacModule.safeParse(module).success) throw badRequest('Unknown module', 'module')
    if (!rbacRole.safeParse(role).success) throw badRequest('Unknown role', 'role')

    const result = await withTenant(deps.db, principal, async (tx) => {
      const after = await rbac.updateCell(tx, principal, module, role, parsed.data.actions, metaOf(request))
      return presentRow(def(), principal, after as Record<string, unknown>)
    })

    invalidatePermissionMatrix(principal.orgId)
    return result
  })

  app.delete('/admin/rbac-matrix/:module/:role', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'd')
    const { module, role } = request.params as { module: string; role: string }
    if (!rbacModule.safeParse(module).success) throw badRequest('Unknown module', 'module')
    if (!rbacRole.safeParse(role).success) throw badRequest('Unknown role', 'role')

    await withTenant(deps.db, principal, (tx) => rbac.deleteCell(tx, principal, module, role, metaOf(request)))

    invalidatePermissionMatrix(principal.orgId)
    reply.code(204)
    return null
  })

  /* Bulk upsert — replace the entire matrix in one atomic transaction. */
  app.post('/admin/rbac-matrix/bulk', async (request, reply) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'e')
    const body = request.body as { matrix: Record<string, Record<string, string>> } | undefined
    if (!body?.matrix) throw badRequest('Expected { matrix: Record<module, Record<role, actions>> }')

    const matrix = body.matrix
    for (const [mod, roles] of Object.entries(matrix)) {
      if (!rbacModule.safeParse(mod).success) throw badRequest(`Unknown module: ${mod}`, 'module')
      for (const [role, actions] of Object.entries(roles)) {
        if (!rbacRole.safeParse(role).success) throw badRequest(`Unknown role: ${role}`, 'role')
        if (!rbacActions.safeParse(actions).success) throw badRequest(`Invalid actions for ${mod}/${role}: ${actions}`, 'actions')
      }
    }

    const cellCount = await withTenant(deps.db, principal, (tx) =>
      rbac.replaceMatrix(tx, principal, matrix, metaOf(request)),
    )

    invalidatePermissionMatrix(principal.orgId)
    reply.code(200)
    return { cellCount }
  })
}

/** Re-export for callers that already imported the provider name from here. */
export { loadPermissionMatrix }
