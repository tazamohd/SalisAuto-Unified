/** Workshop tools rules: the register's summary, the late-return and
 *  maintenance-due lists, checkout and return, a technician's request and the
 *  decision on it, and a recorded service.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `workshop-tools.repository.ts`. The route has already checked the
 *  `inventory` grant before any of this runs — except the approve letter a
 *  cancel of someone else's request needs, which depends on the request and
 *  so is handed in by the route as `authorize`. The "why" of the crib — the
 *  append-only log, the request-and-approve step, the organization's own
 *  calendar day — is written at the top of `routes/workshop-tools.ts`.
 */
import { ulid } from 'ulid'
import {
  TOOL_CALIBRATION_WINDOW_DAYS,
  type ToolCheckoutBody,
  type ToolRequestCreate,
  type ToolRequestDecisionBody,
  type ToolReturnBody,
  type ToolServiceBody,
} from '@salis/contract'
import {
  TOOL_MAINTENANCE_WINDOW_DAYS,
  lateToolReturns,
  toolMaintenanceDueOn,
  toolMaintenanceReminders,
  type ToolLoan,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import { assertTransition } from '../../writers/writers'
import * as repo from './workshop-tools.repository'
import type { ToolRequestRow } from './workshop-tools.repository'

export type { ToolRequestRow, ToolRow } from './workshop-tools.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function toolsDef() {
  const found = collectionByKey('workshopTools')
  if (!found) throw new Error('collection "workshopTools" is not registered')
  return found
}

function requestsDef() {
  const found = collectionByKey('workshopToolRequests')
  if (!found) throw new Error('collection "workshopToolRequests" is not registered')
  return found
}

/** The organization's own calendar day. Every "late" and "due" decision here
 *  is made against this, never a browser clock and never the server's own
 *  locale (§A10 and the `/summary` note in the route). */
async function orgToday(tx: Tx, orgId: string): Promise<{ today: string; timezone: string }> {
  const timezone = await orgTimeZone(tx, orgId)
  const row = await repo.currentDate(tx, timezone)
  if (!row) throw new Error('the database returned no current date')
  return { today: row.today, timezone }
}

/* ─────────────────────────────────────────────────────────────── reads */

export async function summary(tx: Tx, principal: Principal) {
  const timezone = await orgTimeZone(tx, principal.orgId)
  const totals = await repo.toolTotals(tx, timezone, {
    calibrationDays: TOOL_CALIBRATION_WINDOW_DAYS,
    maintenanceDays: TOOL_MAINTENANCE_WINDOW_DAYS,
  })
  const queue = await repo.requestQueue(tx)

  return {
    tools: totals?.tools ?? 0,
    byStatus: {
      available: totals?.available ?? 0,
      checkedOut: totals?.checked_out ?? 0,
      maintenance: totals?.maintenance ?? 0,
      retired: totals?.retired ?? 0,
    },
    calibration: {
      overdue: totals?.calibration_overdue ?? 0,
      dueSoon: totals?.calibration_due_soon ?? 0,
      windowDays: TOOL_CALIBRATION_WINDOW_DAYS,
      noCalibrationDate: totals?.no_calibration_date ?? 0,
      asOf: totals?.today ?? null,
      timezone,
    },
    /* An open-ended loan is counted, never called late: a tool issued with
     * no promised date has nothing to be late against (GL-10). */
    loans: {
      onLoan: totals?.checked_out ?? 0,
      late: totals?.late_returns ?? 0,
      dueToday: totals?.due_back_today ?? 0,
      openEnded: totals?.open_ended_loans ?? 0,
    },
    maintenance: {
      overdue: totals?.maintenance_overdue ?? 0,
      dueSoon: totals?.maintenance_due_soon ?? 0,
      neverServiced: totals?.never_serviced ?? 0,
      notTracked: totals?.maintenance_not_tracked ?? 0,
      windowDays: TOOL_MAINTENANCE_WINDOW_DAYS,
    },
    requests: {
      pending: queue?.pending ?? 0,
      approved: queue?.approved ?? 0,
    },
  }
}

