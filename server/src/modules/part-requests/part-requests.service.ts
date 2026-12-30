/** Part requests (GL-05): a technician raising one on an assigned job, the
 *  approval queue, approving or declining under the organization's D-096
 *  decision, and issuing an approved request through the inventory ledger.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records. Queries live in `part-requests.repository.ts`.
 *  The grants (`jobcards:e`/`v`, `inventory:e`, the technician persona) are
 *  checked by the route; the "why" of the approver rule and of issuing is
 *  written at the top of `routes/part-requests.ts`.
 *
 *  `listOwnPartRequests` is also read by the technician portal
 *  (`GET /portal/technician/parts`).
 */
import { ulid } from 'ulid'
import {
  PART_REQUEST_APPROVER_ROLES_KEY,
  type IssuedPartRow,
  type JobPartRequestCreate,
  type JobPartRequestRow,
  type JobPartRequestStatus,
  type JobPartRequestWarnings,
} from '@salis/contract'
import { partRequestDescriptionMatches, uncoveredIssuedQty } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { randomCode } from '../../writers/compliance-writers'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { NOT_LINKED_TO_TECHNICIAN } from '../../http/refusals'
import { requireDifferentApprover } from '../../security/permissions'
import { readOrgDecision } from '../../services/org-decisions'
import { assertTransition } from '../../writers/writers'
import { bookMovement } from '../inventory/inventory.service'
import { findPart } from '../inventory/inventory.repository'
import { iso } from '../portal/portal.service'
import { assertCardNotCancelled } from '../workshop/job-cancel.service'
import { loadJob } from '../workshop/workshop.service'
import * as repo from './part-requests.repository'
import type { RequestRow } from './part-requests.repository'

export type { RequestRow } from './part-requests.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const ENTITY = 'job_part_request'

/** The audit verb each decided state is reached by. */
const AUDIT_ACTION = { approved: 'approve', declined: 'decline', issued: 'issue' } as const
export const DECISION_ID = 'D-096'

/** A job still being worked on. A delivered or cancelled job needs no more
 *  parts, and a completed one is waiting for QC or the customer, not a fitter. */
const REQUESTABLE_JOB_STATUSES = new Set(['pending', 'in_progress'])

export function presentPartRequest(row: RequestRow): JobPartRequestRow {
  return {
    id: row.id,
    code: row.code,
    status: row.status as JobPartRequestStatus,
    jobCardId: row.jobCardId,
    jobCode: row.jobCode,
    vehicle: row.vehicleLabel,
    technicianName: row.technicianName,
    requestedBy: row.requestedBy,
    description: row.description,
    partSku: row.partSku,
    partId: row.partId,
    qty: row.qty,
    reason: row.reason,
    decidedBy: row.decidedBy,
    decidedAt: iso(row.decidedAt),
    decisionNote: row.decisionNote,
    issuedBy: row.issuedBy,
    issuedAt: iso(row.issuedAt),
    issuedPartSku: row.issuedPartSku,
    createdAt: iso(row.createdAt),
  }
}

/** The caller's own requests, newest first. */
export async function listOwnPartRequests(tx: Tx, principal: Principal): Promise<JobPartRequestRow[]> {
  const rows = await repo.listOwnRequests(tx, principal.userId)
  return rows.map(presentPartRequest)
}

async function lockRequest(tx: Tx, id: string): Promise<RequestRow> {
  const row = await repo.findRequestForUpdate(tx, id)
  /* RLS decides visibility: another tenant's or another branch's request is
   * the same 404 as one that does not exist. */
  if (!row) throw notFound('Part request')
  return row
}

/** The approver roles the organization configured, or null when D-096 is open. */
export async function partRequestApproverRoles(tx: Tx, principal: Principal): Promise<readonly string[] | null> {
  return readOrgDecision(tx, principal.orgId, PART_REQUEST_APPROVER_ROLES_KEY)
}

/** Whether `principal` may decide `row`: the same three conditions
 *  `requireApprover` refuses on, as an answer rather than an error, for the
 *  approval queue. */
export function mayDecidePartRequest(
  principal: Principal,
  roles: readonly string[] | null,
  row: Pick<RequestRow, 'requestedBy'>,
): boolean {
  return roles !== null && roles.includes(principal.role) && row.requestedBy !== principal.userId
}

