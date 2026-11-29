/** Fleet flow rules (C5), pure so the server, the screens and the tests
 *  agree on every computed figure: auto-approval, the approval totals, the
 *  statement, the payment amount, aging and utilisation, the collector
 *  check, the fleet's release checks and the supplement reminder.
 *  HANDOFF §5; owner decisions #06 and #15. */
import type { FleetAgingBucket, FleetPaymentAmountMode, FleetPhotoSlot } from '../entities/fleet-flow'
import { FLEET_AGING_BUCKETS, FLEET_CHECKIN_PHOTO_SLOTS, FLEET_FLOW_MESSAGES } from '../entities/fleet-flow'
import type { GateCheck, LineType, PayerDecision, VersionTotals } from '../entities/job-core'
import { computeVersionTotals, shouldAutoApprove, versionLineTotal } from './job-core'

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/** Whole days from `from` to `to` (both YYYY-MM-DD), signed. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/* ── auto-approval (#06) ── */

export type FleetAutoApprovalOutcome = 'auto_approved' | 'off' | 'supplement' | 'over_limit'

/** Why a fleet version is or is not auto-approved. Off by default (no limit),
 *  compared to the total INCLUDING VAT, never for a supplement. The decision
 *  itself is job core's `shouldAutoApprove`; this only names the reason. */
export function fleetAutoApproval(args: {
  supplementary: boolean
  totalInclVatHalalas: number
  autoApprovalLimitHalalas: number | null
}): FleetAutoApprovalOutcome {
  if (shouldAutoApprove({ payerType: 'fleet', ...args })) return 'auto_approved'
  if (args.autoApprovalLimitHalalas === null) return 'off'
  if (args.supplementary) return 'supplement'
  return 'over_limit'
}

/* ── approval (F2) ── */

export interface FleetLineFacts {
  id: string
  type: LineType
  qty: number
  unitHalalas: number
  decision: PayerDecision
  rework: boolean
}

/** A line's parts and labour split, ex VAT. Paint counts as labour. */
export function fleetLineSplit(line: Pick<FleetLineFacts, 'type' | 'qty' | 'unitHalalas'>): {
  partsHalalas: number
  labourHalalas: number
  totalHalalas: number
} {
  const total = versionLineTotal(line)
  return line.type === 'part'
    ? { partsHalalas: total, labourHalalas: 0, totalHalalas: total }
    : { partsHalalas: 0, labourHalalas: total, totalHalalas: total }
}

/** The per-line decisions an F2 action stands for. Only pending, non-rework
 *  lines are decided. Approve-selected rejects every other pending line and
 *  keeps it as a recommendation for the next visit; ask-revision decides
 *  nothing. Null when a selected id is not a pending line of the version. */
export function planFleetDecision(
  lines: readonly FleetLineFacts[],
  action: 'approve_selected' | 'ask_revision' | 'reject_all',
  selected: readonly string[] = [],
): { approve: string[]; reject: string[] } | null {
  const pending = lines.filter((l) => !l.rework && l.decision === 'pending').map((l) => l.id)
  if (action === 'ask_revision') return { approve: [], reject: [] }
  if (action === 'reject_all') return { approve: [], reject: pending }
  const chosen = new Set(selected)
  for (const id of chosen) if (!pending.includes(id)) return null
  return { approve: pending.filter((id) => chosen.has(id)), reject: pending.filter((id) => !chosen.has(id)) }
}

/** F2 totals: the full estimate and what a selection would approve, each with
 *  VAT apart. Lines already decided keep their decision. */
export function fleetSelectionTotals(lines: readonly FleetLineFacts[], selected: readonly string[]): VersionTotals {
  const chosen = new Set(selected)
  return computeVersionTotals(
    lines.map((l) => ({
      qty: l.qty,
      unitHalalas: l.unitHalalas,
      rework: l.rework,
      approvedHalalas: null,
      decision: l.decision === 'pending' ? (chosen.has(l.id) ? 'approved' : 'rejected') : l.decision,
    })),
  )
}

/** HANDOFF §5: the fleet is reminded once a supplement has waited 4 h. */
export const FLEET_SUPPLEMENT_REMINDER_HOURS = 4

