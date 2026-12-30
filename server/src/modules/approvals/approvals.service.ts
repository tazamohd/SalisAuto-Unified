/** Approvals: the unified approval queue (F-029) — every pending decision the
 *  caller may see, from every source, in one `ApprovalItem` shape, with the
 *  caller's own approval standing on each row.
 *
 *  The design commitments (one row shape, a per-caller standing, each row
 *  naming its own action) are described on the route, `routes/approvals.ts`.
 *  Queries live in `approvals.repository.ts`. The gate on the queue itself
 *  (`approvals:v`) is checked by the route; the per-source view check that
 *  decides which sources fold in is made here, source by source, in the same
 *  transaction and order as before.
 */
import type { ModuleId } from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { dateUS, sarString } from '../../present'
import { liveRunsFor, stepStanding } from '../../workflow/runner'
import { INSURANCE_FILE_MODULE } from '../../security/insurance-file'
import { ceilingHalalas, hasPermission, mayApprove } from '../../security/permissions'
import { mayDecidePartRequest, partRequestApproverRoles } from '../part-requests/part-requests.service'
import * as repo from './approvals.repository'

/** The sources the queue carries. Each one has a real endpoint that decides it.
 *  The five money documents enforce a ceiling and segregation of duties; a
 *  part request is decided by the roles the organization lists under D-096,
 *  never by whoever raised it; a contract revision enforces segregation of duties; a leave request enforces
 *  the `hr:a` grant alone. Each row's standing says exactly what its own
 *  endpoint would. */
export type ApprovalKind =
  | 'estimate'
  | 'requisition'
  | 'purchase_order'
  | 'insurance_claim'
  | 'expense'
  | 'part_request'
  | 'leave_request'
  | 'contract_version'

/** One pending decision, whatever it is a decision about. */
export interface ApprovalItem {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  /** The source discriminator. */
  kind: ApprovalKind
  /** The RBAC module the decision is gated on — what the client's `canApprove`
   *  reads, so the gate on the row is the gate the server would enforce. */
  module: ModuleId
  /** The record's ULID, for the approve/reject action. */
  entityId: string
  /** The human code the queue shows (`EST-0230`, `PO-0041`, `CLM-2201`). */
  reference: string
  title: string
  /** Whoever the document is with: the customer on an estimate, the supplier on
   *  a purchase order, the requester on a requisition, the insurer's policy on a
   *  claim. */
  party: string
  /** What the document is about: the vehicle, the department, the claimed
   *  vehicle. Empty when the source has nothing to put here. */
  subject: string
  /** Null where the document carries no amount: a leave request, a part
   *  request (it holds no price), or a contract revision that names no value. */
  amountHalalas: number | null
  amount: string | null
  /** What the person who raised it wrote, word for word. Null when they wrote
   *  nothing. */
  note: string | null
  /** The facts of a leave request; null on every other kind. */
  leave: { type: string; days: number; startDate: string; endDate: string } | null
  /** What a contract revision would change; null on every other kind. */
  contract: {
    versionNo: number
    currentValueHalalas: number | null
    newValueHalalas: number | null
  } | null
  submittedBy: string | null
  status: string
  submittedAt: string
  /** The endpoint that approves this row, relative to the API root. */
  approvePath: string
  /** The endpoint that rejects it, or null where the source has none — a
   *  purchase order is edited or left unapproved, and an expense has no reject
   *  route. */
  rejectPath: string | null
  /** What the deciding endpoint needs in the body, where one endpoint takes
   *  both decisions. Null where the path alone says it. A rejection's reason
   *  is added by the client either way. */
  approveBody: { decision: 'approved' } | null
  rejectBody: { decision: 'rejected' } | null
  /** The body field the reject endpoint reads the reason from: `note` on a
   *  part request, `reason` everywhere else. */
  rejectReasonField: 'reason' | 'note'
  /** The caller's standing on this row. `canApprove` already folds in the
   *  ceiling and the submitter-may-not-approve rule, so a screen can enable the
   *  button from one boolean while still holding `amountHalalas`/`module` to
   *  explain a refusal. */
  approval: {
    canApprove: boolean
    ceilingHalalas: number | null
    withinCeiling: boolean
    isSubmitter: boolean
  }
  /** The approval chain deciding this row, when one is (V5-09). Null for every
   *  source that has no runner behind it and for a subject whose organization
   *  has drawn no chain — which is the unchanged single-step case.
   *
   *  When it is present, `approval.canApprove` already folds in
   *  `isCurrentApprover`: a chain's second step must not offer its button to
   *  the first step's approver, because `approveStep` would refuse it. The
   *  block is here so a screen can explain the refusal ("waiting on the
   *  accountant") rather than only disabling a control. */
  workflow: {
    runId: string
    stepNumber: number
    stepCount: number
    stepTitle: string
    approverRole: string
    isCurrentApprover: boolean
  } | null
}

