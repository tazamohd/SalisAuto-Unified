/** A technician's request for more parts on a job, and the two people who act
 *  on it (GL-05, `drizzle/0104_job_part_requests.sql`).
 *
 *    POST /portal/technician/part-requests   technician  raise a request on an assigned job
 *    GET  /part-requests                     jobcards:v  the approval and issue queue
 *    POST /part-requests/:id/approve         D-094 role  approve
 *    POST /part-requests/:id/decline         D-094 role  decline, with a note
 *    POST /part-requests/:id/issue           inventory:e issue an approved request from stock
 *
 *  The technician reads their own requests on `GET /portal/technician/parts`
 *  (`listOwnPartRequests`, below), next to the parts already quoted and billed
 *  on their jobs.
 *
 *  **Who approves is the organization's decision.** The approver must hold a
 *  role listed under `inventory.partRequestApproverRoles` (D-094). The catalog
 *  carries no default, so until the organization names one, no request can be
 *  decided and the refusal names the open decision — picking "the manager" on
 *  the organization's behalf would be the fabricated default the catalog
 *  exists to stop. Whoever raised a request never decides it, whatever role
 *  they hold; `job_part_requests_independent_chk` refuses it again at the row.
 *
 *  **Issuing goes through the inventory ledger.** `bookMovement` is the same
 *  function `POST /inventory/:id/movement` runs: part row lock, stock rule,
 *  "Issue stock" SOD evidence, ledger row, audit entry. The request row is
 *  locked first, so a retry of an issue that committed finds it `issued` and
 *  books nothing — which is why this route, unlike the bare movement route,
 *  needs no Idempotency-Key: the request itself is the dedupe key.
 *
 *  **No prices.** Nothing here selects a cost, a sell price or a margin; the
 *  table has no such column. */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  PART_REQUEST_APPROVER_ROLES_KEY,
  jobPartRequestApprove,
  jobPartRequestCreate,
  jobPartRequestDecline,
  jobPartRequestIssue,
  jobPartRequestStatus,
  type JobPartRequestRow,
  type JobPartRequestStatus,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { randomCode } from '../compliance-writers'
import { jobCards, jobPartRequests, technicians } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { events } from '../notify/events'
import { hasPermission, requireDifferentApprover, requirePermission } from '../security/permissions'
import { assertTransition } from '../writers'
import { bookMovement } from './inventory'
import { readOrgDecision } from './org-decisions'
import { TECHNICIAN, requirePersona } from './portal'
import type { RouteDeps } from './collections'

type RequestRow = typeof jobPartRequests.$inferSelect

const ENTITY = 'job_part_request'

/** The audit verb each decided state is reached by. */
const AUDIT_ACTION = { approved: 'approve', declined: 'decline', issued: 'issue' } as const
const DECISION_ID = 'D-094'

/** A job still being worked on. A delivered or cancelled job needs no more
 *  parts, and a completed one is waiting for QC or the customer, not a fitter. */
const REQUESTABLE_JOB_STATUSES = new Set(['pending', 'in_progress'])

function parse<T>(
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string; path: PropertyKey[] }> } } },
  body: unknown,
): T {
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'The request failed validation.', issue?.path.map(String).join('.') || undefined)
  }
  return parsed.data
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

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

/** The caller's own requests, newest first. No predicate names the caller:
 *  under the technician's `own` scope `r_own` leaves only their rows. */
export async function listOwnPartRequests(tx: Tx): Promise<JobPartRequestRow[]> {
  const rows = await tx
    .select()
    .from(jobPartRequests)
    .where(isNull(jobPartRequests.deletedAt))
    .orderBy(sql`${jobPartRequests.createdAt} desc`, sql`${jobPartRequests.id} desc`)
  return rows.map(presentPartRequest)
}

async function lockRequest(tx: Tx, id: string): Promise<RequestRow> {
  const [row] = await tx
    .select()
    .from(jobPartRequests)
    .where(and(eq(jobPartRequests.id, id), isNull(jobPartRequests.deletedAt)))
    .limit(1)
    .for('update')
  /* RLS decides visibility: another tenant's or another branch's request is
   * the same 404 as one that does not exist. */
  if (!row) throw notFound('Part request')
  return row
}

