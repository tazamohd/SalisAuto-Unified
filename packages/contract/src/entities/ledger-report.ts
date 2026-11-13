/** Trial balance by period and the General Ledger (finance F1-09, F2).
 *
 *  Odoo's two core accounting reports. The trial balance shows, per account,
 *  the balance before the period (initial), the period's debits and credits,
 *  and the balance at its end; grouped by account group at a chosen level of
 *  the group tree. The General Ledger lists one account's posted journal items
 *  in date order with a running balance that starts on the account's balance
 *  before the period and ends on its balance at the period's end.
 *
 *  Every balance here is **signed, debit minus credit**, as Odoo prints it: a
 *  credit-natured account (a payable, revenue) shows a negative balance.
 *  `chart_of_accounts.balance_halalas` keeps a positive natural balance, so the
 *  server converts it once with `signedBalanceOf`.
 *
 *  Opening balances that were never posted as journal items (an account
 *  carried into SALIS with a balance and no lines: a demo seed, an import)
 *  are the difference between the account's balance and the sum of its posted
 *  items. They sit in the initial balance, so the running balance of an
 *  unbounded ledger always ends on the account's own balance.
 *
 *  Money is integer halalas. */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'
import type { AccountClass } from './account'

const id = z.string().min(1).max(26)

/** The deepest group level a report may ask for. Odoo charts nest three or
 *  four levels; eight is room to spare without letting a query walk forever. */
export const MAX_GROUP_LEVEL = 8

function orderedRange<T extends { from?: string; to?: string }>(value: T, ctx: z.RefinementCtx): void {
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['to'], message: '"to" must not be before "from"' })
  }
}

/** `GET /accounting/reports/trial-balance-by-period` query. `groupLevel` 0 (or
 *  absent) lists accounts only; 1 groups them under their top-level group,
 *  2 under the group one level down, and so on. */
export const trialBalancePeriodQuery = z
  .object({
    from: isoDate.optional(),
    to: isoDate.optional(),
    groupLevel: z.coerce.number().int().min(0).max(MAX_GROUP_LEVEL).optional(),
  })
  .superRefine(orderedRange)
export type TrialBalancePeriodQuery = z.infer<typeof trialBalancePeriodQuery>