/** The caller's standing on one amount in one module — the same three questions
 *  for every source, asked in one place so no source can answer them its own
 *  way. */
function standing(
  principal: Principal,
  amountHalalas: number,
  module: ModuleId,
  submittedBy: string | null,
): ApprovalItem['approval'] {
  const ceiling = ceilingHalalas(principal.role)
  const isSubmitter = submittedBy != null && submittedBy === principal.userId
  const withinCeiling = ceiling === null || ceiling >= amountHalalas
  /* `mayApprove` is the F-002-corrected canApprove: authority AND ceiling. The
   * submitter check is the F-004 submitter half — a raiser never approves. */
  const canApprove = !isSubmitter && mayApprove(principal, amountHalalas, module)
  return { canApprove, ceilingHalalas: ceiling, withinCeiling, isSubmitter }
}

/** The fields only one kind fills in, empty for the rest. */
const PLAIN = {
  leave: null,
  contract: null,
  approveBody: null,
  rejectBody: null,
  rejectReasonField: 'reason',
} as const

/** A note as written, or null when there is nothing in it. */
function noteOf(text: string | null | undefined): string | null {
  return text?.trim() || null
}

/** Pending estimates for the caller's org, newest first. "Pending approval" is
 *  the `sent` state — raised and awaiting a decision; `draft` has not been put
 *  forward and `approved`/`rejected`/`expired` are settled. */
async function estimateItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingEstimates(tx)

  const module: ModuleId = 'estimates'
  return rows.map((row) => ({
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    kind: 'estimate' as const,
    module,
    entityId: row.id,
    reference: row.code,
    title: `${row.customerName} — ${row.vehicleLabel}`,
    party: row.customerName,
    subject: row.vehicleLabel,
    amountHalalas: row.totalHalalas,
    amount: sarString(row.totalHalalas),
    note: noteOf(row.notes),
    ...PLAIN,
    submittedBy: row.submittedBy ?? null,
    status: row.status,
    submittedAt: new Date(row.createdAt).toISOString(),
    approvePath: `estimates/${row.id}/approve`,
    rejectPath: `estimates/${row.id}/reject`,
    approval: standing(principal, row.totalHalalas, module, row.submittedBy ?? null),
    /* No runner behind estimates: approval here is the single-step path. */
    workflow: null,
  }))
}

/** Pending requisitions. `submitted` is the pending state — the approve route
 *  refuses anything else ("A requisition must be submitted before it can be
 *  approved"), and the ceiling it enforces is against `estimatedTotalHalalas`,
 *  so that is the amount this row reports.
 *
 *  Requisitions are the one source with a runner behind them (V5-09). A
 *  submitted requisition stays submitted — and so stays in this queue —
 *  until its chain completes, which is what makes a multi-step approval
 *  visible here without a second endpoint. Where a chain is deciding the row,
 *  `canApprove` also requires the caller to hold the *current* step's role,
 *  because `approveStep` would refuse anyone else: the queue must not offer a
 *  button the server will reject (F-002). */