/** Every checked-out tool whose promised date has passed, ordered by the
 *  contract's `lateToolReturns`. */
export async function lateReturns(tx: Tx, principal: Principal) {
  const { today, timezone } = await orgToday(tx, principal.orgId)
  const loans = await repo.datedLoans(tx)

  const late = lateToolReturns(loans as ToolLoan[], today)
  return {
    asOf: today,
    timezone,
    rows: late,
    totals: { late: late.length, onLoanWithDate: loans.length },
  }
}

/** The service reminders due today, ordered by the contract's
 *  `toolMaintenanceReminders`. */
export async function maintenanceDue(tx: Tx, principal: Principal) {
  const { today, timezone } = await orgToday(tx, principal.orgId)
  const scheduled = await repo.scheduledTools(tx)

  const due = toolMaintenanceReminders(scheduled, today)
  return {
    asOf: today,
    timezone,
    windowDays: TOOL_MAINTENANCE_WINDOW_DAYS,
    rows: due,
    totals: { due: due.length, onSchedule: scheduled.length },
  }
}

/* ──────────────────────────────────────────────────── checkout / return */

export async function checkout(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ToolCheckoutBody,
  meta: AuditMeta = {},
): Promise<repo.ToolRow> {
  const before = await findOne(tx, toolsDef(), id)
  if (before.status !== 'available') {
    throw conflict(
      before.status === 'checked_out'
        ? `This tool is already checked out to ${String(before.holderTechnicianName ?? 'someone')}.`
        : `A tool in "${String(before.status)}" cannot be checked out.`,
    )
  }
  assertTransition('workshopTool', String(before.status), 'checked_out')
  const tech = await repo.findTechnician(tx, body.technicianId)
  if (!tech) throw ruleViolated('That technician does not exist in this workshop.', 'technicianId')

  /* The request-and-approve step (GL-10). A checkout either fulfils an
   * approved request, or is a direct issue at the counter — the crib clerk
   * handing a tool over with `inventory:e` IS the approval in that case.
   * What it may not do is walk around a request that is still waiting: if
   * this technician has asked for this tool and nobody has decided yet,
   * the decision has to be recorded, or the queue is decoration. */
  let approved: ToolRequestRow | null = null
  if (body.requestId) {
    const found = await repo.findRequest(tx, body.requestId)
    if (!found) throw notFound('Tool request')
    if (found.toolId !== String(before.id)) {
      throw ruleViolated(`That request is for tool ${found.toolCode}, not this one.`, 'requestId')
    }
    if (found.status !== 'approved') {
      throw conflict(`That request is ${found.status}, so it cannot be fulfilled by a checkout.`)
    }
    assertTransition('toolRequest', found.status, 'fulfilled')
    if (found.technicianId !== tech.id) {
      throw ruleViolated(`That request was approved for ${found.technicianName}.`, 'technicianId')
    }
    approved = found
  } else {
    const pending = await repo.findPendingRequest(tx, String(before.id), tech.id)
    if (pending) {
      throw conflict('This technician has an undecided request for this tool; approve or reject it first.')
    }
  }

  /* The promise the loan carries: what the body says, else what the
   * approved request said. Null stays null — an open-ended loan. A date
   * that has already passed is refused: a loan becomes late by the passage
   * of time, and one that is born late is a typo. */
  const expectedReturnOn = body.expectedReturnOn ?? approved?.expectedReturnOn ?? null
  if (expectedReturnOn) {
    const { today } = await orgToday(tx, principal.orgId)
    if (expectedReturnOn < today) throw ruleViolated('The return date has already passed.', 'expectedReturnOn')
  }

  const after = await repo.updateToolInStatus(tx, String(before.id), 'available', {
    status: 'checked_out',
    holderTechnicianId: tech.id,
    holderTechnicianName: tech.name,
    expectedReturnOn,
    updatedBy: principal.userId,
  })
  /* A concurrent checkout moved it between the read and the write. */
  if (!after) throw conflict('This tool was checked out by someone else just now.')

  const checkoutId = ulid()
  await repo.insertCheckout(tx, {
    id: checkoutId,
    orgId: principal.orgId,
    branchId: (before.branchId as string | null) ?? null,
    toolId: String(before.id),
    toolCode: String(before.code),
    action: 'checkout',
    technicianId: tech.id,
    technicianName: tech.name,
    expectedReturnOn,
    requestId: approved?.id ?? null,
    note: body.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (approved) {
    /* The request and the log row point at each other, in the same
     * transaction that moved the tool. */
    await repo.markRequestFulfilled(tx, approved.id, checkoutId, principal.userId)
  }
  await writeAudit(tx, {
    actor: principal,
    /* A checkout assigns the tool to a technician. */
    action: 'assign',
    entity: 'workshop_tool',
    entityId: String(before.id),
    before,
    after,
    ...meta,
  })
  return after
}

export async function returnTool(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ToolReturnBody,
  meta: AuditMeta = {},
): Promise<repo.ToolRow> {
  const before = await findOne(tx, toolsDef(), id)
  if (before.status !== 'checked_out') throw conflict('This tool is not checked out.')
  assertTransition('workshopTool', String(before.status), 'available')

  const after = await repo.updateToolInStatus(tx, String(before.id), 'checked_out', {
    status: 'available',
    holderTechnicianId: null,
    holderTechnicianName: null,
    expectedReturnOn: null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This tool was returned by someone else just now.')

  await repo.insertCheckout(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: (before.branchId as string | null) ?? null,
    toolId: String(before.id),
    toolCode: String(before.code),
    action: 'return',
    technicianId: (before.holderTechnicianId as string | null) ?? null,
    technicianName: (before.holderTechnicianName as string | null) ?? null,
    /* The date that had been promised, copied onto the return row, so the
     * log says on its own whether this return was late. */
    expectedReturnOn: (before.expectedReturnOn as string | null) ?? null,
    note: body.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    /* A return releases it back to the crib. */
    action: 'release',
    entity: 'workshop_tool',
    entityId: String(before.id),
    before,
    after,
    ...meta,
  })
  return after
}

/* ───────────────────────────────────────────────────────────── requests */

/** File a technician's request for a tool. The tool comes from the path, so
 *  RLS resolves it and another tenant's id is a 404 from `findOne`. */
export async function createRequest(
  tx: Tx,
  principal: Principal,
  toolId: string,
  body: ToolRequestCreate,
  meta: AuditMeta = {},
): Promise<ToolRequestRow> {
  const tool = await findOne(tx, toolsDef(), toolId)
  if (tool.status === 'retired') throw conflict('This tool is retired and cannot be requested.')

  const tech = await repo.findTechnician(tx, body.technicianId)
  if (!tech) throw ruleViolated('That technician does not exist in this workshop.', 'technicianId')

  const { today } = await orgToday(tx, principal.orgId)
  if (body.expectedReturnOn < today) {
    throw ruleViolated('The return date has already passed.', 'expectedReturnOn')
  }

  /* One live ask per tool per technician — the partial unique index in
   * `drizzle/0105` is the real guarantee; this is the sentence for it. */
  const existing = await repo.findPendingRequest(tx, String(tool.id), tech.id)
  if (existing) throw conflict('This technician already has a request waiting for this tool.')

  const row = await repo.insertRequest(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: (tool.branchId as string | null) ?? null,
    toolId: String(tool.id),
    toolCode: String(tool.code),
    toolName: String(tool.name),
    technicianId: tech.id,
    technicianName: tech.name,
    neededFrom: body.neededFrom ?? null,
    expectedReturnOn: body.expectedReturnOn,
    reason: body.reason ?? null,
    status: 'pending',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw conflict('The request could not be recorded.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'workshop_tool_request',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/** Approve or refuse a pending request. */
export async function decideRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  outcome: 'approve' | 'reject',
  body: ToolRequestDecisionBody,
  meta: AuditMeta = {},
): Promise<ToolRequestRow> {
  const before = await findOne(tx, requestsDef(), id)
  if (before.status !== 'pending') {
    throw conflict(`This request is already ${String(before.status)}.`)
  }
  const decided = outcome === 'approve' ? 'approved' : 'rejected'
  assertTransition('toolRequest', String(before.status), decided)

  const after = await repo.updateRequestInStatus(tx, String(before.id), 'pending', {
    status: decided,
    decidedAt: new Date(),
    decidedBy: principal.userId,
    decisionNote: body.decisionNote ?? null,
    updatedBy: principal.userId,
  })
  /* Someone else decided it between the read and the write. */
  if (!after) throw conflict('This request was decided by someone else just now.')

  await writeAudit(tx, {
    actor: principal,
    action: outcome === 'approve' ? 'approve' : 'reject',
    entity: 'workshop_tool_request',
    entityId: String(before.id),
    before,
    after,
    ...meta,
  })
  return after
}

/** Withdraw a pending request. `authorize` runs on the request as read,
 *  before anything else is checked: the route uses it to demand the approve
 *  letter from anyone but the person who filed it. */
export async function cancelRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ToolRequestDecisionBody,
  authorize: (before: Record<string, unknown>) => void,
  meta: AuditMeta = {},
): Promise<ToolRequestRow> {
  const before = await findOne(tx, requestsDef(), id)
  authorize(before)
  if (before.status !== 'pending') throw conflict(`This request is already ${String(before.status)}.`)
  assertTransition('toolRequest', String(before.status), 'cancelled')

  const after = await repo.updateRequestInStatus(tx, String(before.id), 'pending', {
    status: 'cancelled',
    decidedAt: new Date(),
    decidedBy: principal.userId,
    decisionNote: body.decisionNote ?? null,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This request was decided by someone else just now.')

  await writeAudit(tx, {
    actor: principal,
    action: 'cancel',
    entity: 'workshop_tool_request',
    entityId: String(before.id),
    before,
    after,
    ...meta,
  })
  return after
}

/* ────────────────────────────────────────────────────────────── service */

/** Record that a tool was serviced: moves `lastServicedOn` and
 *  `maintenanceDue`, and the interval when one is given. `nextDueOn` wins
 *  over the interval; `calibrationDue` is left alone. */
export async function recordService(
  tx: Tx,
  principal: Principal,
  id: string,
  body: ToolServiceBody,
  meta: AuditMeta = {},
): Promise<repo.ToolRow> {
  const before = await findOne(tx, toolsDef(), id)
  const { today } = await orgToday(tx, principal.orgId)
  const servicedOn = body.servicedOn ?? today
  if (servicedOn > today) throw ruleViolated('A service cannot be recorded for a future date.', 'servicedOn')

  const intervalDays =
    body.maintenanceIntervalDays ?? ((before.maintenanceIntervalDays as number | null) ?? null)
  const nextDueOn = body.nextDueOn ?? toolMaintenanceDueOn(servicedOn, intervalDays)
  if (!nextDueOn) {
    throw ruleViolated(
      'Give this tool a service interval, or the date its next service is due, before recording a service.',
      'maintenanceIntervalDays',
    )
  }
  if (nextDueOn < servicedOn) {
    throw ruleViolated('The next service is due before the service being recorded.', 'nextDueOn')
  }

  const after = await repo.updateTool(tx, String(before.id), {
    lastServicedOn: servicedOn,
    maintenanceDue: nextDueOn,
    maintenanceIntervalDays: intervalDays,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This tool was changed by someone else just now.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'workshop_tool',
    entityId: String(before.id),
    before,
    after,
    ...meta,
  })
  return after
}
