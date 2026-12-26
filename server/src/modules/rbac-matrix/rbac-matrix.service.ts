/** RBAC matrix rules (BLK-013 pack Q): the effective matrix for an
 *  organization (static PERMS overlaid by its active cells) and the writes
 *  that create, change, delete and bulk-replace those cells.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them and invalidates the
 *  organization's cached matrix after the transaction. Queries live in
 *  `rbac-matrix.repository.ts`. The route has already checked the static
 *  `admin` grant and validated module, role and actions before any of this
 *  runs.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { rbacMatrixCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import * as repo from './rbac-matrix.repository'
import type { RbacCellRow } from './rbac-matrix.repository'

export type { RbacCellRow } from './rbac-matrix.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type CellCreateBody = z.infer<typeof rbacMatrixCreate>

/** Effective matrix for this org — static PERMS overlaid by active DB cells. */
export async function loadPermsMatrix(tx: Tx, principal: Principal): Promise<Readonly<Record<string, Record<string, string>>>> {
  const rows = await repo.listActiveCells(tx, principal.orgId)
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

export async function createCell(
  tx: Tx,
  principal: Principal,
  input: CellCreateBody,
  meta: AuditMeta = {},
): Promise<RbacCellRow> {
  const existing = await repo.findCell(tx, principal.orgId, input.module, input.role)
  if (existing) throw conflict('This module/role cell already exists')

  const row = await repo.insertCell(tx, {
    id: ulid(),
    orgId: principal.orgId,
    /* Org-level policy, so this must stay NULL. The unique index is
     * (org_id, module, role) with no branch_id, so only one cell per
     * org/module/role can exist. Stamping the writer's branch would let
     * 0079's RESTRICTIVE r_branch policy hide the cell from principals in
     * other branches, making authorization depend on who loaded it first. */
    branchId: null,
    module: input.module,
    role: input.role,
    actions: input.actions,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('RBAC matrix cell')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'rbac_matrix',
    entityId: `${input.module}:${input.role}`,
    after: row,
    ...meta,
  })
  return row
}

export async function updateCell(
  tx: Tx,
  principal: Principal,
  module: string,
  role: string,
  actions: string,
  meta: AuditMeta = {},
): Promise<RbacCellRow> {
  const before = await repo.findCell(tx, principal.orgId, module, role)
  if (!before) throw notFound('RBAC matrix cell')

  const after = await repo.updateCellActions(tx, principal.orgId, module, role, { actions, updatedBy: principal.userId })
  if (!after) throw conflict('This cell changed since you loaded it')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'rbac_matrix',
    entityId: `${module}:${role}`,
    before: { actions: before.actions },
    after: { actions: after.actions },
    ...meta,
  })
  return after
}

export async function deleteCell(
  tx: Tx,
  principal: Principal,
  module: string,
  role: string,
  meta: AuditMeta = {},
): Promise<void> {
  const before = await repo.findCell(tx, principal.orgId, module, role)
  if (!before) throw notFound('RBAC matrix cell')

  await repo.softDeleteCell(tx, principal.orgId, module, role, { deletedAt: new Date(), updatedBy: principal.userId })

  await writeAudit(tx, {
    actor: principal,
    action: 'delete',
    entity: 'rbac_matrix',
    entityId: `${module}:${role}`,
    /* The one-row result list, as the audit row has always recorded it. */
    before: [before],
    ...meta,
  })
}

/** Replaces the entire matrix in one atomic transaction. Returns the number
 *  of cells written.
 *
 *  Every cell in the body is stored, an empty one included. No row means "the
 *  shipped default applies", so an empty cell left out would hand the role
 *  back exactly the access the body took away; stored as `''` it is a
 *  revocation. A cell the body does not name returns to the default. */
export async function replaceMatrix(
  tx: Tx,
  principal: Principal,
  matrix: Record<string, Record<string, string>>,
  meta: AuditMeta = {},
): Promise<number> {
  /* Soft-delete existing active cells, then insert the new matrix. Hard
   * delete would lose the audit trail's before-state references and break
   * the partial unique index's re-create path on some restore drills. */
  await repo.softDeleteAllCells(tx, principal.orgId, { deletedAt: new Date(), updatedBy: principal.userId })

  const values = [] as { id: string; orgId: string; branchId: string | null; module: string; role: string; actions: string; updatedBy: string }[]
  for (const [mod, roles] of Object.entries(matrix)) {
    for (const [role, actions] of Object.entries(roles)) {
      values.push({
        id: ulid(),
        orgId: principal.orgId,
        /* Org-level policy: NULL, for the reason given in createCell. */
        branchId: null,
        module: mod,
        role,
        actions,
        updatedBy: principal.userId,
      })
    }
  }

  if (values.length > 0) {
    await repo.insertCells(tx, values)
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'bulk_update',
    entity: 'rbac_matrix',
    entityId: 'bulk',
    after: { cellCount: values.length },
    ...meta,
  })
  return values.length
}