export function supplementReminderDue(sentAt: string, now: Date | string = new Date()): boolean {
  const at = typeof now === 'string' ? Date.parse(now) : now.getTime()
  return at - Date.parse(sentAt) >= FLEET_SUPPLEMENT_REMINDER_HOURS * HOUR_MS
}

/* ── service requests and check-in (F1, G1) ── */

export function canCancelServiceRequest(status: 'requested' | 'checked_in' | 'cancelled'): boolean {
  return status === 'requested'
}

/** The G1 photo slots still missing. */
export function missingCheckInPhotos(slots: readonly FleetPhotoSlot[]): FleetPhotoSlot[] {
  const have = new Set(slots)
  return FLEET_CHECKIN_PHOTO_SLOTS.filter((s) => !have.has(s))
}

/* ── statement (F3) ── */

export interface StatementInvoiceFacts {
  totalHalalas: number
  balanceHalalas: number
  dueDate: string
}

export interface FleetStatementFigures {
  openingHalalas: number
  invoiced: { count: number; totalHalalas: number }
  creditNotes: { count: number; totalHalalas: number }
  paymentsHalalas: number
  balanceDueHalalas: number
}

/** `balance = opening + invoiced − credit notes − payments`. Credited invoices
 *  stay in `invoiced`; their credit note is counted under credit notes. */
export function fleetStatementFigures(args: {
  openingHalalas: number
  invoices: readonly { totalHalalas: number }[]
  creditNotes: readonly { totalHalalas: number }[]
  payments: readonly { amountHalalas: number }[]
}): FleetStatementFigures {
  const sum = <T>(rows: readonly T[], f: (r: T) => number) => rows.reduce((a, r) => a + f(r), 0)
  const invoiced = sum(args.invoices, (r) => r.totalHalalas)
  const credits = sum(args.creditNotes, (r) => r.totalHalalas)
  const payments = sum(args.payments, (r) => r.amountHalalas)
  return {
    openingHalalas: args.openingHalalas,
    invoiced: { count: args.invoices.length, totalHalalas: invoiced },
    creditNotes: { count: args.creditNotes.length, totalHalalas: credits },
    paymentsHalalas: payments,
    balanceDueHalalas: args.openingHalalas + invoiced - credits - payments,
  }
}

/** Open balance past its due date, and how many days the oldest is late. */
export function overdueOf(
  open: readonly Pick<StatementInvoiceFacts, 'balanceHalalas' | 'dueDate'>[],
  today: string,
): { overdueHalalas: number; overdueDays: number | null } {
  let amount = 0
  let oldest: string | null = null
  for (const inv of open) {
    if (inv.balanceHalalas <= 0 || inv.dueDate >= today) continue
    amount += inv.balanceHalalas
    if (oldest === null || inv.dueDate < oldest) oldest = inv.dueDate
  }
  return { overdueHalalas: amount, overdueDays: oldest === null ? null : daysBetween(oldest, today) }
}

/** The amount an F3 payment option stands for. Null when it is not payable:
 *  nothing due for the option, no amount for `other`, or more than the balance. */
export function fleetPaymentAmount(
  mode: FleetPaymentAmountMode,
  statement: { balanceDueHalalas: number; overdueHalalas: number },
  otherHalalas?: number,
): number | null {
  const amount = mode === 'full' ? statement.balanceDueHalalas : mode === 'overdue_only' ? statement.overdueHalalas : (otherHalalas ?? 0)
  if (!Number.isSafeInteger(amount) || amount <= 0) return null
  if (amount > Math.max(statement.balanceDueHalalas, 0)) return null
  return amount
}

/* ── aging (X1) ── */

export function agingBucketOf(dueDate: string, today: string): FleetAgingBucket {
  const late = daysBetween(dueDate, today)
  if (late <= 0) return 'current'
  if (late <= 30) return 'd1_30'
  if (late <= 60) return 'd31_60'
  if (late <= 90) return 'd61_90'
  return 'd90_plus'
}

/** `round(used / limit × 100)`, half up; null without a positive limit. */
export function utilisationPct(usedHalalas: number, limitHalalas: number | null): number | null {
  if (limitHalalas === null || limitHalalas <= 0) return null
  return Math.floor((usedHalalas * 100 + Math.floor(limitHalalas / 2)) / limitHalalas)
}

