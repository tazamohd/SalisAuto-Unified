/** Commission arithmetic, shared client↔server so the accrual route, the
 *  reversal route and their tests agree by construction.
 *
 *  Money is integer halalas throughout. A percentage rule carries `rateBps`
 *  (basis points), so 10 % is `1000`; a fixed rule carries `fixedHalalas`.
 *  The three bases are:
 *
 *   - `labour` — the sum of `qty × unitPriceHalalas` over labour lines;
 *   - `parts`  — the same over part lines;
 *   - `total`  — the invoice's net of discount, before VAT (`subtotal −
 *     discount`), i.e. the revenue the workshop recognises, never the VAT it
 *     collects on the authority's behalf.
 *
 *  A rule's `scope` narrows which invoices it applies to; `earnerRole` names
 *  who earns (the server resolves that to an employee). Reversal is proportional
 *  to the credited base, so a run of partial credit notes telescopes to zero
 *  exactly as the credit-note money rules do.
 */
import {
  lineAmountHalalas,
  roundHalfUp,
} from './money'

export type CommissionEarnerRole = 'technician' | 'advisor'
export type CommissionScope = 'role' | 'service' | 'canned_job'
export type CommissionType = 'percentage' | 'fixed'
export type CommissionBase = 'labour' | 'parts' | 'total'
export type CommissionTrigger = 'delivered' | 'paid'

export interface CommissionLineInput {
  qty: number
  unitPriceHalalas: number
  kind: 'part' | 'labour' | 'fee'
  cannedJobId?: string | null
}

export interface CommissionInvoiceContext {
  subtotalHalalas: number
  discountHalalas: number
  totalHalalas: number
  jobService?: string | null
  lines: readonly CommissionLineInput[]
}

export interface CommissionRuleInput {
  earnerRole: CommissionEarnerRole
  scope: CommissionScope
  service?: string | null
  cannedJobId?: string | null
  employeeId?: string | null
  type: CommissionType
  rateBps?: number | null
  fixedHalalas?: number | null
  base: CommissionBase
  trigger: CommissionTrigger
  active?: boolean
}

export interface CommissionAccrual {
  matches: boolean
  baseKind: CommissionBase
  baseAmountHalalas: number
  amountHalalas: number
}

/** The gross value of the invoice lines of one `kind`, before discount and tax.
 *  Used for the `labour` and `parts` bases. */
export function lineKindTotalHalalas(
  lines: readonly CommissionLineInput[],
  kind: 'part' | 'labour' | 'fee',
): number {
  let total = 0
  for (const line of lines) {
    if (line.kind === kind) total += lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })
  }
  return total
}

/** The value a rule's `base` reads from the invoice context. `total` is net of
 *  discount and excludes VAT, so a commission never pays on collected tax. */
export function commissionBaseHalalas(
  ctx: CommissionInvoiceContext,
  base: CommissionBase,
): number {
  if (base === 'labour') return lineKindTotalHalalas(ctx.lines, 'labour')
  if (base === 'parts') return lineKindTotalHalalas(ctx.lines, 'part')
  return Math.max(0, ctx.subtotalHalalas - ctx.discountHalalas)
}

/** Whether a rule qualifies for an invoice, before any employee is resolved. */
export function ruleMatches(rule: CommissionRuleInput, ctx: CommissionInvoiceContext): boolean {
  if (rule.active === false) return false
  if (rule.scope === 'role') return true
  if (rule.scope === 'service') {
    return rule.service != null && rule.service === ctx.jobService
  }
  if (rule.scope === 'canned_job') {
    return rule.cannedJobId != null && ctx.lines.some((line) => line.cannedJobId === rule.cannedJobId)
  }
  return false
}

/** The commission a rule earns on a base amount. Non-negative; a percentage of
 *  zero is zero, and a fixed rule returns its fixed amount whatever the base. */
export function commissionAmountHalalas(
  rule: CommissionRuleInput,
  baseAmountHalalas: number,
): number {
  if (rule.type === 'fixed') return rule.fixedHalalas ?? 0
  const bps = rule.rateBps ?? 0
  if (bps <= 0 || baseAmountHalalas <= 0) return 0
  return roundHalfUp((baseAmountHalalas * bps) / 10_000)
}

/** A rule applied to an invoice: does it match, on which base, and how much? */
export function computeCommission(rule: CommissionRuleInput, ctx: CommissionInvoiceContext): CommissionAccrual {
  const matches = ruleMatches(rule, ctx)
  const baseKind = rule.base
  const baseAmountHalalas = commissionBaseHalalas(ctx, baseKind)
  const amountHalalas = matches ? commissionAmountHalalas(rule, baseAmountHalalas) : 0
  return { matches, baseKind, baseAmountHalalas, amountHalalas }
}

/** The amount to reverse from one accrued commission line when a credit note
 *  credits `reversedBaseHalalas` of the line's own base. Proportional, half-up,
 *  and never larger than the original accrual, so rounding cannot invent pay.
 *
 *  `invoiceFullyCredited` exists for the one case a proportion cannot express.
 *  A fixed-amount rule pays its amount whatever the base, so an accrual can
 *  sit on a base of zero — a labour-based fixed rule on a parts-only invoice.
 *  Its credited base is then zero too, which is indistinguishable from "nothing
 *  was credited" from the ratio alone, and the employee kept commission on a
 *  cancelled invoice. The caller knows which it is, so it says. */
export function commissionReversalHalalas(
  accrued: { baseKind: CommissionBase; baseAmountHalalas: number; amountHalalas: number },
  reversedBaseHalalas: number,
  opts: { invoiceFullyCredited?: boolean } = {},
): number {
  if (accrued.amountHalalas <= 0) return 0
  // No proportion of a zero base is meaningful, so the whole accrual is the
  // only honest answer when the invoice is gone, and standing pat is the only
  // honest answer when it is not.
  if (accrued.baseAmountHalalas <= 0) {
    return opts.invoiceFullyCredited ? accrued.amountHalalas : 0
  }
  if (reversedBaseHalalas <= 0) return 0
  const reversed = roundHalfUp((accrued.amountHalalas * reversedBaseHalalas) / accrued.baseAmountHalalas)
  return Math.min(Math.max(0, reversed), accrued.amountHalalas)
}

/** The net commission of a set of lines: accruals are positive, reversals
 *  negative. This is what feeds a payroll line's allowances for a period. */
export function netCommissionHalalas(
  lines: readonly { amountHalalas: number }[],
): number {
  return lines.reduce((sum, line) => sum + line.amountHalalas, 0)
}
