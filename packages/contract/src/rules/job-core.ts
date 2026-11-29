/** Job core rules (C1/C2), pure so the server and the screens share them and
 *  they are tested without a database. HANDOFF §4 rules 3–6 and PLAN §7 #06. */
import type {
  GateCheck,
  LineType,
  MoneyTotals,
  PayerDecision,
  PayerType,
  QcItemKey,
  ReleaseGateResult,
  VersionTotals,
} from '../entities/job-core'
import { QC_ITEM_KEYS } from '../entities/job-core'
import { computeInvoiceTotals, lineAmountHalalas, type LineInput } from './money'

/** What the totals and the billing read from a line. */
export interface VersionLineFacts {
  qty: number
  unitHalalas: number
  decision: PayerDecision
  approvedHalalas: number | null
  rework: boolean
}

function toMoneyTotals(lines: readonly LineInput[]): MoneyTotals {
  const t = computeInvoiceTotals(lines)
  return { subtotalHalalas: t.subtotalHalalas, vatHalalas: t.taxHalalas, totalHalalas: t.totalHalalas }
}

/** The lines that may be billed, as invoice inputs: approved lines as they
 *  stand, adjusted lines at the approved amount (one unit of it) but never
 *  above what the line asked for, and nothing for a rework, pending or
 *  rejected line. The server refuses an adjusted amount at or above the
 *  request; the cap here keeps the rule safe for any caller that does not. */
export function billableLineInputs<T extends VersionLineFacts>(lines: readonly T[]): { line: T; input: LineInput }[] {
  const out: { line: T; input: LineInput }[] = []
  for (const line of lines) {
    if (line.rework) continue
    if (line.decision === 'approved') out.push({ line, input: { qty: line.qty, unitPriceHalalas: line.unitHalalas } })
    else if (line.decision === 'adjusted' && line.approvedHalalas !== null) {
      const requested = lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitHalalas })
      out.push({ line, input: { qty: 1, unitPriceHalalas: Math.min(line.approvedHalalas, requested) } })
    }
  }
  return out
}

/** Requested and approved subtotal / VAT / total for one version.
 *  Rework lines contribute 0 to both; rejected and pending lines contribute 0
 *  to the approved side; an adjusted line contributes its approved amount,
 *  capped at what it asked for. */
export function computeVersionTotals(lines: readonly VersionLineFacts[]): VersionTotals {
  const requested = lines.filter((l) => !l.rework).map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitHalalas }))
  return {
    requested: toMoneyTotals(requested),
    approved: toMoneyTotals(billableLineInputs(lines).map((b) => b.input)),
  }
}

/** One line's requested value, `qty × unit`, rounded once. */
export function versionLineTotal(line: { qty: number; unitHalalas: number }): number {
  return lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitHalalas })
}

/** The legacy `kind` column for a job-core line type (paint is labour there). */
export function legacyKindFor(type: LineType): 'part' | 'labour' {
  return type === 'part' ? 'part' : 'labour'
}

/* ── QC ── */

/** True only when all six standard items were checked and all six passed. */
export function qcRoundPassed(items: Partial<Record<QcItemKey, { pass: boolean }>>): boolean {
  return QC_ITEM_KEYS.every((key) => items[key]?.pass === true)
}

/** The items the next round must check: always all six. A failed round does
 *  not narrow the next one to the failed items — any fail means a full
 *  re-check (HANDOFF §4 rule 4). */
export function qcItemsForNextRound(): readonly QcItemKey[] {
  return QC_ITEM_KEYS
}

/* ── auto-approval (PLAN §7 #06) ── */

/** A fleet's version auto-approves only when: the payer is a fleet, the
 *  version is not supplementary, the fleet set a limit (null = off), and the
 *  total including VAT is at or under it. */
export function shouldAutoApprove(args: {
  payerType: PayerType
  supplementary: boolean
  totalInclVatHalalas: number
  autoApprovalLimitHalalas: number | null
}): boolean {
  return (
    args.payerType === 'fleet' &&
    !args.supplementary &&
    args.autoApprovalLimitHalalas !== null &&
    args.totalInclVatHalalas <= args.autoApprovalLimitHalalas
  )
}

/* ── the release gate (HANDOFF §4 rule 3) ── */

export interface ReleaseGateFacts {
  /** Every line of the card's live (not superseded) versions. */
  lines: readonly { decision: PayerDecision; rework: boolean }[]
  /** The latest QC round, or null when none was recorded. */
  latestQcRound: { passed: boolean; roundNo: number } | null
  /** Part requests approved or requested but not issued yet. */
  partsOutstanding: number
  /** Issued part requests whose issued SKU is not the SKU asked for. */
  partsMismatched: number
  /** The payer's own checks (fleet hold, insurer authorisation…). */
  payerChecks?: readonly GateCheck[]
}

export const RELEASE_CHECK_KEYS = {
  linesDecided: 'lines_decided',
  qcPassed: 'qc_passed',
  partsIssued: 'parts_issued',
} as const

function check(key: string, ok: boolean, en: string, ar: string): GateCheck {
  return ok
    ? { key, ok, blockingReason: null, blockingReasonAr: null }
    : { key, ok, blockingReason: en, blockingReasonAr: ar }
}

/** Whether the car may be released, and every check that says so. A rejected
 *  line is decided (the work is not done); a pending one blocks. Rework lines
 *  never need a payer decision. */
export function releaseGate(facts: ReleaseGateFacts): ReleaseGateResult {
  const pending = facts.lines.filter((l) => !l.rework && l.decision === 'pending').length
  const qc = facts.latestQcRound
  const checks: GateCheck[] = [
    check(
      RELEASE_CHECK_KEYS.linesDecided,
      pending === 0,
      `${pending} estimate line(s) are still waiting on the payer's decision.`,
      `${pending} بند في التقدير ما زال بانتظار قرار الجهة الدافعة.`,
    ),
    check(
      RELEASE_CHECK_KEYS.qcPassed,
      qc !== null && qc.passed,
      qc === null
        ? 'No quality-control round is recorded. Release needs all six items passed.'
        : `Quality-control round ${qc.roundNo} did not pass 6/6. Rework, then re-check all six items.`,
      qc === null
        ? 'لم تُسجَّل جولة فحص جودة. التسليم يتطلب اجتياز البنود الستة.'
        : `جولة فحص الجودة رقم ${qc.roundNo} لم تجتز 6/6. أعد العمل ثم أعد فحص البنود الستة.`,
    ),
    check(
      RELEASE_CHECK_KEYS.partsIssued,
      facts.partsOutstanding === 0 && facts.partsMismatched === 0,
      facts.partsOutstanding > 0
        ? `${facts.partsOutstanding} part request(s) are not issued yet.`
        : `${facts.partsMismatched} issued part(s) do not match the part requested.`,
      facts.partsOutstanding > 0
        ? `${facts.partsOutstanding} طلب قطع لم يُصرف بعد.`
        : `${facts.partsMismatched} قطعة مصروفة لا تطابق القطعة المطلوبة.`,
    ),
    ...(facts.payerChecks ?? []),
  ]
  return { canRelease: checks.every((c) => c.ok), checks }
}
