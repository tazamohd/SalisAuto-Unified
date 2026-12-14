/** Team: technicians and departments.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, meta } from '../../present'
import { define, type CollectionDef } from '../types'

export const TEAM_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------------ team */
  define({
    key: 'technicians',
    path: 'technicians',
    table: s.technicians,
    module: 'technicians',
    entity: 'technician',
    search: ['name', 'specialty'],
    sortable: ['name', 'activeJobs', 'rating', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      specialty: row.specialty ?? '',
      jobs: count(row.activeJobs),
      rating: row.rating == null ? '' : row.rating.toFixed(1),
    }),
  }),

  define({
    key: 'departments',
    path: 'admin/departments',
    table: s.departments,
    /* Split from 'admin' (F-038): Staff-Directory/HR-Management/Departments
     * are all 'hr'-module screens, and HR (and Accountant, who also holds an
     * 'hr' grant) need to read this collection without gaining 'admin'
     * itself — branches, users, integrations and templates are not an HR
     * concern. See packages/contract/src/rbac.ts's 'departments' module. */
    module: 'departments',
    entity: 'department',
    search: ['name', 'head', 'costCenter'],
    sortable: ['name', 'headcount', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      head: row.head ?? '',
      headcount: count(row.headcount),
      costCenter: row.costCenter ?? '',
      branch: row.branchLabel ?? '',
      icon: row.icon ?? '',
    }),
    /* F-039: the collection had no writer at all — DepartmentFormModal's "Add
     * Department" 404'd for every role, owner and superadmin included. */
    writable: true,
  }),
]
