import { type RequisitionRow } from '@/data/repository'
import { NETWORK_STATUS, PRIORITY_TONE, type Requisition } from '@/data/network'

/** The complete requisition set from ProcurementPortal.Requisitions.dc.html —
 *  all seven rows. The transcription in `data/network.ts` carries only five,
 *  which left the "PO Raised" and "Rejected" tabs empty against the design;
 *  `data/**` is outside this agent's boundary, so the full set lives here and
 *  the short one is reported. Amounts in SAR to match the `Requisition` type.
 *
 *  This is the read-only design view a fixture build shows: the mock holds no
 *  procurement rows, so a build with no API renders these against the honest
 *  "no writes" notice, and a live build reads the server's own requisitions. */
export const REQUISITION_ROWS: readonly Requisition[] = [
  {
    status: 'pending',
    id: 'REQ-0518',
    priority: 'urgent',
    what: 'Brake Pads (Front) ×40 — stock below reorder',
    from: 'Riyadh Main · Inventory',
    age: '2 hours ago',
    amount: 12400,
  },
  {
    status: 'pending',
    id: 'REQ-0517',
    priority: 'high',
    what: 'Diagnostic scanner — workshop equipment',
    from: 'Jeddah Branch · Workshop',
    age: '5 hours ago',
    amount: 28000,
  },
  {
    status: 'pending',
    id: 'REQ-0515',
    priority: 'medium',
    what: 'Oil Filter (Toyota) ×120 — routine restock',
    from: 'Riyadh North · Inventory',
    age: 'Yesterday',
    amount: 5400,
  },
  {
    status: 'pending',
    id: 'REQ-0512',
    priority: 'low',
    what: 'Office supplies — quarterly order',
    from: 'Head Office · Administration',
    age: '2 days',
    amount: 1850,
  },
  {
    status: 'approved',
    id: 'REQ-0509',
    priority: 'high',
    what: 'Battery 12V ×24',
    from: 'Jeddah Branch · Inventory',
    age: 'Jul 21',
    amount: 9120,
  },
  {
    status: 'converted',
    id: 'REQ-0504',
    priority: 'medium',
    what: 'Spark Plug Set ×80, Coolant 4L ×40',
    from: 'Riyadh Main · Inventory',
    age: 'Jul 18',
    amount: 14360,
  },
  {
    status: 'rejected',
    id: 'REQ-0498',
    priority: 'low',
    what: 'Branded uniforms — 30 sets',
    from: 'Head Office · Administration',
    age: 'Jul 15',
    amount: 7200,
  },
]

/* ─────────────────────────────────────────────── a requisition, one shape */

/** The server statuses `draft/submitted/approved/rejected/ordered`. The design
 *  fixture's `pending`/`converted` map onto `submitted`/`ordered` on ingest, so
 *  the screen speaks one vocabulary whichever source it read. */
export type ReqStatus = RequisitionRow['status']

/** The row both sources normalise into. `ref` is the code the action routes
 *  accept (they take the code or the ULID); the rest is display. */
export interface ReqView {
  ref: string
  code: string
  status: ReqStatus
  priority: string
  requester: string
  department: string
  when: string
  /** The day the request is needed by (YYYY-MM-DD), when it names one. */
  neededBy?: string
  notes: string
  amountHalalas: number
}

/** The «When» text in the reader's language. */
export function reqWhen(row: ReqView, t: (key: string) => string): string {
  return row.neededBy ? `${t('Needed by')} ${row.neededBy}` : t(row.when)
}

export const REQ_TABS: readonly (ReqStatus | 'all')[] = [
  'draft',
  'submitted',
  'approved',
  'ordered',
  'rejected',
  'all',
]

export function reqStatusLabel(status: ReqStatus): string {
  if (status === 'submitted') return 'Pending'
  if (status === 'ordered') return 'PO Raised'
  return status[0].toUpperCase() + status.slice(1)
}

/** Status tone, borrowed from the shared network palette so procurement and the
 *  parts network never disagree on what "pending" looks like. */
const REQ_TONE_KEY: Record<ReqStatus, string> = {
  draft: 'reviewing',
  submitted: 'pending',
  approved: 'approved',
  ordered: 'converted',
  rejected: 'rejected',
}

export function reqTone(status: ReqStatus): readonly [string, string] {
  return NETWORK_STATUS[REQ_TONE_KEY[status]] ?? NETWORK_STATUS.pending
}

export function priorityTone(priority: string): readonly [string, string] {
  return PRIORITY_TONE[priority] ?? PRIORITY_TONE.normal
}

export function reqFromRow(row: RequisitionRow): ReqView {
  return {
    ref: row.id,
    code: row.code,
    status: row.status,
    priority: row.priority,
    requester: row.requester,
    department: row.department ?? '',
    when: row.neededBy ? `Needed ${row.neededBy}` : '',
    ...(row.neededBy ? { neededBy: row.neededBy.slice(0, 10) } : {}),
    notes: row.notes ?? '',
    amountHalalas: row.estimatedTotalHalalas,
  }
}

export function reqFromDesign(row: Requisition): ReqView {
  const status: ReqStatus =
    row.status === 'pending' ? 'submitted' : row.status === 'converted' ? 'ordered' : row.status
  const [requester, department = ''] = row.from.split(' · ')
  return {
    ref: row.id,
    code: row.id,
    status,
    priority: row.priority,
    requester: requester ?? row.from,
    department,
    when: row.age,
    notes: row.what,
    amountHalalas: Math.round(row.amount * 100),
  }
}
