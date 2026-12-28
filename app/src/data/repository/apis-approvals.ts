import { request } from './http'
import type { EntityMeta } from './types'

/* One slice of `../repository.ts`: the unified approval queue. Live only. */

/** One pending decision in the unified queue, as `GET /approvals` presents it
 *  (F-029). Uniform across sources: a `kind` discriminates estimate /
 *  requisition / purchase order / insurance claim, but the fields a screen
 *  renders are the same. The row carries `amountHalalas` and `module` so the
 *  client's own `canApprove` reads honestly, plus the server's standing so the
 *  two cannot disagree, and `approvePath`/`rejectPath` so a mixed queue posts
 *  each decision to the endpoint that actually decides it. */
export interface ApprovalItem extends EntityMeta {
  kind:
    | 'estimate'
    | 'requisition'
    | 'purchase_order'
    | 'insurance_claim'
    | 'expense'
    | 'part_request'
    | 'leave_request'
    | 'contract_version'
  module: string
  entityId: string
  reference: string
  title: string
  /** Whoever the document is with — customer, supplier, requester, policy. */
  party: string
  /** What it is about — vehicle, department. Empty where the source has none. */
  subject: string
  /** Null where the document carries no amount (a leave or part request). */
  amountHalalas: number | null
  amount: string | null
  /** What the person who raised it wrote. */
  note: string | null
  leave: { type: string; days: number; startDate: string; endDate: string } | null
  contract: { versionNo: number; currentValueHalalas: number | null; newValueHalalas: number | null } | null
  submittedBy: string | null
  status: string
  submittedAt: string
  approvePath: string
  /** Null where the source has no reject endpoint (a purchase order, an expense). */
  rejectPath: string | null
  /** The body that tells the two decisions apart where one endpoint takes both. */
  approveBody: { decision: string } | null
  rejectBody: { decision: string } | null
  /** The body field the reject endpoint reads the reason from. */
  rejectReasonField?: 'reason' | 'note'
  approval: {
    canApprove: boolean
    ceilingHalalas: number | null
    withinCeiling: boolean
    isSubmitter: boolean
  }
  /** The approval chain deciding this row, when one is. */
  workflow: { stepNumber: number; stepCount: number; stepTitle: string; isCurrentApprover: boolean } | null
}

export interface ApprovalQueue {
  rows: ApprovalItem[]
  summary: {
    count: number
    pendingHalalas: number
    byModule: Record<string, { count: number; totalHalalas: number }>
    /** Beside `byModule`, because requisitions and purchase orders share the
     *  `procurement` module and a badge per source needs them apart. */
    byKind: Record<string, { count: number; totalHalalas: number }>
  }
}

/** The unified approval queue the ApprovalInbox reads. Live only: it aggregates
 *  pending records across modules under the caller's scope, which the fixtures
 *  cannot reproduce without inventing an approval standing. */
export interface ApprovalsApi {
  list(): Promise<ApprovalQueue>
}

export function createApprovalsApi(baseUrl: string): ApprovalsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async list() {
      return request<ApprovalQueue>(`${root}/approvals`)
    },
  }
}
