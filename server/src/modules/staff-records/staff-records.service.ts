/** Staff records: every staff login has an employee record (audit tasks
 *  5.1.1 and 5.1.2).
 *
 *  - `ensureEmployeeRecordForStaff` is called by `createStaffUser` inside the
 *    same database transaction that inserts the login. It links an existing
 *    unlinked employee record of the organization with the same name, or
 *    creates one with the next `EMP-####` number. If it throws, the caller's
 *    transaction rolls back and no account is left behind.
 *  - `syncOrganizationStaffEmployeeRecords` is the backfill used by
 *    `scripts/backfill-staff-employees.ts`. It plans the same link-or-create
 *    for every staff login that has no employee record, without writing in
 *    dry-run mode, and applies it when asked to.
 */
import { ulid } from 'ulid'
import type { Tx } from '../../db/tenant'
import * as repo from './staff-records.repository'

export interface StaffEmployeeInput {
  orgId: string
  userId: string
  name: string
  branchId: string | null
  /** The user credited as creator/updater of an employee row this creates. */
  actorId: string
}

export type EmployeeRecordAction = 'created' | 'linked' | 'already_linked'

export interface EmployeeRecordOutcome {
  action: EmployeeRecordAction
  employeeId: string
  employeeNumber: string
}

/** The next `EMP-####` number after every number already used, soft-deleted
 *  rows included. A number that does not follow the `EMP-` pattern (an
 *  imported record) is ignored when measuring the high-water mark. */
export function nextEmployeeNumber(used: Iterable<string>): string {
  let highest = 0
  for (const number of used) {
    const match = /^EMP-(\d+)$/.exec(number.trim())
    if (!match) continue
    const value = Number(match[1])
    if (Number.isSafeInteger(value) && value > highest) highest = value
  }
  return `EMP-${String(highest + 1).padStart(4, '0')}`
}

function trimName(name: string): string {
  return name.trim()
}

/** Creates or links the employee record of a staff login, inside the caller's
 *  transaction. A login that already has a live employee record is returned
 *  unchanged (`already_linked`). An unlinked employee record of the same
 *  organization with the same name (trimmed, case-insensitive) is linked;
 *  otherwise a new `active` employee record is created with the next number.
 *  The name of the action is deliberately explicit so callers can audit it. */
export async function ensureEmployeeRecordForStaff(
  tx: Tx,
  input: StaffEmployeeInput,
): Promise<EmployeeRecordOutcome> {
  const orgId = input.orgId
  const name = trimName(input.name)

  await repo.lockEmployeeNumbering(tx, orgId)

  const existing = await repo.findEmployeeByUserId(tx, orgId, input.userId)
  if (existing) {
    return { action: 'already_linked', employeeId: existing.id, employeeNumber: existing.employeeNumber }
  }

  const candidates = await repo.listUnlinkedEmployeesByName(tx, orgId, name)
  if (candidates.length > 0) {
    const target = candidates[0]!
    const linked = await repo.linkEmployeeToUser(tx, {
      orgId,
      employeeId: target.id,
      userId: input.userId,
      actorId: input.actorId,
    })
    const linkedRow = linked ?? (await repo.findEmployeeByUserId(tx, orgId, input.userId))
    if (linkedRow) {
      return { action: 'linked', employeeId: linkedRow.id, employeeNumber: linkedRow.employeeNumber }
    }
  }

  const used = await repo.listEmployeeNumbers(tx, orgId)
  const employeeNumber = nextEmployeeNumber(used)
  const employeeId = ulid()
  await repo.insertEmployee(tx, {
    id: employeeId,
    orgId,
    branchId: input.branchId,
    name,
    employeeNumber,
    userId: input.userId,
    actorId: input.actorId,
  })
  return { action: 'created', employeeId, employeeNumber }
}

export type PlannedEmployeeAction = 'create' | 'link' | 'already_linked'

