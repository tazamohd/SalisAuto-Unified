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
 *  govern every other surface through the auth hook's effective matrix. */
import { and, eq, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { rbacMatrixCreate, rbacMatrixUpdate } from '@salis/contract'
import { rbacModule, rbacRole, rbacActions } from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { rbacMatrix } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, conflict, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { invalidatePermissionMatrix, loadPermissionMatrix } from '../security/permission-matrix'
import { requireStaticPermission } from '../security/permissions'
import { presentRow } from './collections'
import type { Database } from '../db/client'
import type { Principal } from '../db/tenant'

const MODULE = 'admin'

function def() {
  const found = collectionByKey('rbacMatrix')
  if (!found) throw new Error('collection "rbacMatrix" is not registered')
  return found
}

/** Effective matrix for this org — static PERMS overlaid by active DB cells. */
export async function loadPermsMatrix(tx: Tx, principal: Principal): Promise<Readonly<Record<string, Record<string, string>>>> {
  const rows = await tx
    .select()
    .from(rbacMatrix)
    .where(and(eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
  if (rows.length === 0) {
    const { PERMS } = await import('@salis/contract')
    return PERMS as unknown as Readonly<Record<string, Record<string, string>>>
  }
  const { PERMS } = await import('@salis/contract')
  const matrix: Record<string, Record<string, string>> = {}
  for (const [mod, roles] of Object.entries(PERMS as Record<string, Record<string, string>>)) {
    matrix[mod] = { ...roles }
  }
  for (const row of rows) {
    if (!matrix[row.module]) matrix[row.module] = {}
    matrix[row.module][row.role] = row.actions
  }
  return matrix
}

export function registerRbacMatrixRoutes(app: import('fastify').FastifyInstance, deps: { db: Database }): void {
  app.get('/admin/rbac-matrix', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, async (tx) => {
      return loadPermsMatrix(tx, principal)
    })
  })

  app.get('/admin/rbac-matrix/:module', async (request) => {
    const principal = principalOf(request)
    requireStaticPermission(principal, MODULE, 'v')
    const { module } = request.params as { module: string }
    if (!rbacModule.safeParse(module).success) throw badRequest('Unknown module', 'module')
    return withTenant(deps.db, principal, async (tx) => {
      const matrix = await loadPermsMatrix(tx, principal)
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
      const matrix = await loadPermsMatrix(tx, principal)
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
      const existing = await tx
        .select()
        .from(rbacMatrix)
        .where(and(eq(rbacMatrix.module, input.module), eq(rbacMatrix.role, input.role), eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
        .limit(1)
      if (existing[0]) throw conflict('This module/role cell already exists')

      const [row] = await tx
        .insert(rbacMatrix)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          module: input.module,
          role: input.role,
          actions: input.actions,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('RBAC matrix cell')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'rbac_matrix',
        entityId: `${input.module}:${input.role}`,
        after: row,
        ...metaOf(request),
      })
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
      const before = await tx
        .select()
        .from(rbacMatrix)
        .where(and(eq(rbacMatrix.module, module), eq(rbacMatrix.role, role), eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
        .limit(1)
      if (!before[0]) throw notFound('RBAC matrix cell')

      const [after] = await tx
        .update(rbacMatrix)
        .set({ actions: parsed.data.actions, updatedBy: principal.userId })
        .where(and(eq(rbacMatrix.module, module), eq(rbacMatrix.role, role), eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
        .returning()
      if (!after) throw conflict('This cell changed since you loaded it')

      await writeAudit(tx, {
        actor: principal,
        action: 'update',
        entity: 'rbac_matrix',
        entityId: `${module}:${role}`,
        before: { actions: before[0].actions },
        after: { actions: after.actions },
        ...metaOf(request),
      })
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

    await withTenant(deps.db, principal, async (tx) => {
      const before = await tx
        .select()
        .from(rbacMatrix)
        .where(and(eq(rbacMatrix.module, module), eq(rbacMatrix.role, role), eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))
        .limit(1)
      if (!before[0]) throw notFound('RBAC matrix cell')

      await tx
        .update(rbacMatrix)
        .set({ deletedAt: new Date(), updatedBy: principal.userId })
        .where(and(eq(rbacMatrix.module, module), eq(rbacMatrix.role, role), eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))

      await writeAudit(tx, {
        actor: principal,
        action: 'delete',
        entity: 'rbac_matrix',
        entityId: `${module}:${role}`,
        before,
        ...metaOf(request),
      })
    })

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

    const cellCount = await withTenant(deps.db, principal, async (tx) => {
      /* Soft-delete existing active cells, then insert the new matrix. Hard
       * delete would lose the audit trail's before-state references and break
       * the partial unique index's re-create path on some restore drills. */
      await tx
        .update(rbacMatrix)
        .set({ deletedAt: new Date(), updatedBy: principal.userId })
        .where(and(eq(rbacMatrix.orgId, principal.orgId), isNull(rbacMatrix.deletedAt)))

      const values = [] as { id: string; orgId: string; branchId: string | null; module: string; role: string; actions: string; updatedBy: string }[]
      for (const [mod, roles] of Object.entries(matrix)) {
        for (const [role, actions] of Object.entries(roles)) {
          if (actions && actions.length > 0) {
            values.push({
              id: ulid(),
              orgId: principal.orgId,
              branchId: principal.branchId,
              module: mod,
              role,
              actions,
              updatedBy: principal.userId,
            })
          }
        }
      }

      if (values.length > 0) {
        await tx.insert(rbacMatrix).values(values)
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'bulk_update',
        entity: 'rbac_matrix',
        entityId: 'bulk',
        after: { cellCount: values.length },
        ...metaOf(request),
      })
      return values.length
    })

    invalidatePermissionMatrix(principal.orgId)
    reply.code(200)
    return { cellCount }
  })
}

/** Re-export for callers that already imported the provider name from here. */
export { loadPermissionMatrix }