/** Throws unless `principal` may decide `row`: D-096 configured, the
 *  principal's role listed in it, and the principal not the requester. */
function requireApprover(principal: Principal, roles: readonly string[] | null, row: RequestRow): void {
  if (roles === null) {
    throw ruleViolated(
      `No role may approve part requests yet: the organization has not decided who approves them (${DECISION_ID}, ${PART_REQUEST_APPROVER_ROLES_KEY}).`,
      'status',
    )
  }
  if (!roles.includes(principal.role)) {
    throw forbidden(
      {
        en: 'Your role is not one this organization lets approve part requests.',
        ar: 'دورك ليس من الأدوار التي تسمح لها هذه المنشأة باعتماد طلبات القطع.',
      },
      `The ${principal.role} role is not one this organization lets approve part requests.`,
    )
  }
  requireDifferentApprover(principal, row.requestedBy)
}

/** Same-state repeat → 409 (reload); a move the lifecycle forbids → 422. */
function requireMove(row: RequestRow, to: JobPartRequestStatus): void {
  /* A line of a spare-parts request is decided by the customer and issued
   * through `/parts/*`, never here. */
  if (row.partsRequestId) {
    throw ruleViolated(
      'This line belongs to a parts request; the customer decides it and the parts desk issues it there.',
      'id',
      {
        en: 'This line belongs to a parts request; the customer decides it and the parts desk issues it there.',
        ar: 'هذا البند ضمن طلب قطع غيار؛ يقرره العميل ويصرفه مكتب القطع من هناك.',
      },
    )
  }
  if (row.status === to) throw conflict(`This part request is already ${to}.`)
  assertTransition('jobPartRequest', row.status, to)
}

async function transitionAudit(
  tx: Tx,
  principal: Principal,
  meta: AuditMeta,
  before: RequestRow,
  after: RequestRow,
  reason?: string | null,
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: AUDIT_ACTION[after.status as Exclude<JobPartRequestStatus, 'requested'>],
    entity: ENTITY,
    entityId: after.id,
    before: { status: before.status },
    after: {
      status: after.status,
      qty: after.qty,
      ...(after.movementId ? { movementId: after.movementId, partId: after.issuedPartId } : {}),
    },
    reason: reason ?? null,
    ...meta,
  })
}

/* ────────────────────────────────────────────────────────── technician */

export async function createRequest(
  tx: Tx,
  principal: Principal,
  body: JobPartRequestCreate,
  meta: AuditMeta = {},
): Promise<RequestRow> {
  /* Under `own`, `job_cards.r_own` leaves only the jobs assigned to the
   * caller, so another technician's job is a 404 like a missing one. */
  const job = await repo.findJob(tx, body.jobCardId)
  if (!job) throw notFound('Job card')
  if (!REQUESTABLE_JOB_STATUSES.has(job.status)) {
    throw ruleViolated(`Parts can be requested only while a job is pending or in progress; this job is ${job.status}.`, 'jobCardId')
  }

  const tech = await repo.findTechnicianByUser(tx, principal.userId)
  if (!tech) throw forbidden(NOT_LINKED_TO_TECHNICIAN)

  /* The SKU names a part in this organization's own catalogue, and the server
   * resolves it rather than taking the technician's word for it: a request
   * for a part nobody stocks would sit in the approver's queue as a name
   * nobody can act on. The part is read under the caller's row-level
   * security, so a SKU from another organization is not found here either. */
  let partSku: string | null = null
  let partId: string | null = null
  /* When the technician binds the request to a catalogue part, the request's
   * description becomes that part's own name — the catalogue's spelling of
   * the SKU and the catalogue's words for it travel together. Typing "Air
   * filter" and picking a brake-pad SKU then cannot produce a row that says
   * one thing in words and another in its SKU (RP10): the row names the
   * brake pads, and the technician's own wording stays on the reason. */
  let description = body.description
  if (body.partSku) {
    const part = await findPart(tx, body.partSku)
    if (!part) {
      throw badRequest('That SKU is not a part this organization carries.', 'partSku')
    }
    partSku = part.sku
    partId = part.id
    description = part.name
  }

  const row = await repo.insertRequest(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: job.branchId,
    code: randomCode('JPR'),
    jobCardId: job.id,
    jobCode: job.code,
    vehicleLabel: job.vehicleLabel,
    technicianName: tech.name,
    requestedBy: principal.userId,
    description,
    partSku,
    partId,
    qty: body.qty,
    reason: body.reason,
    status: 'requested',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw conflict('The part request could not be recorded.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: ENTITY,
    entityId: row.id,
    after: { status: row.status, jobCardId: row.jobCardId, description: row.description, qty: row.qty },
    reason: row.reason,
    ...meta,
  })
  return row
}

