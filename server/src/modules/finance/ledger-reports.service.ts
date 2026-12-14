/** Ledger reports: the trial balance by period and the General Ledger
 *  (finance F1-09, F2) — the carried balance, the opening and closing
 *  figures, the grouping by account group, and the running balance.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the report. Queries live in
 *  `ledger-reports.repository.ts`; the route has already checked
 *  `accounting:v` and parsed the period. Money stays integer halalas, signed
 *  debit minus credit (`signedBalanceOf` in the contract).
 */
import {
  GENERAL_LEDGER_MAX_LINES,
  groupAtLevel,
  groupDepths,
  narrowestCoveringGroup,
  signedBalanceOf,
  type GeneralLedger,
  type TrialBalancePeriod,
  type TrialBalancePeriodAmounts,
  type TrialBalancePeriodGroup,
} from '@salis/contract'
import type { Principal, Tx } from '../../db/tenant'
import { notFound } from '../../http/errors'
import * as repo from './ledger-reports.repository'

const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v))

/** A branch-scoped viewer sees one branch's items; every other scope that
 *  holds `accounting:v` sees the organization's. */
const isBranchScoped = (principal: Principal): boolean =>
  principal.scope !== 'all' && principal.scope !== 'org' && principal.scope !== 'platform'

/* -------------------------------------------------- trial balance by period */

export async function trialBalanceByPeriod(
  tx: Tx,
  principal: Principal,
  period: { from: string | null; to: string | null; level: number },
): Promise<TrialBalancePeriod> {
  const { from, to, level } = period
  const branchScoped = isBranchScoped(principal)

  const accounts = await repo.periodAccounts(tx, principal.orgId, from, to)

  const groupRows = await repo.accountGroups(tx, principal.orgId)
  const nodes = groupRows.map((g) => ({
    id: g.id,
    parentId: g.parent_id,
    codePrefixStart: g.code_prefix_start,
    codePrefixEnd: g.code_prefix_end,
  }))
  const liveGroup = new Set(nodes.map((g) => g.id))
  const depths = groupDepths(nodes)

  const out: TrialBalancePeriod['accounts'] = []
  const groupTotals = new Map<string, TrialBalancePeriodAmounts & { accountCount: number }>()
  const totals: TrialBalancePeriodAmounts = { initialHalalas: 0, debitHalalas: 0, creditHalalas: 0, endHalalas: 0 }

  for (const a of accounts) {
    const carried = branchScoped ? 0 : signedBalanceOf(a.type, num(a.balance)) - num(a.all_net)
    const initial = carried + num(a.before_net)
    const debit = num(a.period_debit)
    const credit = num(a.period_credit)
    const end = initial + debit - credit
    /* Odoo hides an account with nothing to show. */
    if (initial === 0 && debit === 0 && credit === 0 && end === 0) continue

    const home =
      a.group_id && liveGroup.has(a.group_id) ? a.group_id : (narrowestCoveringGroup(nodes, a.code)?.id ?? null)
    const groupId = groupAtLevel(nodes, home, level)
    out.push({
      accountId: a.id,
      code: a.code,
      name: a.name,
      nameAr: a.name_ar,
      accountType: a.account_type,
      groupId,
      initialHalalas: initial,
      debitHalalas: debit,
      creditHalalas: credit,
      endHalalas: end,
    })
    totals.initialHalalas += initial
    totals.debitHalalas += debit
    totals.creditHalalas += credit
    totals.endHalalas += end
    if (groupId) {
      const g = groupTotals.get(groupId) ?? { initialHalalas: 0, debitHalalas: 0, creditHalalas: 0, endHalalas: 0, accountCount: 0 }
      g.initialHalalas += initial
      g.debitHalalas += debit
      g.creditHalalas += credit
      g.endHalalas += end
      g.accountCount += 1
      groupTotals.set(groupId, g)
    }
  }

  const groups: TrialBalancePeriodGroup[] = groupRows
    .filter((g) => groupTotals.has(g.id))
    .map((g) => ({
      groupId: g.id,
      codePrefixStart: g.code_prefix_start,
      codePrefixEnd: g.code_prefix_end,
      name: g.name,
      nameAr: g.name_ar,
      depth: depths.get(g.id) ?? 1,
      ...groupTotals.get(g.id)!,
    }))

  return {
    from,
    to,
    groupLevel: level,
    branchScoped,
    accounts: out,
    groups,
    totals,
    balanced: totals.debitHalalas === totals.creditHalalas && totals.endHalalas === 0,
  }
}

/* ----------------------------------------------------------- general ledger */

export async function generalLedger(
  tx: Tx,
  principal: Principal,
  period: { accountId: string; from: string | null; to: string | null },
): Promise<GeneralLedger> {
  const { from, to } = period
  const branchScoped = isBranchScoped(principal)

  const account = await repo.findAccount(tx, principal.orgId, period.accountId)
  if (!account) throw notFound('Account')

  const sums = await repo.accountSums(tx, account.id, from, to)

  const accountBalance = signedBalanceOf(account.type, num(account.balance))
  const carried = branchScoped ? 0 : accountBalance - num(sums?.all_net)
  const opening = carried + num(sums?.before_net)
  const debit = num(sums?.period_debit)
  const credit = num(sums?.period_credit)
  const lineCount = num(sums?.period_count)

  /* The running balance is a window over the whole period, so it is right
   * on every row even when the response is cut at the line cap. */
  const lines = await repo.ledgerLines(tx, account.id, from, to, GENERAL_LEDGER_MAX_LINES)

  return {
    account: {
      accountId: account.id,
      code: account.code,
      name: account.name,
      nameAr: account.name_ar,
      accountType: account.account_type,
    },
    from,
    to,
    branchScoped,
    openingHalalas: opening,
    debitHalalas: debit,
    creditHalalas: credit,
    closingHalalas: opening + debit - credit,
    accountBalanceHalalas: accountBalance,
    lineCount,
    truncated: lineCount > lines.length,
    lines: lines.map((l) => ({
      lineId: l.line_id,
      entryId: l.entry_id,
      entryCode: l.entry_code,
      date: l.entry_date,
      journalCode: l.journal_code,
      moveType: l.move_type,
      ref: l.ref,
      label: l.label,
      partnerId: l.partner_id,
      matchingNumber: l.matching_number,
      debitHalalas: num(l.debit),
      creditHalalas: num(l.credit),
      balanceHalalas: opening + num(l.running),
    })),
  }
}