export function fleetAging(
  open: readonly Pick<StatementInvoiceFacts, 'balanceHalalas' | 'dueDate'>[],
  limitHalalas: number | null,
  today: string,
): { buckets: Record<FleetAgingBucket, number>; totalHalalas: number; utilisationPct: number | null } {
  const buckets = Object.fromEntries(FLEET_AGING_BUCKETS.map((b) => [b, 0])) as Record<FleetAgingBucket, number>
  let total = 0
  for (const inv of open) {
    if (inv.balanceHalalas <= 0) continue
    buckets[agingBucketOf(inv.dueDate, today)] += inv.balanceHalalas
    total += inv.balanceHalalas
  }
  return { buckets, totalHalalas: total, utilisationPct: utilisationPct(total, limitHalalas) }
}

/* ── release (G4) ── */

/** #15: the collector check. `codeMatches` is the server's hash comparison;
 *  a different driver is someone other than the drop-off driver (by name,
 *  case and spacing ignored, or by ID last four). */
export function fleetCollectorCheck(args: {
  codeMatches: boolean
  collectorName: string
  collectorIdLast4: string
  dropOffDriverName: string | null
  dropOffDriverIdLast4: string | null
}): { codeMatches: boolean; differentDriver: boolean } {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
  const differentDriver =
    args.dropOffDriverName === null ||
    norm(args.dropOffDriverName) !== norm(args.collectorName) ||
    (args.dropOffDriverIdLast4 !== null && args.dropOffDriverIdLast4 !== args.collectorIdLast4)
  return { codeMatches: args.codeMatches, differentDriver }
}

export const FLEET_RELEASE_CHECK_KEYS = {
  credit: 'fleet_credit',
  hold: 'fleet_hold',
  overdue: 'fleet_overdue',
  payment: 'fleet_payment',
} as const

export interface FleetReleaseFacts {
  releaseMode: 'on_account' | 'pay_at_release'
  creditUsedHalalas: number
  creditLimitHalalas: number | null
  invoiceTotalHalalas: number
  onHold: boolean
  overdueDays: number | null
  /** An approved, unspent finance override for this job. */
  overrideApproved: boolean
  /** The invoice is paid in full (take payment now). */
  paid: boolean
}

/** The fleet's own release checks, added to job core's gate (D-221).
 *  Blocked when the invoice would take the fleet over its limit, or the
 *  account is on hold or overdue — unless finance allowed it once or the
 *  amount is paid. `pay_at_release` fleets are gated by payment alone. */
export function fleetReleaseChecks(f: FleetReleaseFacts): {
  checks: GateCheck[]
  blocked: boolean
  overLimitHalalas: number
  creditUsedAfterHalalas: number
} {
  const after = f.creditUsedHalalas + f.invoiceTotalHalalas
  const overLimit = f.creditLimitHalalas === null ? 0 : Math.max(0, after - f.creditLimitHalalas)
  const waived = f.overrideApproved || f.paid
  const m = FLEET_FLOW_MESSAGES
  const check = (key: string, ok: boolean, msg: { en: string; ar: string }): GateCheck => ({
    key,
    ok: ok || waived,
    blockingReason: ok || waived ? null : msg.en,
    blockingReasonAr: ok || waived ? null : msg.ar,
  })
  const checks: GateCheck[] =
    f.releaseMode === 'pay_at_release'
      ? [
          {
            key: FLEET_RELEASE_CHECK_KEYS.payment,
            ok: f.paid,
            blockingReason: f.paid ? null : m.paymentDue.en,
            blockingReasonAr: f.paid ? null : m.paymentDue.ar,
          },
        ]
      : [
          check(FLEET_RELEASE_CHECK_KEYS.credit, overLimit === 0, m.releaseOverLimit),
          check(FLEET_RELEASE_CHECK_KEYS.hold, !f.onHold, m.releaseOnHold),
          check(FLEET_RELEASE_CHECK_KEYS.overdue, f.overdueDays === null, m.releaseOverdue),
        ]
  return {
    checks,
    blocked: checks.some((c) => !c.ok),
    overLimitHalalas: overLimit,
    creditUsedAfterHalalas: after,
  }
}
