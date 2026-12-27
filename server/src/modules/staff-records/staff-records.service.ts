/** Staff records: every staff login has an employee record (audit tasks
 *  5.1.1 and 5.1.2).
 *
 *  - `ensureEmployeeRecordForStaff` is called by `createStaffUser` inside the
 *    same database transaction that inserts the login. It links an existing
 *    unlinked employee record of the organization with the same name when
 *    there is exactly one, and creates one with the next `EMP-####` number
 *    otherwise. If it throws, the caller's transaction rolls back and no
 *    account is left behind.
 *  - `syncOrganizationStaffEmployeeRecords` is the backfill used by
 *    `scripts/backfill-staff-employees.ts`. It plans the same link-or-create
 *    for every staff login that has no employee record, without writing in
 *    dry-run mode, and applies it when asked to.
 *
 *  Three rules both of them keep:
 *
 *  1. A name is trusted only when it is unambiguous. Exactly one unlinked
 *     employee record with the name is linked; none, or several, means a new
 *     record is created — and when several matched, the result says so, so
 *     payroll can never attach to the wrong person.
 *  2. The record's status matches the account's. An invited login that is
 *     still `pending` gets a `pending` employee record, not an `active` one,
 *     and accepting the invitation activates both together.
 *  3. Every link and every create writes an audit row, in the same
 *     transaction as the change it records.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import * as repo from './staff-records.repository'

export interface StaffEmployeeInput {
  orgId: string
  userId: string
  name: string
  branchId: string | null
  /** The login's own `status`; a record this creates starts in the matching
   *  status. */
  accountStatus: string
  /** The principal the link or create is attributed to and audited under. */
  actor: Principal
  /** How the change arrived, for the audit row. An API call by default. */
  source?: 'api' | 'job'
}

export type EmployeeRecordAction = 'created' | 'linked' | 'already_linked'

/** Why a new record was created rather than an existing one linked. */
export type CreatedReason = 'no_match' | 'ambiguous_name'

export interface EmployeeRecordOutcome {
  action: EmployeeRecordAction
  employeeId: string
  employeeNumber: string
  /** How many unlinked employee records of the organization shared the name. */
  nameMatches: number
  /** Set when `action` is `created`: why nothing was linked. */
  createdReason: CreatedReason | null
  /** A sentence for the caller to pass on when the name was ambiguous. */
  note: string | null
}

/** The employee status that matches an account's. A login that is still
 *  `pending` — invited, not yet accepted — gets a `pending` record, so it is
 *  not an active employee before the person has signed in for the first time.
 *  Any other account status is an active employee. */
export function employeeStatusFor(accountStatus: string): string {
  return accountStatus === 'pending' ? 'pending' : 'active'
}

