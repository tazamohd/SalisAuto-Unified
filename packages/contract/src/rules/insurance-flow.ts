/** Insurance flow rules (C6), pure so the server, the screens and the tests
 *  agree: the coverage split, the insurer totals, the two invoices on release
 *  (insurer B2B, deductible B2C), the 24 h SLA, the repair-start checks, the
 *  claim stage and customer steps, the missing-photo suggestion, and the
 *  settlement figures. HANDOFF §6. */
import type {
  CoverageSplit,
  InsuranceClaimStage,
  InsuranceCustomerStep,
  InsuranceInvoicePaymentStatus,
  InsuranceSla,
  InsuranceSettlementKpis,
  InsurerTotals,
  MissingPhotoSuggestion,
} from '../entities/insurance-flow'
import {
  INSURANCE_CUSTOMER_STEPS,
  INSURANCE_FLOW_MESSAGES,
  INSURER_SLA_HOURS,
  MISSING_PHOTO_SUGGESTION_MESSAGE,
} from '../entities/insurance-flow'
import type { GateCheck } from '../entities/job-core'
import { creditFromGross } from './billing'
import { computeInvoiceTotals, type LineInput } from './money'

const HOUR_MS = 3_600_000
const DAY_MS = 86_400_000

function vatOn(netHalalas: number): number {
  return computeInvoiceTotals([{ qty: 1, unitPriceHalalas: netHalalas }]).taxHalalas
}

/* ── coverage and totals ── */

/** I1 coverage split: the policyholder's deductible (incl. VAT, capped at the
 *  total) and the insurer's share of a total incl. VAT. */
export function coverageSplitOf(totalInclVatHalalas: number, deductibleHalalas: number): CoverageSplit {
  const deductible = Math.min(Math.max(deductibleHalalas, 0), totalInclVatHalalas)
  return { totalHalalas: totalInclVatHalalas, deductibleHalalas: deductible, insurerShareHalalas: totalInclVatHalalas - deductible }
}

/** Whether a deductible can be invoiced to the halala: some net amount plus
 *  its 15% VAT reaches it exactly. The server refuses one that cannot. */
export function deductibleIsInvoiceable(deductibleHalalas: number): boolean {
  return deductibleHalalas === 0 || creditFromGross(deductibleHalalas) !== null
}

/** The policyholder's B2C deductible invoice figures before it is raised:
 *  the net that, with 15% VAT, reaches the deductible exactly. Null when the
 *  deductible is 0 or cannot be invoiced to the halala. */
export function deductibleInvoiceTotalsOf(deductibleHalalas: number): { subtotalHalalas: number; vatHalalas: number; totalHalalas: number } | null {
  if (deductibleHalalas <= 0) return null
  const net = creditFromGross(deductibleHalalas)
  return net ? { subtotalHalalas: net.netHalalas, vatHalalas: net.vatHalalas, totalHalalas: deductibleHalalas } : null
}

export interface InsuranceInvoiceSplit {
  /** The approved work, ex VAT, and its VAT on one invoice. */
  approved: { subtotalHalalas: number; vatHalalas: number; totalHalalas: number }
  /** The policyholder's B2C deductible invoice; null when the deductible is 0. */
  customer: { subtotalHalalas: number; vatHalalas: number; totalHalalas: number } | null
  /** The insurer's B2B invoice: the approved lines with the deductible's net
   *  as an invoice discount, VAT on the rest. Null when nothing is left. */
  insurer: { subtotalHalalas: number; discountHalalas: number; vatHalalas: number; totalHalalas: number } | null
}

/** The two invoices an insurance release raises. The deductible (incl. VAT)
 *  is capped at the approved total; its net comes off the insurer's invoice
 *  as a discount, so each invoice carries VAT on its own net. Null when the
 *  deductible cannot be invoiced to the halala. */