export interface PlannedEmployeeRecord {
  action: PlannedEmployeeAction
  /** For `link`: the existing employee record. For `create`: the id the new
   *  record would receive if applied. */
  employeeId: string
  /** For `link` / `already_linked`: that record's number. For `create`: the
   *  number the new record would receive. */
  employeeNumber: string
}

/** Read-only twin of `ensureEmployeeRecordForStaff` for the dry run. It never
 *  writes: `reservedNumbers` and `claimedEmployeeIds` carry the choices made
 *  for earlier logins of the same plan so two planned creates cannot claim one
 *  number and two planned links cannot claim one unlinked record. */
export async function planEmployeeRecordForStaff(
  tx: Tx,
  input: StaffEmployeeInput,
  state: { reservedNumbers: Set<string>; claimedEmployeeIds: Set<string> },
): Promise<PlannedEmployeeRecord> {
  const orgId = input.orgId
  const name = trimName(input.name)

  const existing = await repo.findEmployeeByUserId(tx, orgId, input.userId)
  if (existing) {
    return { action: 'already_linked', employeeId: existing.id, employeeNumber: existing.employeeNumber }
  }

  const candidates = await repo.listUnlinkedEmployeesByName(tx, orgId, name)
  const target = candidates.find((candidate) => !state.claimedEmployeeIds.has(candidate.id))
  if (target) {
    state.claimedEmployeeIds.add(target.id)
    return { action: 'link', employeeId: target.id, employeeNumber: target.employeeNumber }
  }

  const employeeNumber = nextEmployeeNumber(state.reservedNumbers)
  state.reservedNumbers.add(employeeNumber)
  return { action: 'create', employeeId: '(new)', employeeNumber }
}

export interface StaffRecordChange {
  userId: string
  name: string
  role: string
  action: PlannedEmployeeAction
  employeeId: string
  employeeNumber: string
}

export interface OrganizationStaffRecordsResult {
  /** Staff logins of the organization with no employee record before the run. */
  missing: number
  created: number
  linked: number
  changes: StaffRecordChange[]
}

/** Plans (dry run) or applies the employee-record link for every staff login
 *  of one organization that has none. Runs inside the caller's transaction
 *  with the organization's tenant context already set. */
export async function syncOrganizationStaffEmployeeRecords(
  tx: Tx,
  input: { orgId: string; actorId: string; apply: boolean },
): Promise<OrganizationStaffRecordsResult> {
  const missing = await repo.listStaffAccountsWithoutEmployee(tx, input.orgId)
  const result: OrganizationStaffRecordsResult = { missing: missing.length, created: 0, linked: 0, changes: [] }
  if (missing.length === 0) return result

  if (!input.apply) {
    const state = {
      reservedNumbers: new Set(await repo.listEmployeeNumbers(tx, input.orgId)),
      claimedEmployeeIds: new Set<string>(),
    }
    for (const staff of missing) {
      const plan = await planEmployeeRecordForStaff(
        tx,
        { orgId: input.orgId, userId: staff.userId, name: staff.name, branchId: staff.branchId, actorId: input.actorId },
        state,
      )
      if (plan.action === 'create') result.created += 1
      if (plan.action === 'link') result.linked += 1
      result.changes.push({
        userId: staff.userId,
        name: staff.name,
        role: staff.role,
        action: plan.action,
        employeeId: plan.employeeId,
        employeeNumber: plan.employeeNumber,
      })
    }
    return result
  }

  for (const staff of missing) {
    const outcome = await ensureEmployeeRecordForStaff(tx, {
      orgId: input.orgId,
      userId: staff.userId,
      name: staff.name,
      branchId: staff.branchId,
      actorId: input.actorId,
    })
    if (outcome.action === 'created') result.created += 1
    if (outcome.action === 'linked') result.linked += 1
    result.changes.push({
      userId: staff.userId,
      name: staff.name,
      role: staff.role,
      action: outcome.action === 'created' ? 'create' : outcome.action === 'linked' ? 'link' : 'already_linked',
      employeeId: outcome.employeeId,
      employeeNumber: outcome.employeeNumber,
    })
  }
  return result
}
