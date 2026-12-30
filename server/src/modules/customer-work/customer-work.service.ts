/** The rules behind the customer's own view of work on their car (Phase 7,
 *  customer side): the open job cards with their approval, pickup and
 *  invoices, reopening the approval page, and which invoice the customer may
 *  pay (paying it is `modules/payments/`).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns what the route sends. Queries live in
 *  `customer-work.repository.ts`. The route has already checked the
 *  `portalcustomer:v` grant and the `self` scope and passes the customer id it
 *  resolved; the "why" is written at the top of `routes/customer-work.ts`.
 */
import {
  BAY_OCCUPYING_STAGES,
  jobStage,
  type CustomerWorkCard,
  type CustomerWorkInvoice,
  type CustomerWorkItem,
  type CustomerWorkPickup,
  type CustomerWorkResponse,
  type CustomerWorkStage,
  type CustomerWorkTracking,
  type JobStage,
} from '@salis/contract'
import { isInvoiceOverdue } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { dayInZone, orgTimeZoneForCaller } from '../../db/org-timezone'
import { applyTenantContext, systemPrincipal, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { issueLink, type IssuedLink } from '../../services/approval-link-service'
import { latestGatePasses, pickupOf } from '../../services/customer-gate-pass'
import * as repo from './customer-work.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Pickup is a question only from these stages on. */
const PICKUP_STAGES: readonly string[] = ['delivery', 'invoiced']

/** An estimate can wait on the customer from the estimate stage until the car
 *  passes its quality check: work found during the repair is sent as a second
 *  estimate while the first one's work goes on. */
const APPROVAL_STAGES: readonly string[] = ['estimate', 'repair', 'qc']

/** The roles that deal with a customer about their estimate. */
const ADVISING_ROLES: readonly string[] = ['advisor', 'manager', 'owner']

/** The balance is `total − paid − credit applied`, floored at zero, computed
 *  from the invoice's own columns. The browser adds nothing. */
export function balanceOf(row: {
  totalHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
}): number {
  return Math.max(0, row.totalHalalas - row.paidHalalas - row.creditAppliedHalalas)
}

/** An estimate line as the customer sees it: its name, never its cost. */
const named = ({ description, descriptionAr }: CustomerWorkItem): CustomerWorkItem => ({ description, descriptionAr })

/* ─────────────────────────────────────────────────────────────── cards */

export async function workCards(tx: Tx, principal: Principal, customerId: string): Promise<CustomerWorkResponse> {
  const jobs = await repo.openJobCards(tx, customerId)
  if (jobs.length === 0) return { cards: [] }
  const jobIds = jobs.map((job) => job.id)

  const openLinks = await repo.openApprovalLinks(tx, jobIds, customerId)
  const waitingItems =
    openLinks.length > 0 ? await repo.listEstimateItems(tx, openLinks.map((link) => link.estimateId)) : []
  const passes = await latestGatePasses(tx, jobIds)
  const invoiceRows = await repo.visibleInvoicesForJobs(tx, jobIds, customerId)
  const today = dayInZone(await orgTimeZoneForCaller(tx, principal))

  const now = Date.now()
  const cards: CustomerWorkCard[] = []
  for (const job of jobs) {
    const link = APPROVAL_STAGES.includes(job.stage) ? openLinks.find((l) => l.jobCardId === job.id) : undefined
    const jobInvoices: CustomerWorkInvoice[] = invoiceRows
      .filter((invoice) => invoice.jobCardId === job.id)
      .map((invoice) => ({
        id: invoice.id,
        code: invoice.code,
        status: invoice.status,
        overdue: isInvoiceOverdue({ dueDate: invoice.dueDate, status: invoice.status, today }),
        totalHalalas: invoice.totalHalalas,
        paidHalalas: invoice.paidHalalas,
        balanceHalalas: balanceOf(invoice),
      }))

    const pickup: CustomerWorkPickup = PICKUP_STAGES.includes(job.stage)
      ? await pickupOf(tx, principal.orgId, job.id, passes.get(job.id), now)
      : { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }

    cards.push({
      jobCardId: job.id,
      code: job.code,
      vehicleLabel: job.vehicleLabel,
      stage: job.stage,
      approval: link
        ? {
            estimateId: link.estimateId,
            estimateCode: link.estimateCode,
            linkExpiresAt: new Date(link.expiresAt).toISOString(),
            items: waitingItems.filter((item) => item.estimateId === link.estimateId).map(named),
          }
        : null,
      pickup,
      invoices: jobInvoices,
    })
  }
  return { cards }
}

/* ──────────────────────────────────────────────────────────── one job */

const iso = (value: Date | string | null): string | null => (value === null ? null : new Date(value).toISOString())

/** The stages the job has reached, with when it entered and left each. A job
 *  sent back to an earlier stage shows its latest visit, and nothing for the
 *  stages after it, which it has yet to pass again. */
function stageHistory(
  stage: JobStage,
  openedAt: Date,
  moves: readonly { from: string | null; to: string | null; at: Date }[],
): CustomerWorkStage[] {
  const started = new Map<string, Date>([['checkin', openedAt]])
  const finished = new Map<string, Date>()
  for (const move of moves) {
    if (move.from) finished.set(move.from, move.at)
    if (move.to) {
      started.set(move.to, move.at)
      finished.delete(move.to)
    }
  }
  const order = jobStage.options
  return order.slice(0, order.indexOf(stage) + 1).map((name) => ({
    stage: name,
    startedAt: iso(started.get(name) ?? null),
    finishedAt: name === stage ? null : iso(finished.get(name) ?? null),
  }))
}

/** One of the customer's own jobs, followed stage by stage. Everything but the
 *  branch, the bay and the names of the advisor and technician is read under the customer's own RLS.
 *  The stage times rest on more than RLS: `audit_log` has no `r_self` policy,
 *  so they are the customer's own only because `findTrackedJob` found the job
 *  first, and `listStageMoves` reads that row's moves and no others. */
export async function trackJob(
  tx: Tx,
  principal: Principal,
  customerId: string,
  jobCardId: string,
): Promise<CustomerWorkTracking> {
  const job = await repo.findTrackedJob(tx, jobCardId, customerId)
  if (!job) throw notFound('Job card')
  const stage = jobStage.parse(job.stage)

  const moves = await repo.listStageMoves(tx, job)
  const findings = await repo.listReleasedFindings(tx, job.id)
  const photos = findings.length > 0 ? await repo.listFindingPhotos(tx, findings.map((finding) => finding.id)) : []
  const findingById = new Map(findings.map((finding) => [finding.id, finding]))

  const approved = await repo.listApprovedEstimates(tx, job.id, customerId)
  const [link] = APPROVAL_STAGES.includes(stage) ? await repo.openApprovalLinks(tx, [job.id], customerId) : []
  const estimateIds = [...approved.map((estimate) => estimate.id), ...(link ? [link.estimateId] : [])]
  const items = estimateIds.length > 0 ? await repo.listEstimateItems(tx, estimateIds) : []
  const approvedIds = new Set(approved.map((estimate) => estimate.id))

  const issuers = await repo.listLinkIssuers(tx, job.id)
  const receivedBy = moves.find((move) => move.from === 'checkin')?.actorId
  const { branch, bay, advisor, technician } = await workshopSide(tx, principal, {
    branchId: job.branchId,
    bayId: (BAY_OCCUPYING_STAGES as readonly string[]).includes(stage) ? job.bayId : null,
    technicianId: job.technicianId,
    advisorIds: [...issuers.map((issuer) => issuer.issuerId), receivedBy, job.createdBy].filter((id) => id != null),
  })

  return {
    jobCardId: job.id,
    code: job.code,
    vehicleLabel: job.vehicleLabel,
    plate: job.vehicleId ? await repo.findPlate(tx, job.vehicleId) : null,
    stage,
    promisedAt: iso(job.promisedAt),
    etaAt: iso(job.etaAt),
    etaPaused: job.etaPaused,
    branch,
    bay,
    advisor,
    technician,
    stages: stageHistory(stage, job.createdAt, moves),
    checkIn: { odometerKm: job.odometerKm, fuelEighths: job.fuelEighths },
    inspection: {
      releasedFindings: findings.length,
      criticalFindings: findings.filter(({ severity }) => severity === 'unsafe' || severity === 'urgent').length,
      photos: photos.map((photo) => {
        const finding = findingById.get(photo.findingId)!
        return { id: photo.id, item: finding.item, itemAr: finding.itemAr }
      }),
    },
    approved:
      approved.length > 0
        ? {
            totalHalalas: approved.reduce((sum, estimate) => sum + estimate.totalHalalas, 0),
            work: items.filter((item) => approvedIds.has(item.estimateId) && item.kind === 'labour').map(named),
          }
        : null,
    waiting: link
      ? {
          estimateCode: link.estimateCode,
          totalHalalas: link.totalHalalas,
          sentAt: new Date(link.sentAt).toISOString(),
          items: items.filter((item) => item.estimateId === link.estimateId).map(named),
        }
      : null,
  }
}

/** The branch, the bay's name, the advisor's and the technician's, which a customer's own scope
 *  cannot read: bays and staff are closed to customers, and of the branches
 *  they see only the one they are registered at (0170), which need not be where
 *  the car is. These lookups run as the system, held to the job's branch, on
 *  ids taken from the job itself, and the customer's context is put back
 *  straight after. */
async function workshopSide(
  tx: Tx,
  principal: Principal,
  of: { branchId: string | null; bayId: string | null; technicianId: string | null; advisorIds: string[] },
) {
  await applyTenantContext(tx, {
    ...systemPrincipal(principal.orgId, 'customer-work'),
    branchId: of.branchId,
    scope: 'branch',
  })
  try {
    const branch = (of.branchId ? await repo.findBranch(tx, of.branchId) : undefined) ?? null
    const bay = (of.bayId ? await repo.findBay(tx, of.bayId) : undefined) ?? null
    const technician = (of.technicianId ? await repo.findTechnician(tx, of.technicianId) : undefined) ?? null
    const staff = of.advisorIds.length > 0 ? await repo.listUsers(tx, of.advisorIds) : []
    const advising = new Map(staff.filter(({ role }) => ADVISING_ROLES.includes(role)).map((user) => [user.id, user.name]))
    const advisorId = of.advisorIds.find((id) => advising.has(id))
    return { branch, bay, advisor: advisorId ? { name: advising.get(advisorId)! } : null, technician }
  } finally {
    await applyTenantContext(tx, principal)
  }
}

/* ─────────────────────────────────────────────────────── approval link */

/** A fresh link that supersedes the SMS one — only while an open link
 *  already exists on the customer's own estimate, in an approval stage. */
export async function reissueApprovalLink(
  tx: Tx,
  principal: Principal,
  customerId: string,
  jobCardId: string,
  meta: AuditMeta = {},
): Promise<IssuedLink> {
  const job = await repo.findJobCard(tx, jobCardId, customerId)
  if (!job) throw notFound('Job card')
  if (!APPROVAL_STAGES.includes(job.stage)) throw conflict('This job is not waiting for an estimate approval.')

  const open = await repo.latestOpenApprovalLink(tx, job.id, customerId)
  if (!open) throw conflict('There is no estimate waiting for your approval on this job.')

  const link = await issueLink(tx, principal, open.estimateId, new Date(), open.issuerId)
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'approval_link',
    entityId: link.id,
    after: { estimateId: open.estimateId, estimateVersion: link.estimateVersion, source: 'customer_app' },
    ...meta,
  })
  return link
}

/* ──────────────────────────────────────────────────────── paying online */

export type PayableInvoice = NonNullable<Awaited<ReturnType<typeof repo.findVisibleInvoice>>>

export function payableInvoice(tx: Tx, customerId: string, invoiceId: string): Promise<PayableInvoice | undefined> {
  return repo.findVisibleInvoice(tx, invoiceId, customerId)
}