async function requisitionItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingRequisitions(tx)

  const module: ModuleId = 'procurement'
  /* One lookup for the whole page, not one per row: a queue of fifty pending
   * requisitions used to cost a hundred queries to answer one request. */
  /* Keyed by the requisition's own organization — which is the caller's for
   * every non-platform scope, and under RLS the queue only ever lists rows
   * from one organization at a time. Passing it puts `org_id` back at the
   * front of `workflow_runs`' index, which is where the queue's cost was:
   * measured on 50k runs, 3,303 buffers and 8.87 ms without it, 83 buffers
   * and 0.288 ms with. This helper exists to replace an N+1, so it was the
   * last query that should have been paying for a skipped leading column. */
  const live = rows.length
    ? await liveRunsFor(
        tx,
        'requisition',
        rows.map((r) => r.id),
        rows[0]!.orgId,
      )
    : new Map()
  const items: ApprovalItem[] = []
  for (const row of rows) {
    const run = live.get(row.id) ?? null
    const base = standing(principal, row.estimatedTotalHalalas, module, row.submittedBy ?? null)
    const step = run ? stepStanding(principal, run) : null
    items.push({
      _id: row.id,
      _version: row.version,
      _createdAt: new Date(row.createdAt).toISOString(),
      _updatedAt: new Date(row.updatedAt).toISOString(),
      kind: 'requisition' as const,
      module,
      entityId: row.id,
      reference: row.code,
      title: row.department ? `${row.requesterName} — ${row.department}` : row.requesterName,
      party: row.requesterName,
      subject: row.department ?? '',
      amountHalalas: row.estimatedTotalHalalas,
      amount: sarString(row.estimatedTotalHalalas),
      note: noteOf(row.notes),
      ...PLAIN,
      submittedBy: row.submittedBy ?? null,
      status: row.status,
      submittedAt: new Date(row.createdAt).toISOString(),
      approvePath: `procurement/requisitions/${row.id}/approve`,
      rejectPath: `procurement/requisitions/${row.id}/reject`,
      approval: step ? { ...base, canApprove: base.canApprove && step.isCurrentApprover } : base,
      workflow:
        run && step
          ? {
              runId: run.run.id,
              stepNumber: step.stepNumber,
              stepCount: run.run.stepCount,
              stepTitle: step.stepTitle,
              approverRole: step.approverRole,
              isCurrentApprover: step.isCurrentApprover,
            }
          : null,
    })
  }
  return items
}

/** Pending purchase orders. `draft` is the pending state and the only one
 *  `checkPurchaseOrderApprovable` lets through; there is no separate submit, so
 *  an order is awaiting a decision from the moment it is raised. The ceiling is
 *  enforced against the server-computed `totalHalalas`. */
async function purchaseOrderItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingPurchaseOrders(tx)

  const module: ModuleId = 'procurement'
  return rows.map((row) => ({
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    kind: 'purchase_order' as const,
    module,
    entityId: row.id,
    reference: row.code,
    title: row.supplierName,
    party: row.supplierName,
    subject: '',
    amountHalalas: row.totalHalalas,
    amount: sarString(row.totalHalalas),
    note: noteOf(row.notes),
    ...PLAIN,
    submittedBy: row.submittedBy ?? null,
    status: row.status,
    submittedAt: new Date(row.createdAt).toISOString(),
    approvePath: `procurement/purchase-orders/${row.id}/approve`,
    /* No reject endpoint exists for a purchase order — it is edited or left
     * unapproved. Reporting null is the honest answer; inventing a path would
     * give the inbox a button that 404s. */
    rejectPath: null,
    approval: standing(principal, row.totalHalalas, module, row.submittedBy ?? null),
    /* No runner behind purchase orders. */
    workflow: null,
  }))
}

/** Pending insurance claims. The approve route refuses `approved`, `paid` and
 *  `rejected`, which leaves `submitted` and `under_review` as the states
 *  awaiting a decision. The ceiling is enforced against the amount being
 *  approved, which defaults to the amount claimed — so that is what this row
 *  reports, and an adjuster approving less is then further within it. */
async function insuranceClaimItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingInsuranceClaims(tx)

  const module: ModuleId = 'insurance'
  return rows.map((row) => ({
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    kind: 'insurance_claim' as const,
    module,
    entityId: row.id,
    reference: row.claimNumber,
    title: `${row.policyNumber} — ${row.vehicleLabel}`,
    party: row.policyNumber,
    subject: row.vehicleLabel,
    amountHalalas: row.amountClaimedHalalas,
    amount: sarString(row.amountClaimedHalalas),
    note: noteOf(row.description),
    ...PLAIN,
    submittedBy: row.submittedBy ?? null,
    status: row.status,
    submittedAt: new Date(row.createdAt).toISOString(),
    approvePath: `insurance-claims/${row.id}/approve`,
    rejectPath: `insurance-claims/${row.id}/reject`,
    approval: standing(principal, row.amountClaimedHalalas, module, row.submittedBy ?? null),
    /* No runner behind insurance claims. */
    workflow: null,
  }))
}

/** Pending expenses. `POST /accounting/expenses/:id/approve` asks for
 *  `expenses:a`, the ceiling against the expense's amount, and an approver who
 *  did not record it — the same three questions `standing` answers. A caller
 *  with `expenses:v` alone (a manager) sees the row and that it waits for
 *  another approver. */