/** The approver roles the organization configured, or null when D-094 is open. */
async function approverRoles(tx: Tx, principal: Principal): Promise<readonly string[] | null> {
  return readOrgDecision(tx, principal.orgId, PART_REQUEST_APPROVER_ROLES_KEY)
}

/** Throws unless `principal` may decide `row`: D-094 configured, the
 *  principal's role listed in it, and the principal not the requester. */
function requireApprover(principal: Principal, roles: readonly string[] | null, row: RequestRow): void {
  if (roles === null) {
    throw ruleViolated(
      `No role may approve part requests yet: the organization has not decided who approves them (${DECISION_ID}, ${PART_REQUEST_APPROVER_ROLES_KEY}).`,
      'status',
    )
  }
  if (!roles.includes(principal.role)) {
    throw forbidden(`The ${principal.role} role is not one this organization lets approve part requests.`)
  }
  requireDifferentApprover(principal, row.requestedBy)
}

/** Same-state repeat → 409 (reload); a move the lifecycle forbids → 422. */
function requireMove(row: RequestRow, to: JobPartRequestStatus): void {
  if (row.status === to) throw conflict(`This part request is already ${to}.`)
  assertTransition('jobPartRequest', row.status, to)
}

async function transitionAudit(
  tx: Tx,
  principal: Principal,
  request: Parameters<typeof metaOf>[0],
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
    ...metaOf(request),
  })
}