export function insuranceInvoiceSplit(
  approvedLines: readonly LineInput[],
  deductibleHalalas: number,
): InsuranceInvoiceSplit | null {
  const full = computeInvoiceTotals(approvedLines)
  const approved = { subtotalHalalas: full.subtotalHalalas, vatHalalas: full.taxHalalas, totalHalalas: full.totalHalalas }
  const gross = Math.min(Math.max(deductibleHalalas, 0), approved.totalHalalas)
  let customer: InsuranceInvoiceSplit['customer'] = null
  let customerNet = 0
  if (gross > 0) {
    const net = gross === approved.totalHalalas ? { netHalalas: approved.subtotalHalalas, vatHalalas: approved.vatHalalas } : creditFromGross(gross)
    if (net === null) return null
    customerNet = net.netHalalas
    customer = { subtotalHalalas: net.netHalalas, vatHalalas: net.vatHalalas, totalHalalas: gross }
  }
  const left = approved.subtotalHalalas - customerNet
  if (left <= 0) return { approved, customer, insurer: null }
  const ins = computeInvoiceTotals(approvedLines, customerNet)
  return {
    approved,
    customer,
    insurer: { subtotalHalalas: ins.subtotalHalalas, discountHalalas: ins.discountHalalas, vatHalalas: ins.taxHalalas, totalHalalas: ins.totalHalalas },
  }
}

/** I2 totals. `insurerPays` is the insurer invoice's total, i.e. approved
 *  subtotal + VAT − deductible; with VAT rounded per invoice it can differ
 *  from that formula by at most one halala, and the invoice wins. */
export function insurerTotalsOf(args: {
  requestedTotalHalalas: number
  approvedLines: readonly LineInput[]
  deductibleHalalas: number
}): InsurerTotals {
  const split = insuranceInvoiceSplit(args.approvedLines, args.deductibleHalalas)
  const full = computeInvoiceTotals(args.approvedLines)
  const deductible = Math.min(Math.max(args.deductibleHalalas, 0), full.totalHalalas)
  const insurerPays = split === null ? full.totalHalalas - deductible : (split.insurer?.totalHalalas ?? 0)
  return {
    requestedTotalHalalas: args.requestedTotalHalalas,
    approvedSubtotalHalalas: full.subtotalHalalas,
    approvedVatHalalas: vatOn(full.subtotalHalalas),
    approvedTotalHalalas: full.totalHalalas,
    deductibleHalalas: deductible,
    insurerPaysHalalas: insurerPays,
  }
}

/* ── SLA ── */

/** The insurer's 24 h from submission. Not submitted: no clock. */
export function insuranceSlaOf(submittedAt: string | null, now: Date | string = new Date()): InsuranceSla {
  if (submittedAt === null) return { submittedAt: null, dueAt: null, hoursLeft: null, breached: false }
  const due = Date.parse(submittedAt) + INSURER_SLA_HOURS * HOUR_MS
  const at = typeof now === 'string' ? Date.parse(now) : now.getTime()
  const left = due - at
  return {
    submittedAt,
    dueAt: new Date(due).toISOString(),
    hoursLeft: left > 0 ? Math.floor(left / HOUR_MS) : 0,
    breached: left <= 0,
  }
}

/* ── repair start ── */

export const INSURANCE_REPAIR_CHECK_KEYS = { authorization: 'insurer_authorization', deductible: 'deductible_paid' } as const

/** HANDOFF §6: repair starts only with the authorization issued AND the
 *  deductible paid (a zero deductible needs no payment). */
export function insuranceRepairChecks(f: { authorized: boolean; deductibleHalalas: number; deductiblePaid: boolean }): GateCheck[] {
  const m = INSURANCE_FLOW_MESSAGES
  const paid = f.deductibleHalalas === 0 || f.deductiblePaid
  return [
    {
      key: INSURANCE_REPAIR_CHECK_KEYS.authorization,
      ok: f.authorized,
      blockingReason: f.authorized ? null : m.authorizationMissing.en,
      blockingReasonAr: f.authorized ? null : m.authorizationMissing.ar,
    },
    {
      key: INSURANCE_REPAIR_CHECK_KEYS.deductible,
      ok: paid,
      blockingReason: paid ? null : m.deductibleUnpaid.en,
      blockingReasonAr: paid ? null : m.deductibleUnpaid.ar,
    },
  ]
}

/* ── stage and steps ── */