async function expenseItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingExpenses(tx)

  const module: ModuleId = 'expenses'
  return rows.map((row) => {
    const party = row.vendor || row.category || row.code
    return {
      _id: row.id,
      _version: row.version,
      _createdAt: new Date(row.createdAt).toISOString(),
      _updatedAt: new Date(row.updatedAt).toISOString(),
      kind: 'expense' as const,
      module,
      entityId: row.id,
      reference: row.code,
      title: party,
      party,
      /* Without a vendor the category is already the name of the row. */
      subject: row.vendor ? (row.category ?? '') : '',
      amountHalalas: row.amountHalalas,
      amount: sarString(row.amountHalalas),
      /* An expense records no note. */
      note: null,
      ...PLAIN,
      submittedBy: row.createdBy ?? null,
      status: row.status,
      submittedAt: new Date(row.createdAt).toISOString(),
      approvePath: `accounting/expenses/${row.id}/approve`,
      /* Rejecting an expense is not built (`routes/expenses.ts`). */
      rejectPath: null,
      approval: standing(principal, row.amountHalalas, module, row.createdBy ?? null),
      workflow: null,
    }
  })
}

/** Undecided part requests. Who decides is the organization's D-096 list, not a
 *  grant letter, and never the requester; the rule is the one the approve and
 *  decline routes apply (`mayDecidePartRequest`). A part request holds no
 *  price, so no amount and no ceiling. Anyone who may read the job sees it
 *  waiting, as they do on `GET /part-requests`. */
async function partRequestItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingPartRequests(tx)
  if (rows.length === 0) return []
  const roles = await partRequestApproverRoles(tx, principal)

  const module: ModuleId = 'jobcards'
  return rows.map((row) => ({
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    kind: 'part_request' as const,
    module,
    entityId: row.id,
    reference: row.code,
    title: `${row.description} × ${row.qty}`,
    party: row.technicianName,
    subject: `${row.description} × ${row.qty} · ${row.jobCode}`,
    amountHalalas: null,
    amount: null,
    note: noteOf(row.reason),
    ...PLAIN,
    rejectReasonField: 'note' as const,
    submittedBy: row.requestedBy,
    status: row.status,
    submittedAt: new Date(row.createdAt).toISOString(),
    approvePath: `part-requests/${row.id}/approve`,
    rejectPath: `part-requests/${row.id}/decline`,
    approval: {
      canApprove: mayDecidePartRequest(principal, roles, row),
      ceilingHalalas: ceilingHalalas(principal.role),
      withinCeiling: true,
      isSubmitter: row.requestedBy === principal.userId,
    },
    workflow: null,
  }))
}

/** Pending leave requests. `POST /leave-requests/:id/approve` asks for `hr:a`
 *  and nothing else: no amount, so no ceiling, and no submitter check. The
 *  standing reports that rather than a rule the endpoint does not apply. */
async function leaveItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingLeaveRequests(tx)

  const module: ModuleId = 'hr'
  /* The decision refuses the employee whose leave it is, whoever filed it. */
  const isOwn = (employeeUserId: string | null) => employeeUserId !== null && employeeUserId === principal.userId
  return rows.map(({ leave: row, employeeUserId }) => ({
    _id: row.id,
    _version: row.version,
    _createdAt: new Date(row.createdAt).toISOString(),
    _updatedAt: new Date(row.updatedAt).toISOString(),
    kind: 'leave_request' as const,
    module,
    entityId: row.id,
    /* A leave request has no code of its own. */
    reference: '',
    title: row.employeeName,
    party: row.employeeName,
    subject: '',
    amountHalalas: null,
    amount: null,
    note: noteOf(row.reason),
    ...PLAIN,
    leave: { type: row.type, days: row.days, startDate: dateUS(row.startDate), endDate: dateUS(row.endDate) },
    submittedBy: row.createdBy ?? null,
    status: row.status,
    submittedAt: new Date(row.createdAt).toISOString(),
    approvePath: `leave-requests/${row.id}/approve`,
    rejectPath: `leave-requests/${row.id}/reject`,
    approval: {
      canApprove: !isOwn(employeeUserId) && hasPermission(principal, module, 'a'),
      ceilingHalalas: ceilingHalalas(principal.role),
      withinCeiling: true,
      isSubmitter: isOwn(employeeUserId),
    },
    workflow: null,
  }))
}

/** Pending fleet contract revisions. One endpoint takes both decisions, so the
 *  row carries the body that tells them apart. It asks for `customers:e` and
 *  refuses the person who proposed the revision; it applies no ceiling, so
 *  none is reported as blocking. The amount is the contract value the revision
 *  proposes. */