export function registerPartRequestRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ---------------------------------------------------------- technician */
  app.post('/portal/technician/part-requests', async (request, reply) => {
    const principal = principalOf(request)
    requirePersona(principal, TECHNICIAN, 'v')
    /* Asking for parts on a job is work on the job: the same `jobcards:e` a
     * technician already holds to move their own job along. */
    requirePermission(principal, 'jobcards', 'e')
    const body = parse(jobPartRequestCreate, request.body)

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* Under `own`, `job_cards.r_own` leaves only the jobs assigned to the
       * caller, so another technician's job is a 404 like a missing one. */
      const [job] = await tx
        .select({
          id: jobCards.id,
          code: jobCards.code,
          vehicleLabel: jobCards.vehicleLabel,
          branchId: jobCards.branchId,
          status: jobCards.status,
        })
        .from(jobCards)
        .where(and(eq(jobCards.id, body.jobCardId), isNull(jobCards.deletedAt)))
        .limit(1)
      if (!job) throw notFound('Job card')
      if (!REQUESTABLE_JOB_STATUSES.has(job.status)) {
        throw ruleViolated(`Parts can be requested only while a job is pending or in progress; this job is ${job.status}.`, 'jobCardId')
      }

      const [tech] = await tx
        .select({ name: technicians.name })
        .from(technicians)
        .where(and(eq(technicians.userId, principal.userId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw forbidden('This account is not linked to a technician record.')

      const [row] = await tx
        .insert(jobPartRequests)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: job.branchId,
          code: randomCode('JPR'),
          jobCardId: job.id,
          jobCode: job.code,
          vehicleLabel: job.vehicleLabel,
          technicianName: tech.name,
          requestedBy: principal.userId,
          description: body.description,
          partSku: body.partSku ?? null,
          qty: body.qty,
          reason: body.reason,
          status: 'requested',
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw conflict('The part request could not be recorded.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: ENTITY,
        entityId: row.id,
        after: { status: row.status, jobCardId: row.jobCardId, description: row.description, qty: row.qty },
        reason: row.reason,
        ...metaOf(request),
      })
      return presentPartRequest(row)
    })
    reply.code(201)
    return created
  })

  /* --------------------------------------------------------------- queue */
  app.get<{ Querystring: { status?: string } }>('/part-requests', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const status = request.query.status
    if (status !== undefined && !jobPartRequestStatus.safeParse(status).success) {
      throw badRequest(`Unknown part request status (${status}).`, 'status')
    }
    return withTenant(deps.db, principal, async (tx) => {
      const filters: SQL[] = [isNull(jobPartRequests.deletedAt)]
      if (status) filters.push(eq(jobPartRequests.status, status))
      const rows = await tx
        .select()
        .from(jobPartRequests)
        .where(and(...filters))
        .orderBy(jobPartRequests.createdAt, jobPartRequests.id)
      const roles = await approverRoles(tx, principal)
      return {
        rows: rows.map(presentPartRequest),
        approval: {
          decision: DECISION_ID,
          key: PART_REQUEST_APPROVER_ROLES_KEY,
          configured: roles !== null,
          roles: roles ?? [],
          /* Whether this caller's role is one of them. Their own requests are
           * still refused per row — the screen checks `requestedBy`. */
          canDecide: roles !== null && roles.includes(principal.role),
        },
        canIssue: hasPermission(principal, 'inventory', 'e'),
      }
    })
  })

  /* ------------------------------------------------------------- approve */
  app.post('/part-requests/:id/approve', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const body = parse(jobPartRequestApprove, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await lockRequest(tx, id)
      requireApprover(principal, await approverRoles(tx, principal), row)
      requireMove(row, 'approved')

      const [after] = await tx
        .update(jobPartRequests)
        .set({
          status: 'approved',
          decidedBy: principal.userId,
          decidedAt: sql`now()`,
          decisionNote: body.note || null,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(jobPartRequests.id, row.id), eq(jobPartRequests.version, row.version)))
        .returning()
      if (!after) throw conflict('This part request changed since it was loaded.')
      await transitionAudit(tx, principal, request, row, after, body.note)
      return presentPartRequest(after)
    })
  })

  /* ------------------------------------------------------------- decline */
  app.post('/part-requests/:id/decline', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    const body = parse(jobPartRequestDecline, request.body)
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const row = await lockRequest(tx, id)
      requireApprover(principal, await approverRoles(tx, principal), row)
      requireMove(row, 'declined')

      const [after] = await tx
        .update(jobPartRequests)
        .set({
          status: 'declined',
          decidedBy: principal.userId,
          decidedAt: sql`now()`,
          decisionNote: body.note,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(jobPartRequests.id, row.id), eq(jobPartRequests.version, row.version)))
        .returning()
      if (!after) throw conflict('This part request changed since it was loaded.')
      await transitionAudit(tx, principal, request, row, after, body.note)
      return presentPartRequest(after)
    })
  })

  /* --------------------------------------------------------------- issue */
  app.post('/part-requests/:id/issue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'inventory', 'e')
    const body = parse(jobPartRequestIssue, request.body)
    const { id } = request.params as { id: string }

    let lowStock: { sku: string; branchId: string | null } | null = null
    const issued = await withTenant(deps.db, principal, async (tx) => {
      const row = await lockRequest(tx, id)
      /* Only an approved request moves to issued: a `requested` one is refused
       * by the lifecycle (422), an `issued` one is a 409 and books nothing. */
      requireMove(row, 'issued')

      const partRef = body.partId ?? row.partSku
      if (!partRef) {
        throw badRequest('This request names no SKU; choose the part to issue.', 'partId')
      }
      const booked = await bookMovement(deps.db, tx, principal, metaOf(request), partRef, {
        type: 'out',
        qty: row.qty,
        ref: row.code,
        reason: `Part request ${row.code} for job ${row.jobCode}`,
      })
      lowStock = booked.lowStock

      const [after] = await tx
        .update(jobPartRequests)
        .set({
          status: 'issued',
          issuedBy: principal.userId,
          issuedAt: sql`now()`,
          issuedPartId: booked.updated.id,
          issuedPartSku: booked.updated.sku,
          movementId: booked.movementId,
          updatedBy: principal.userId,
        } as never)
        .where(and(eq(jobPartRequests.id, row.id), eq(jobPartRequests.version, row.version)))
        .returning()
      if (!after) throw conflict('This part request changed since it was loaded.')
      await transitionAudit(tx, principal, request, row, after)
      return {
        request: presentPartRequest(after),
        part: { id: booked.updated.id, sku: booked.updated.sku, onHand: booked.updated.onHand },
      }
    })

    if (lowStock) {
      const { sku, branchId } = lowStock as { sku: string; branchId: string | null }
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId, actorUserId: principal.userId },
        events.stockLow(sku),
        metaOf(request),
      )
    }
    return issued
  })
}
