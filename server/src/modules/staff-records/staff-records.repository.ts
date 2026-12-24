/** Database access for the staff-record link between a login (`users`) and
 *  its employee record (`employees`).
 *
 *  Every function takes the caller's transaction: `createStaffUser` runs it
 *  inside the same tenant transaction that inserts the login, so an employee
 *  step that fails rolls the account back with it; the backfill script runs it
 *  inside a transaction whose tenant context is the organization being
 *  processed.
 */
import { and, asc, eq, isNull, inArray, notExists, sql } from 'drizzle-orm'
import { STAFF_ACCOUNT_ROLES } from '@salis/contract'
import { employees, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export interface EmployeeNumberRow {
  id: string
  employeeNumber: string
}

/** The live employee record already linked to this login, if there is one. */
export async function findEmployeeByUserId(
  tx: Tx,
  orgId: string,
  userId: string,
): Promise<EmployeeNumberRow | null> {
  const [row] = await tx
    .select({ id: employees.id, employeeNumber: employees.employeeNumber })
    .from(employees)
    .where(
      and(
        eq(employees.orgId, orgId),
        eq(employees.userId, userId),
        isNull(employees.deletedAt),
      ),
    )
    .limit(1)
  return row ?? null
}

/** Unlinked employee records of this organization whose name matches, oldest
 *  first. Names are compared trimmed and case-insensitively: the employee
 *  screen and the staff form both accept free spacing and casing. */
export async function listUnlinkedEmployeesByName(
  tx: Tx,
  orgId: string,
  name: string,
): Promise<EmployeeNumberRow[]> {
  return tx
    .select({ id: employees.id, employeeNumber: employees.employeeNumber })
    .from(employees)
    .where(
      and(
        eq(employees.orgId, orgId),
        isNull(employees.userId),
        isNull(employees.deletedAt),
        sql`lower(btrim(${employees.name})) = lower(btrim(${name}))`,
      ),
    )
    .orderBy(asc(employees.createdAt), asc(employees.id))
}

/** Links an unlinked employee record to the login. Returns null when another
 *  caller linked or removed it between the read and this write. */
export async function linkEmployeeToUser(
  tx: Tx,
  input: { orgId: string; employeeId: string; userId: string; actorId: string },
): Promise<EmployeeNumberRow | null> {
  const [row] = await tx
    .update(employees)
    .set({ userId: input.userId, updatedBy: input.actorId, updatedAt: new Date() })
    .where(
      and(
        eq(employees.id, input.employeeId),
        eq(employees.orgId, input.orgId),
        isNull(employees.userId),
        isNull(employees.deletedAt),
      ),
    )
    .returning({ id: employees.id, employeeNumber: employees.employeeNumber })
  return row ?? null
}

/** Moves the login's own `pending` employee record to `active`. Any other
 *  status is left alone, so an existing employee whose record was linked
 *  (on leave, terminated) is not changed by the login becoming usable. */
export async function activatePendingEmployee(
  tx: Tx,
  input: { orgId: string; userId: string; actorId: string },
): Promise<EmployeeNumberRow | null> {
  const [row] = await tx
    .update(employees)
    .set({ status: 'active', updatedBy: input.actorId, updatedAt: new Date() })
    .where(
      and(
        eq(employees.orgId, input.orgId),
        eq(employees.userId, input.userId),
        eq(employees.status, 'pending'),
        isNull(employees.deletedAt),
      ),
    )
    .returning({ id: employees.id, employeeNumber: employees.employeeNumber })
  return row ?? null
}

/** Every employee number the organization has ever used, soft-deleted rows
 *  included: a deleted record still holds its `(org_id, employee_number)`
 *  unique key, so the next number must clear it too.
 *
 *  The key is unique across the organization, but a branch-scoped caller sees
 *  only their own branch's records (`r_branch`), so their next number could be
 *  one another branch already holds. This one read therefore runs at
 *  organization scope (`all`, which `p_tenant` still confines to `app.org_id`)
 *  and puts the caller's own scope back before returning. A failure in between
 *  aborts the transaction, and the setting goes with it. Only numbers leave
 *  this function. */
export async function listEmployeeNumbers(tx: Tx, orgId: string): Promise<string[]> {
  const [caller] = (await tx.execute(
    sql`select coalesce(current_setting('app.scope', true), '') as scope`,
  )) as unknown as { scope: string }[]
  const narrowed = caller?.scope !== 'platform' && caller?.scope !== 'all'
  if (narrowed) await tx.execute(sql`select set_config('app.scope', 'all', true)`)
  const rows = await tx
    .select({ employeeNumber: employees.employeeNumber })
    .from(employees)
    .where(eq(employees.orgId, orgId))
  if (narrowed) await tx.execute(sql`select set_config('app.scope', ${caller?.scope ?? ''}, true)`)
  return rows.map((row) => row.employeeNumber)
}

/** Serialises number assignment for one organization until the transaction
 *  ends, so two staff accounts created at once cannot pick the same next
 *  `EMP-####`. */
export async function lockEmployeeNumbering(tx: Tx, orgId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'staff-records:' + orgId}))`)
}

export interface NewEmployeeRow {
  id: string
  orgId: string
  branchId: string | null
  name: string
  employeeNumber: string
  /** The status the record starts in — the status of the login it belongs to. */
  status: string
  userId: string
  actorId: string
}

export async function insertEmployee(tx: Tx, row: NewEmployeeRow): Promise<void> {
  await tx.insert(employees).values({
    id: row.id,
    orgId: row.orgId,
    branchId: row.branchId,
    name: row.name,
    employeeNumber: row.employeeNumber,
    status: row.status,
    userId: row.userId,
    createdBy: row.actorId,
    updatedBy: row.actorId,
  })
}

export interface StaffAccountRow {
  userId: string
  name: string
  branchId: string | null
  role: string
  /** The login's own status; the employee record is created to match it. */
  status: string
}

/** Staff logins of the organization that have no live employee record linked
 *  to them. Who counts as staff is the contract's `STAFF_ACCOUNT_ROLES`: portal
 *  customers, supplier portal logins, platform administrators and the `test`
 *  account are not employees of the garage and are left alone. */
export async function listStaffAccountsWithoutEmployee(
  tx: Tx,
  orgId: string,
): Promise<StaffAccountRow[]> {
  return tx
    .select({
      userId: users.id,
      name: users.name,
      branchId: users.branchId,
      role: users.role,
      status: users.status,
    })
    .from(users)
    .where(
      and(
        eq(users.orgId, orgId),
        inArray(users.role, [...STAFF_ACCOUNT_ROLES]),
        isNull(users.deletedAt),
        notExists(
          tx
            .select({ one: sql`1` })
            .from(employees)
            .where(
              and(
                eq(employees.orgId, orgId),
                eq(employees.userId, users.id),
                isNull(employees.deletedAt),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(users.createdAt), asc(users.id))
}

/** Locks one login and reads its status as it is now, or null when it has been
 *  removed. `acceptInvite` updates the same row, so an acceptance is either
 *  finished before this read or waits until the caller's transaction ends and
 *  then finds the employee record that transaction created. */
export async function lockStaffAccountStatus(tx: Tx, orgId: string, userId: string): Promise<string | null> {
  const [row] = await tx
    .select({ status: users.status })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.orgId, orgId), isNull(users.deletedAt)))
    .for('update')
    .limit(1)
  return row?.status ?? null
}
