/** Team: technicians and departments.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import { inArray } from 'drizzle-orm'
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
    /* Whether the person behind this row is still working here.
     *
     *  `technicians` has no status column of its own: a technician who has
     *  left is deleted from the roster. The one other state a member of staff
     *  has is the account they sign in with, and `technicians.user_id` is
     *  that link — a technician made by `POST /admin/staff` carries the id of
     *  the account it created for them.
     *
     *  So the account's status is read here: one query per page, inside the
     *  caller's own transaction and therefore under its row-level security,
     *  so it can only ever name an account of this organization. `active` is
     *  true when there is no account behind the row — a technician on the
     *  roster without a login of their own — or when that account is
     *  `active`. An account that is still an unanswered invitation, or one
     *  that has been disabled, is not active.
     *
     *  **Why the collection carries it.** A booking may only be given to
     *  somebody who is here: the appointment board's technician picker reads
     *  this, so a name typed once cannot outlive the person it named. The
     *  server owns the rule, because only the server knows what an account's
     *  status means. */
    augment: async (tx, rows) => {
      const ids = rows.map((row) => String(row.userId ?? '')).filter((id) => id.length > 0)
      if (ids.length === 0) return rows.map((row) => ({ ...row, active: true }))
      const accounts = await tx
        .select({ id: s.users.id, status: s.users.status })
        .from(s.users)
        .where(inArray(s.users.id, ids))
      const statusById = new Map(accounts.map((account) => [account.id, account.status]))
      return rows.map((row) => {
        const account = row.userId ? statusById.get(String(row.userId)) : undefined
        return { ...row, active: account === undefined ? true : account === 'active' }
      })
    },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      specialty: row.specialty ?? '',
      jobs: count(row.activeJobs),
      rating: row.rating == null ? '' : row.rating.toFixed(1),
      /* The account behind the row, read by `augment` above. */
      active: (row as typeof row & { active?: boolean }).active !== false,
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