/* ────────────────────────────────────────────────────── issued parts */

/** The parts the workshop was actually given for one job card.
 *
 *  **The parts a job consumed are the issued requests for that card** — not
 *  the lines of its invoice. An invoice line is what was *billed*: it may
 *  carry a markup, and it may belong to a different job entirely. A part
 *  request that reached `issued` is what the storekeeper handed over for
 *  this card, and that is what the card shows.
 *
 *  The card is resolved through `loadJob`, so a card the caller cannot see
 *  (another technician's, another branch's, another tenant's) is the same
 *  404 a missing card is. No price is returned: a part request carries none,
 *  and what a part cost is not the technician's business.
 *
 *  Each row says how many of its units no approved estimate line on the card
 *  covers, by SKU and quantity: those can leave the workshop unbilled. */
export async function issuedPartsOnJob(
  tx: Tx,
  ref: string,
): Promise<{ jobCardId: string; jobCode: string; rows: IssuedPartRow[] }> {
  const job = await loadJob(tx, ref)
  const rows = await repo.listIssuedRequestsOnJob(tx, job.id)
  const quoted = await repo.listApprovedPartLines(tx, job.id)
  const uncovered = uncoveredIssuedQty(
    quoted.map((line) => ({ partSku: line.partSku, qty: Number(line.qty) })),
    rows.map((row) => ({ sku: row.issuedPartSku ?? row.partSku, qty: row.qty })),
  )
  return {
    jobCardId: job.id,
    jobCode: job.code,
    rows: rows.map((row, index) => ({ ...presentPartRequest(row), notOnEstimateQty: uncovered[index] ?? 0 })),
  }
}

/* ─────────────────────────────────────────────────────────────── queue */

const liveSku = (row: RequestRow): string => (row.issuedPartSku ?? row.partSku ?? '').trim().toUpperCase()

/** What to know before approving or issuing each open request: its job has no
 *  approved estimate, or the job already has another open or issued request
 *  for the same SKU. Warnings only — whether either should stop the request is
 *  the organization's decision, so nothing here refuses. */
async function queueWarnings(tx: Tx, rows: readonly RequestRow[]): Promise<Record<string, JobPartRequestWarnings>> {
  const open = rows.filter((row) => row.status === 'requested' || row.status === 'approved')
  const jobIds = [...new Set(open.map((row) => row.jobCardId))]
  const estimated = await repo.jobsWithApprovedEstimate(tx, jobIds)
  const live = await repo.listLiveRequestsOnJobs(tx, jobIds)
  return Object.fromEntries(
    open.map((row) => {
      const sku = liveSku(row)
      const duplicateCodes = sku
        ? live
            .filter((other) => other.id !== row.id && other.jobCardId === row.jobCardId && liveSku(other) === sku)
            .map((other) => other.code)
        : []
      return [row.id, { noApprovedEstimate: !estimated.has(row.jobCardId), duplicateCodes }]
    }),
  )
}

/** The queue, its warnings, and the D-096 approver roles (null while the
 *  decision is open). */
export async function queue(
  tx: Tx,
  principal: Principal,
  status: string | undefined,
): Promise<{
  rows: RequestRow[]
  roles: readonly string[] | null
  warnings: Record<string, JobPartRequestWarnings>
}> {
  const rows = await repo.listRequests(tx, status)
  const roles = await partRequestApproverRoles(tx, principal)
  const warnings = await queueWarnings(tx, rows)
  return { rows, roles, warnings }
}

/* ──────────────────────────────────────────────────── approve, decline */