export interface ClaimProgressFacts {
  claimEntered: boolean
  hasLines: boolean
  submitted: boolean
  authorized: boolean
  deductiblePaid: boolean
  repairStarted: boolean
  qcPassed: boolean
  released: boolean
  invoiced: boolean
  settled: boolean
}

/** I1: the current stage (the first one not done). */
export function claimStageOf(f: ClaimProgressFacts): InsuranceClaimStage {
  if (f.settled) return 'settled'
  if (f.invoiced) return 'invoiced'
  if (f.qcPassed || f.released) return 'qc_release'
  if (f.authorized) return 'repair'
  if (f.submitted) return 'authorization'
  if (f.claimEntered && f.hasLines) return 'submit'
  if (f.claimEntered) return 'estimate'
  return 'intake'
}

/** I4: which of the six customer steps are done and which is current. */
export function customerStepsOf(f: ClaimProgressFacts & { checkedIn: boolean; collected: boolean }): {
  current: InsuranceCustomerStep
  done: Record<InsuranceCustomerStep, boolean>
} {
  const done: Record<InsuranceCustomerStep, boolean> = {
    checked_in: f.checkedIn,
    sent: f.submitted,
    approved: f.authorized,
    deductible: f.deductiblePaid,
    repair_qc: f.qcPassed,
    collect_rate: f.collected,
  }
  const current = INSURANCE_CUSTOMER_STEPS.find((s) => !done[s]) ?? 'collect_rate'
  return { current, done }
}

/* ── photos ── */

export function linesWithoutPhoto(lines: readonly { lineId: string; photoCount: number; rework?: boolean }[]): string[] {
  return lines.filter((l) => !l.rework && l.photoCount === 0).map((l) => l.lineId)
}

/** The I1 suggestion, or null when every line has a photo. Never applied. */
export function missingPhotoSuggestionOf(
  lines: readonly { lineId: string; photoCount: number; rework?: boolean }[],
): MissingPhotoSuggestion | null {
  const ids = linesWithoutPhoto(lines)
  if (ids.length === 0) return null
  return { label: 'اقتراح فقط · Suggestion only', lineIds: ids, message: { ...MISSING_PHOTO_SUGGESTION_MESSAGE } }
}

/* ── settlement (I3) ── */

export interface SettlementInvoiceFacts {
  totalHalalas: number
  receivedHalalas: number
  /** A short-pay recorded against the invoice (open or accepted). */
  shortPaidHalalas: number
  dueDate: string
}

function days(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/** An insurer invoice's I3 state and its day count (late, or left). */
export function settlementStatusOf(
  inv: SettlementInvoiceFacts,
  today: string,
): { status: InsuranceInvoicePaymentStatus; days: number } {
  if (inv.shortPaidHalalas > 0) return { status: 'short_paid', days: 0 }
  if (inv.receivedHalalas >= inv.totalHalalas) return { status: 'paid', days: 0 }
  const late = days(inv.dueDate, today)
  return late > 0 ? { status: 'overdue', days: late } : { status: 'within_terms', days: -late }
}

/** I3 KPIs. Outstanding = invoiced − received − short-paid; the oldest age is
 *  the most days past due among invoices still owed (0 if none is late). */
export function settlementKpisOf(
  invoices: readonly SettlementInvoiceFacts[],
  paymentCount: number,
  today: string,
): InsuranceSettlementKpis {
  let invoiced = 0
  let received = 0
  let short = 0
  let oldest: number | null = null
  for (const inv of invoices) {
    invoiced += inv.totalHalalas
    received += inv.receivedHalalas
    short += inv.shortPaidHalalas
    if (inv.totalHalalas - inv.receivedHalalas - inv.shortPaidHalalas > 0) {
      const late = Math.max(0, days(inv.dueDate, today))
      oldest = oldest === null ? late : Math.max(oldest, late)
    }
  }
  return {
    invoicedHalalas: invoiced,
    invoiceCount: invoices.length,
    receivedHalalas: received,
    paymentCount,
    shortPaidHalalas: short,
    outstandingHalalas: invoiced - received - short,
    oldestOutstandingDays: oldest,
  }
}
