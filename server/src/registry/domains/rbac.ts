/** The editable RBAC matrix.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { meta } from '../../present'
import { define, type CollectionDef } from '../types'

export const RBAC_COLLECTIONS: readonly CollectionDef[] = [
  /* RBAC matrix — the editable PERMS matrix. Each row is one module→role
   *  cell: which actions (v/c/e/d/a/x) that role has on that module. The
   *  static PERMS constant is the fallback when no rows exist. Gated on
   *  `admin` through the bespoke router (static gate + cache invalidate). */
  define({
    key: 'rbacMatrix',
    path: 'admin/rbac-matrix',
    table: s.rbacMatrix,
    module: 'admin',
    entity: 'rbac_matrix',
    search: ['module', 'role'],
    sortable: ['module', 'role', 'actions'],
    filterable: ['module', 'role'],
    defaultSort: { column: 'module', dir: 'asc' },
    writable: true,
    bespoke: true,
    present: (row) => ({
      ...meta(row),
      module: row.module,
      role: row.role,
      actions: row.actions,
    }),
  }),
]