async function decide(
  tx: Tx,
  principal: Principal,
  id: string,
  to: 'approved' | 'declined',
  decisionNote: string | null,
  reason: string | undefined,
  meta: AuditMeta,
): Promise<RequestRow> {
  const row = await lockRequest(tx, id)
  requireApprover(principal, await partRequestApproverRoles(tx, principal), row)
  requireMove(row, to)
  if (to === 'approved') await assertCardNotCancelled(tx, row.jobCardId)

  const after = await repo.markDecided(tx, row, {
    status: to,
    decidedBy: principal.userId,
    decisionNote,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This part request changed since it was loaded.')
  await transitionAudit(tx, principal, meta, row, after, reason)
  return after
}

export function approveRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  body: { note?: string },
  meta: AuditMeta = {},
): Promise<RequestRow> {
  return decide(tx, principal, id, 'approved', body.note || null, body.note, meta)
}

export function declineRequest(
  tx: Tx,
  principal: Principal,
  id: string,
  body: { note: string },
  meta: AuditMeta = {},
): Promise<RequestRow> {
  return decide(tx, principal, id, 'declined', body.note, body.note, meta)
}

/* ─────────────────────────────────────────────────────────────── issue */

export interface IssueResult {
  row: RequestRow
  part: { id: string; sku: string; onHand: number }
  /** Set when the movement took the part to or below its reorder point; the
   *  route notifies after the transaction commits. */
  lowStock: { sku: string; branchId: string | null } | null
}

export async function issueRequest(
  db: Database,
  tx: Tx,
  principal: Principal,
  id: string,
  body: { partId?: string },
  meta: AuditMeta = {},
): Promise<IssueResult> {
  const row = await lockRequest(tx, id)
  /* Only an approved request moves to issued: a `requested` one is refused
   * by the lifecycle (422), an `issued` one is a 409 and books nothing. */
  requireMove(row, 'issued')
  await assertCardNotCancelled(tx, row.jobCardId)

  /* The part issued must be the part the request names — the same row of the
   * catalogue, not merely a SKU that looks like it. A storekeeper who issues
   * a different part from the one the technician asked for — the wrong
   * shelf, a near-identical line, or the other half of a duplicate SKU pair
   * — books stock the job never asked for, and the request row then says the
   * technician asked for it.
   *
   *  A request that names no part (the technician did not know the SKU) has
   *  nothing to match against: the storekeeper's choice is the point of it,
   *  and it must be named explicitly.
   *
   *  A request whose named part is no longer in the catalogue (removed since
   *  the technician asked) is refused rather than matched against nothing:
   *  skipping the check would let any part be booked against it.
   *
   *  A request that recorded its part (`part_id`, 0218) is matched by that id
   *  alone, so renaming the part or its SKU afterwards changes nothing.
   *
   *  An older request has only words and a SKU. One whose description does not name the part its SKU carries
   *  ("Air filter" carrying the brake-pad SKU, RP10) is refused as well: the
   *  row says two different things about what the job needs, and issuing
   *  either one would guess which half the technician meant. It is declined
   *  and raised again rather than issued. */
  let partRef: string
  const named = row.partId ?? row.partSku
  if (named) {
    const requested = await findPart(tx, named)
    if (!requested) {
      throw ruleViolated("The part this request names is no longer in this organization's catalogue.", 'partId')
    }
    if (!row.partId && !partRequestDescriptionMatches(row.description, requested.name)) {
      throw ruleViolated(
        'This request describes a different part from the SKU it carries, so it cannot be issued. Decline it and raise it again for the right part.',
        'partId',
      )
    }
    if (body.partId) {
      const chosen = await findPart(tx, body.partId)
      if (!chosen) throw notFound('Part')
      if (chosen.id !== requested.id) {
        throw ruleViolated('That part is not the one this request names.', 'partId')
      }
    }
    partRef = requested.id
  } else {
    if (!body.partId) {
      throw badRequest('This request names no SKU; choose the part to issue.', 'partId')
    }
    partRef = body.partId
  }
  const booked = await bookMovement(db, tx, principal, meta, partRef, {
    type: 'out',
    qty: row.qty,
    ref: row.code,
    reason: `Part request ${row.code} for job ${row.jobCode}`,
  })

  const after = await repo.markIssued(tx, row, {
    issuedBy: principal.userId,
    issuedPartId: booked.updated.id,
    issuedPartSku: booked.updated.sku,
    movementId: booked.movementId,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This part request changed since it was loaded.')
  await transitionAudit(tx, principal, meta, row, after)
  return {
    row: after,
    part: { id: booked.updated.id, sku: booked.updated.sku, onHand: booked.updated.onHand },
    lowStock: booked.lowStock,
  }
}