function ambiguityNote(name: string, matches: number): string {
  return `${matches} unlinked employee records share the name "${name}", so the name is ambiguous and no existing record is linked.`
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

/** The number a new employee of `orgId` takes. Numbering is locked until the
 *  transaction ends, so two creates at once cannot both take the same one. */
export async function assignEmployeeNumber(tx: Tx, orgId: string): Promise<string> {
  await repo.lockEmployeeNumbering(tx, orgId)
  return nextEmployeeNumber(await repo.listEmployeeNumbers(tx, orgId))
}

function trimName(name: string): string {
  return name.trim()
}

/** Creates or links the employee record of a staff login, inside the caller's
 *  transaction. A login that already has a live employee record is returned
 *  unchanged (`already_linked`). Exactly one unlinked employee record of the
 *  same organization with the same name (trimmed, case-insensitive) is linked,
 *  and its own status is left as it was — it is an existing employee, not a
 *  new one. Otherwise a new employee record is created with the next number,
 *  in the status that matches the account. The name of the action is
 *  deliberately explicit so callers can audit it. */
export async function ensureEmployeeRecordForStaff(
  tx: Tx,
  input: StaffEmployeeInput,
): Promise<EmployeeRecordOutcome> {
  const orgId = input.orgId
  const name = trimName(input.name)
  const source = input.source ?? 'api'

  await repo.lockEmployeeNumbering(tx, orgId)

  const existing = await repo.findEmployeeByUserId(tx, orgId, input.userId)
  if (existing) {
    return {
      action: 'already_linked',
      employeeId: existing.id,
      employeeNumber: existing.employeeNumber,
      nameMatches: 0,
      createdReason: null,
      note: null,
    }
  }

  const candidates = await repo.listUnlinkedEmployeesByName(tx, orgId, name)
  /* More than one match is the case this must never guess at: two unlinked
   *  employees share a name, and linking either could put one person's pay on
   *  the other's record. A new record is created instead, and the outcome
   *  says why. */
  const ambiguous = candidates.length > 1
  if (candidates.length === 1) {
    const target = candidates[0]!
    const linked = await repo.linkEmployeeToUser(tx, {
      orgId,
      employeeId: target.id,
      userId: input.userId,
      actorId: input.actor.userId,
    })
    const linkedRow = linked ?? (await repo.findEmployeeByUserId(tx, orgId, input.userId))
    if (linkedRow) {
      await writeAudit(tx, {
        actor: input.actor,
        action: 'update',
        entity: 'employee',
        entityId: linkedRow.id,
        before: { userId: null },
        after: {
          event: 'staff_employee_linked',
          userId: input.userId,
          employeeNumber: linkedRow.employeeNumber,
          name,
        },
        source,
      })
      return {
        action: 'linked',
        employeeId: linkedRow.id,
        employeeNumber: linkedRow.employeeNumber,
        nameMatches: 1,
        createdReason: null,
        note: null,
      }
    }
    /* The one candidate was linked or removed between the read and the write;
     *  nothing is left to link, so a record is created below. */
  }

  const used = await repo.listEmployeeNumbers(tx, orgId)
  const employeeNumber = nextEmployeeNumber(used)
  const employeeId = ulid()
  const status = employeeStatusFor(input.accountStatus)
  const createdReason: CreatedReason = ambiguous ? 'ambiguous_name' : 'no_match'
  const note = ambiguous ? ambiguityNote(name, candidates.length) : null
  await repo.insertEmployee(tx, {
    id: employeeId,
    orgId,
    branchId: input.branchId,
    name,
    employeeNumber,
    status,
    userId: input.userId,
    actorId: input.actor.userId,
  })
  await writeAudit(tx, {
    actor: input.actor,
    action: 'create',
    entity: 'employee',
    entityId: employeeId,
    after: {
      event: 'staff_employee_created',
      userId: input.userId,
      employeeNumber,
      name,
      status,
      nameMatches: candidates.length,
      createdReason,
    },
    source,
  })
  return { action: 'created', employeeId, employeeNumber, nameMatches: candidates.length, createdReason, note }
}

/** Activates the employee record of a login that has just accepted its
 *  invitation, inside the transaction that activates the login. Payroll and
 *  the roster read `active` employees only, so a record left `pending` would
 *  never be paid. Does nothing for a login with no pending record: a customer
 *  portal account, or an existing employee whose record was linked. */
export async function activateEmployeeRecordForAcceptedInvite(
  tx: Tx,
  input: { orgId: string; userId: string; actor: Principal },
): Promise<void> {
  const activated = await repo.activatePendingEmployee(tx, {
    orgId: input.orgId,
    userId: input.userId,
    actorId: input.actor.userId,
  })
  if (!activated) return
  await writeAudit(tx, {
    actor: input.actor,
    action: 'update',
    entity: 'employee',
    entityId: activated.id,
    before: { status: 'pending' },
    after: {
      event: 'staff_employee_activated',
      userId: input.userId,
      employeeNumber: activated.employeeNumber,
      status: 'active',
    },
    source: 'api',
  })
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
  /** How many unlinked employee records of the organization shared the name. */
  nameMatches: number
  /** Set when `action` is `create`: why nothing would be linked. */
  createdReason: CreatedReason | null
  /** A sentence for the caller to pass on when the name is ambiguous. */
  note: string | null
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
    return {
      action: 'already_linked',
      employeeId: existing.id,
      employeeNumber: existing.employeeNumber,
      nameMatches: 0,
      createdReason: null,
      note: null,
    }
  }

  const candidates = await repo.listUnlinkedEmployeesByName(tx, orgId, name)
  /* The write path's rule, with one extra condition: a record an earlier
   *  login of this plan would already have linked is not available to this
   *  one. */
  const target =
    candidates.length === 1 ? candidates.find((candidate) => !state.claimedEmployeeIds.has(candidate.id)) : undefined
  if (target) {
    state.claimedEmployeeIds.add(target.id)
    return {
      action: 'link',
      employeeId: target.id,
      employeeNumber: target.employeeNumber,
      nameMatches: 1,
      createdReason: null,
      note: null,
    }
  }

  const employeeNumber = nextEmployeeNumber(state.reservedNumbers)
  state.reservedNumbers.add(employeeNumber)
  const ambiguous = candidates.length > 1
  return {
    action: 'create',
    employeeId: '(new)',
    employeeNumber,
    nameMatches: candidates.length,
    createdReason: ambiguous ? 'ambiguous_name' : 'no_match',
    note: ambiguous ? ambiguityNote(name, candidates.length) : null,
  }
}

export interface StaffRecordChange {
  userId: string
  name: string
  role: string
  action: PlannedEmployeeAction
  employeeId: string
  employeeNumber: string
  /** How many unlinked employee records of the organization shared the name. */
  nameMatches: number
  /** Set when `action` is `create`: why nothing was (or would be) linked. */
  createdReason: CreatedReason | null
  /** A sentence for the caller to pass on when the name was ambiguous. */
  note: string | null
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
  input: { orgId: string; actor: Principal; apply: boolean },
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
        {
          orgId: input.orgId,
          userId: staff.userId,
          name: staff.name,
          branchId: staff.branchId,
          accountStatus: staff.status,
          actor: input.actor,
        },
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
        nameMatches: plan.nameMatches,
        createdReason: plan.createdReason,
        note: plan.note,
      })
    }
    return result
  }

  for (const staff of missing) {
    /* The list above may be out of date by now: an invitation accepted since
     * would leave a `pending` record beside an active login for good. */
    const accountStatus = await repo.lockStaffAccountStatus(tx, input.orgId, staff.userId)
    if (accountStatus === null) continue
    const outcome = await ensureEmployeeRecordForStaff(tx, {
      orgId: input.orgId,
      userId: staff.userId,
      name: staff.name,
      branchId: staff.branchId,
      accountStatus,
      actor: input.actor,
      source: 'job',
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
      nameMatches: outcome.nameMatches,
      createdReason: outcome.createdReason,
      note: outcome.note,
    })
  }
  return result
}
