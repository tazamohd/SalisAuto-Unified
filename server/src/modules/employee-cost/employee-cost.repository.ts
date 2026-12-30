/** Employee cost breakdown: the queries behind reading and saving one
 *  employee's cost profile and lines, and the list of every employee's.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. RLS (`drizzle/0182`)
 *  confines every one to the caller's organization.
 */
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import { employeeCostLines, employeeCostProfiles, employees } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EmployeeRow = typeof employees.$inferSelect
export type ProfileRow = typeof employeeCostProfiles.$inferSelect
export type LineRow = typeof employeeCostLines.$inferSelect

/** The profile fields a save writes. */
export type ProfileValues = {
  nationality: 'saudi' | 'non_saudi'
  annualLeaveDays: number | null
  overheadHalalas?: number
  markupBasisPoints?: number
  notes: string | null
}

/** One line as a save writes it, already trimmed and defaulted. */
export type LineValues = {
  code: string
  label: string
  labelAr: string | null
  category: string
  basis: string
  amountHalalas: number
  periodMonths: number | null
  rateBasisPoints: number | null
  inWageBase: boolean
  active: boolean
  sort: number
}

/** The live employee, optionally locked `FOR UPDATE`. */
export async function findLiveEmployee(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<EmployeeRow | undefined> {
  const base = tx
    .select()
    .from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt)))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  return rows[0]
}

/** The employee's live cost profile, if one was ever saved. */
export async function findProfile(tx: Tx, employeeId: string): Promise<ProfileRow | undefined> {
  const rows = await tx
    .select()
    .from(employeeCostProfiles)
    .where(and(eq(employeeCostProfiles.employeeId, employeeId), isNull(employeeCostProfiles.deletedAt)))
    .limit(1)
  return rows[0]
}

/** The employee's live cost lines, in display order. */
export async function findLines(tx: Tx, employeeId: string): Promise<LineRow[]> {
  return tx
    .select()
    .from(employeeCostLines)
    .where(and(eq(employeeCostLines.employeeId, employeeId), isNull(employeeCostLines.deletedAt)))
    .orderBy(asc(employeeCostLines.sort), asc(employeeCostLines.id))
}

export async function updateProfile(
  tx: Tx,
  id: string,
  values: ProfileValues,
  updatedBy: string,
  now: Date,
): Promise<void> {
  await tx
    .update(employeeCostProfiles)
    .set({ ...values, updatedBy, updatedAt: now })
    .where(eq(employeeCostProfiles.id, id))
}

export async function insertProfile(
  tx: Tx,
  owner: { orgId: string; branchId: string | null; employeeId: string; userId: string },
  values: ProfileValues,
): Promise<void> {
  await tx.insert(employeeCostProfiles).values({
    id: ulid(),
    orgId: owner.orgId,
    branchId: owner.branchId,
    employeeId: owner.employeeId,
    ...values,
    createdBy: owner.userId,
    updatedBy: owner.userId,
  })
}

/** Soft-deletes the given lines. */
export async function retireLines(tx: Tx, ids: readonly string[], updatedBy: string, now: Date): Promise<void> {
  if (!ids.length) return
  await tx
    .update(employeeCostLines)
    .set({ deletedAt: now, updatedBy, updatedAt: now })
    .where(inArray(employeeCostLines.id, [...ids]))
}

export async function insertLines(
  tx: Tx,
  owner: { orgId: string; branchId: string | null; employeeId: string; userId: string },
  lines: readonly LineValues[],
): Promise<void> {
  if (!lines.length) return
  await tx.insert(employeeCostLines).values(
    lines.map((line) => ({
      id: ulid(),
      orgId: owner.orgId,
      branchId: owner.branchId,
      employeeId: owner.employeeId,
      ...line,
      createdBy: owner.userId,
      updatedBy: owner.userId,
    })),
  )
}

/** Every live employee, by employee number. */
export async function listLiveEmployees(tx: Tx): Promise<EmployeeRow[]> {
  return tx.select().from(employees).where(isNull(employees.deletedAt)).orderBy(asc(employees.employeeNumber))
}

/** Every live cost profile in the organization. */
export async function listProfiles(tx: Tx): Promise<ProfileRow[]> {
  return tx.select().from(employeeCostProfiles).where(isNull(employeeCostProfiles.deletedAt))
}

/** Every live cost line in the organization, in display order. */
export async function listLines(tx: Tx): Promise<LineRow[]> {
  return tx
    .select()
    .from(employeeCostLines)
    .where(isNull(employeeCostLines.deletedAt))
    .orderBy(asc(employeeCostLines.sort), asc(employeeCostLines.id))
}
