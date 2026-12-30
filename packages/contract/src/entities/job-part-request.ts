/** A technician's request for more parts on a job (GL-05).
 *
 *  The technician fitting a job finds it needs a part nobody quoted, asks for
 *  it from the job with a quantity and a reason, and the request then moves
 *  through two people who are not the technician:
 *
 *    requested ──approve──▶ approved ──issue──▶ issued
 *        └──────decline──▶ declined ◀──decline──┘ (until it is issued)
 *
 *  - **The approver** is whoever holds a role the organization lists under
 *    `inventory.partRequestApproverRoles` (D-096). A new organization starts
 *    with owner, manager and storekeeper (`parts`) and may change the list.
 *    Unset, nobody can approve and the route says the decision is open. The
 *    person who raised a request can never decide it, whatever their role.
 *  - **The storekeeper** issues an approved request through the inventory
 *    ledger (`inventory:e`): the issue is an `out` movement against the part,
 *    under the same row lock, stock rule and segregation-of-duties check as
 *    `POST /inventory/:id/movement`. An unapproved request cannot be issued.
 *
 *  No prices anywhere in this shape: a technician fits parts, and what they
 *  cost or sell for is not theirs to see. */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import { roleId } from '../rbac'

/** Where one request is. `declined` and `issued` are final. */
export const jobPartRequestStatus = z.enum(['requested', 'approved', 'declined', 'issued'])
export type JobPartRequestStatus = z.infer<typeof jobPartRequestStatus>

/** The request lifecycle. An approved request can still be declined while its
 *  part is on the shelf: the part may have left the catalogue, or the wording
 *  may name another part than the SKU, and without this it could be neither
 *  issued nor closed. Every move is a named action with its own controls —
 *  the approver's role and independence, the storekeeper's stock movement —
 *  so nothing here is reachable by a plain edit. */
export const JOB_PART_REQUEST_STATUS_TRANSITIONS: Readonly<
  Record<JobPartRequestStatus, readonly JobPartRequestStatus[]>
> = {
  requested: ['approved', 'declined'],
  approved: ['issued', 'declined'],
  declined: [],
  issued: [],
}

/** The most of one part a single request may ask for. A sanity bound on a
 *  typed number, not a business limit: the approver decides the real one. */
export const JOB_PART_REQUEST_MAX_QTY = 999

/** `POST /portal/technician/part-requests`. The job must be one assigned to
 *  the caller; the server resolves it under the caller's row-level security,
 *  so any other job — another technician's, another branch's, another
 *  tenant's — is the same 404. */
export const jobPartRequestCreate = z
  .object({
    jobCardId: ulid,
    /** What the technician needs, in their words ("Brake pads — rear"). */
    description: nonEmpty.max(200),
    /** The catalogue SKU when the technician knows it; the storekeeper picks
     *  the part at issue time when they do not. */
    partSku: z.string().trim().min(1).max(64).optional(),
    qty: z.number().int().min(1).max(JOB_PART_REQUEST_MAX_QTY),
    /** Why the job needs it — what the approver decides on. */
    reason: nonEmpty.max(500),
  })
  .strict()
export type JobPartRequestCreate = z.infer<typeof jobPartRequestCreate>

/** `POST /part-requests/:id/approve`. A note is optional. */
export const jobPartRequestApprove = z.object({ note: z.string().trim().max(500).optional() }).strict()

/** `POST /part-requests/:id/decline`. A decline always says why, because the
 *  technician reads it on the job. */
export const jobPartRequestDecline = z.object({ note: nonEmpty.max(500) }).strict()

/** `POST /part-requests/:id/issue`. `partId` is the part's id or SKU; omitted,
 *  the request's own SKU is used, and a request with neither is refused. */
export const jobPartRequestIssue = z
  .object({ partId: z.string().trim().min(1).max(64).optional() })
  .strict()

/** The roles an organization may name as approvers. Portal personas are left
 *  out: a customer or supplier deciding a workshop's stock issue is not a
 *  configuration, it is a breach. */
export const partRequestApproverRole = roleId.exclude(['customer', 'supplier', 'fleet_manager', 'insurer_assessor'])
export type PartRequestApproverRole = z.infer<typeof partRequestApproverRole>

/** The org-decision key that names the approver roles (D-096). */
export const PART_REQUEST_APPROVER_ROLES_KEY = 'inventory.partRequestApproverRoles' as const

/** One request as both the technician portal and the staff queue read it. */
export const jobPartRequestRow = z.object({
  id: z.string(),
  code: z.string(),
  status: jobPartRequestStatus,
  jobCardId: z.string(),
  jobCode: z.string(),
  vehicle: z.string().nullable(),
  technicianName: z.string(),
  requestedBy: z.string(),
  description: z.string(),
  partSku: z.string().nullable(),
  /** The catalogue part the technician picked; null when they picked none, or
   *  when the request is older than the record of it. */
  partId: z.string().nullable(),
  qty: z.number().int(),
  reason: z.string(),
  decidedBy: z.string().nullable(),
  decidedAt: z.string().nullable(),
  decisionNote: z.string().nullable(),
  issuedBy: z.string().nullable(),
  issuedAt: z.string().nullable(),
  issuedPartSku: z.string().nullable(),
  createdAt: z.string().nullable(),
})
export type JobPartRequestRow = z.infer<typeof jobPartRequestRow>

/** One part issued to a job (`GET /jobs/:id/issued-parts`): the request, and
 *  how many of its units no approved estimate line covers. Zero means the
 *  quote covers it; anything above it may go unbilled. No price. */
export const issuedPartRow = jobPartRequestRow.extend({ notOnEstimateQty: z.number().nonnegative() })
export type IssuedPartRow = z.infer<typeof issuedPartRow>

/** What an approver or a storekeeper should know before acting on an open
 *  request. Warnings only: neither refuses the action. */
export const jobPartRequestWarnings = z.object({
  /** The job has no approved estimate, so the part may never be billed. */
  noApprovedEstimate: z.boolean(),
  /** Codes of the job's other open or issued requests for the same SKU. */
  duplicateCodes: z.array(z.string()),
})
export type JobPartRequestWarnings = z.infer<typeof jobPartRequestWarnings>