export const trialBalancePeriodAmounts = z.object({
  initialHalalas: z.number().int(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  endHalalas: z.number().int(),
})
export type TrialBalancePeriodAmounts = z.infer<typeof trialBalancePeriodAmounts>

export const trialBalancePeriodAccount = trialBalancePeriodAmounts.extend({
  accountId: id,
  code: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  accountType: z.string(),
  /** The group this account is shown under at the requested level; null when
   *  no group covers it or no level was asked for. */
  groupId: id.nullable(),
})
export type TrialBalancePeriodAccount = z.infer<typeof trialBalancePeriodAccount>

export const trialBalancePeriodGroup = trialBalancePeriodAmounts.extend({
  groupId: id,
  codePrefixStart: z.string(),
  codePrefixEnd: z.string(),
  name: z.string(),
  nameAr: z.string().nullable(),
  /** 1 for a top-level group. */
  depth: z.number().int().min(1),
  accountCount: z.number().int().min(0),
})
export type TrialBalancePeriodGroup = z.infer<typeof trialBalancePeriodGroup>

export const trialBalancePeriod = z.object({
  from: isoDate.nullable(),
  to: isoDate.nullable(),
  groupLevel: z.number().int().min(0),
  /** The viewer's data scope is one branch, so the figures are that branch's
   *  journal items only and no carried-in balance is added (it is an
   *  organization figure). */
  branchScoped: z.boolean(),
  accounts: z.array(trialBalancePeriodAccount),
  groups: z.array(trialBalancePeriodGroup),
  totals: trialBalancePeriodAmounts,
  /** The period's debits equal its credits, and the end balances net to zero. */
  balanced: z.boolean(),
})
export type TrialBalancePeriod = z.infer<typeof trialBalancePeriod>

/** `GET /accounting/reports/general-ledger` query. */
export const generalLedgerQuery = z
  .object({
    accountId: id,
    from: isoDate.optional(),
    to: isoDate.optional(),
  })
  .superRefine(orderedRange)
export type GeneralLedgerQuery = z.infer<typeof generalLedgerQuery>

/** The most journal items one General Ledger response carries. The opening
 *  and closing balances are computed over every item regardless. */
export const GENERAL_LEDGER_MAX_LINES = 5000

export const generalLedgerLine = z.object({
  lineId: id,
  entryId: id,
  entryCode: z.string(),
  date: isoDate,
  journalCode: z.string().nullable(),
  moveType: z.string(),
  ref: z.string().nullable(),
  /** The item's label, else the entry's narration. Data, not translated. */
  label: z.string().nullable(),
  partnerId: z.string().nullable(),
  matchingNumber: z.string().nullable(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  /** The running balance after this item, signed. */
  balanceHalalas: z.number().int(),
})
export type GeneralLedgerLine = z.infer<typeof generalLedgerLine>

export const generalLedger = z.object({
  account: z.object({
    accountId: id,
    code: z.string(),
    name: z.string(),
    nameAr: z.string().nullable(),
    accountType: z.string(),
  }),
  from: isoDate.nullable(),
  to: isoDate.nullable(),
  openingHalalas: z.number().int(),
  debitHalalas: halalas,
  creditHalalas: halalas,
  closingHalalas: z.number().int(),
  /** The account's current balance, signed. Equal to `closingHalalas` when no
   *  `to` bound is given. */
  accountBalanceHalalas: z.number().int(),
  /** The viewer's data scope is one branch, so the figures are that branch's
   *  journal items only and no carried-in balance is added (it is an
   *  organization figure). */
  branchScoped: z.boolean(),
  lineCount: z.number().int().min(0),
  truncated: z.boolean(),
  lines: z.array(generalLedgerLine),
})
export type GeneralLedger = z.infer<typeof generalLedger>

/** The signed (debit − credit) form of a natural balance: debit-natured
 *  classes keep their sign, credit-natured classes flip it. */
export function signedBalanceOf(accountClass: AccountClass | string, naturalHalalas: number): number {
  return accountClass === 'Assets' || accountClass === 'Expense' ? naturalHalalas : -naturalHalalas
}

/** Running balance over items already in ledger order. */
export function withRunningBalance<T extends { debitHalalas: number; creditHalalas: number }>(
  openingHalalas: number,
  lines: readonly T[],
): (T & { balanceHalalas: number })[] {
  let running = openingHalalas
  return lines.map((line) => {
    running += line.debitHalalas - line.creditHalalas
    return { ...line, balanceHalalas: running }
  })
}

export interface GroupNode {
  id: string
  parentId: string | null
}

/** Depth of every group in a forest (1 = top level). A parent id that names no
 *  live group makes the group top level; a cycle is cut where it closes. */
export function groupDepths(groups: readonly GroupNode[]): Map<string, number> {
  const byId = new Map(groups.map((g) => [g.id, g]))
  const depths = new Map<string, number>()
  const depthOf = (gid: string, seen: Set<string>): number => {
    const known = depths.get(gid)
    if (known !== undefined) return known
    const node = byId.get(gid)
    if (!node) return 0
    const parent = node.parentId
    const depth = parent && byId.has(parent) && !seen.has(parent) ? depthOf(parent, new Set(seen).add(gid)) + 1 : 1
    depths.set(gid, depth)
    return depth
  }
  for (const g of groups) depthOf(g.id, new Set([g.id]))
  return depths
}

/** The ancestor of `groupId` (itself included) at `level`, or the deepest
 *  ancestor above it when the chain is shallower than `level`. Null for no
 *  group or level 0. */
export function groupAtLevel(groups: readonly GroupNode[], groupId: string | null, level: number): string | null {
  if (!groupId || level <= 0) return null
  const byId = new Map(groups.map((g) => [g.id, g]))
  if (!byId.has(groupId)) return null
  const chain: string[] = []
  const seen = new Set<string>()
  let cursor: string | null = groupId
  while (cursor && byId.has(cursor) && !seen.has(cursor)) {
    seen.add(cursor)
    chain.unshift(cursor)
    cursor = byId.get(cursor)!.parentId
  }
  return chain[Math.min(level, chain.length) - 1] ?? null
}