async function contractItems(tx: Tx, principal: Principal): Promise<ApprovalItem[]> {
  const rows = await repo.pendingContractVersions(tx)

  const module: ModuleId = 'customers'
  return rows.map(({ version, fleetName, currentValueHalalas }) => {
    const path = `fleets/${version.fleetId}/versions/${version.id}/decide`
    const isSubmitter = version.proposedBy != null && version.proposedBy === principal.userId
    const value = version.contractValueHalalas
    return {
      _id: version.id,
      _version: version.version,
      _createdAt: new Date(version.createdAt).toISOString(),
      _updatedAt: new Date(version.updatedAt).toISOString(),
      kind: 'contract_version' as const,
      module,
      entityId: version.id,
      reference: '',
      title: fleetName,
      party: fleetName,
      subject: '',
      amountHalalas: value,
      amount: value === null ? null : sarString(value),
      note: noteOf(version.summary),
      ...PLAIN,
      contract: { versionNo: version.versionNo, currentValueHalalas, newValueHalalas: value },
      submittedBy: version.proposedBy ?? null,
      status: 'draft',
      submittedAt: new Date(version.createdAt).toISOString(),
      approvePath: path,
      rejectPath: path,
      approveBody: { decision: 'approved' as const },
      rejectBody: { decision: 'rejected' as const },
      approval: {
        canApprove: !isSubmitter && hasPermission(principal, module, 'e'),
        ceilingHalalas: ceilingHalalas(principal.role),
        withinCeiling: true,
        isSubmitter,
      },
      workflow: null,
    }
  })
}

/** The sources, each with the grant the caller must hold before its rows are
 *  folded in. Adding a source is adding a line here.
 *
 *  The money documents and part requests fold in on view. Leave requests and contract revisions
 *  fold in only for someone who may decide them: a leave reason is personal,
 *  and nobody who cannot answer it needs it in their queue. */
const SOURCES: { module: ModuleId; alsoRequires?: ModuleId; action: 'v' | 'e' | 'a'; items: typeof estimateItems }[] = [
  { module: 'estimates', action: 'v', items: estimateItems },
  { module: 'procurement', action: 'v', items: requisitionItems },
  { module: 'procurement', action: 'v', items: purchaseOrderItems },
  { module: 'insurance', alsoRequires: INSURANCE_FILE_MODULE, action: 'v', items: insuranceClaimItems },
  { module: 'expenses', action: 'v', items: expenseItems },
  { module: 'jobcards', action: 'v', items: partRequestItems },
  { module: 'hr', action: 'a', items: leaveItems },
  { module: 'customers', action: 'e', items: contractItems },
]

/** The queue as the ApprovalInbox reads it: the rows of every source the caller
 *  may view, newest first, and the roll-ups beside them. */
export async function queue(tx: Tx, principal: Principal) {
  const rows: ApprovalItem[] = []
  /* A source folds in only when the caller holds its own module's grant — an
   * approver without estimate view sees the queue, but no estimate rows. */
  for (const source of SOURCES) {
    if (!hasPermission(principal, source.module, source.action)) continue
    if (source.alsoRequires && !hasPermission(principal, source.alsoRequires, source.action)) continue
    rows.push(...(await source.items(tx, principal)))
  }
  /* Newest first across sources, so the mixed queue reads as one list rather
   * than as four concatenated ones. */
  rows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))

  /* A per-module roll-up so the inbox can show badge counts and the pending
   * total without re-summing rows it may only hold a page of. Computed here
   * over the same scope the rows came from. */
  const byModule = rows.reduce<Record<string, { count: number; totalHalalas: number }>>(
    (acc, row) => {
      const bucket = (acc[row.module] ??= { count: 0, totalHalalas: 0 })
      bucket.count += 1
      bucket.totalHalalas += row.amountHalalas ?? 0
      return acc
    },
    {},
  )

  /* A per-kind roll-up beside it: `byModule` cannot separate requisitions
   * from purchase orders, because both are gated on `procurement`. */
  const byKind = rows.reduce<Record<string, { count: number; totalHalalas: number }>>(
    (acc, row) => {
      const bucket = (acc[row.kind] ??= { count: 0, totalHalalas: 0 })
      bucket.count += 1
      bucket.totalHalalas += row.amountHalalas ?? 0
      return acc
    },
    {},
  )

  return {
    rows,
    summary: {
      count: rows.length,
      pendingHalalas: rows.reduce((sum, row) => sum + (row.amountHalalas ?? 0), 0),
      byModule,
      byKind,
    },
  }
}
