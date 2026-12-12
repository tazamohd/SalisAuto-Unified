/** Trial balance by period and the General Ledger (finance F1-09, F2).
 *
 *  Both read posted journal items (`journal_lines` of `journal_entries` whose
 *  `status` is `posted`) inside the viewer's RLS transaction, and both sum in
 *  SQL in integer halalas. Balances are signed, debit minus credit, as Odoo
 *  prints them (`signedBalanceOf` in the contract).
 *
 *  An account's balance before any of its posted items — a balance carried in
 *  with no lines, from a seed or an import — is `balance_halalas` (signed)
 *  minus the sum of every posted item on it. It is added to the initial
 *  balance, so the General Ledger's running balance over an unbounded period
 *  ends exactly on the account's own balance. It is an organization figure,
 *  so a branch-scoped viewer (who sees only their branch's items) gets the
 *  items alone and `branchScoped: true` says so.
 *
 *  Gated on `accounting:v`: a Billing role (finance F1-09, `financeRoleOf`)
 *  holds none and is refused, as it is on the journal entries. */
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeAny, z } from 'zod'
import {
  GENERAL_LEDGER_MAX_LINES,
  generalLedgerQuery,
  groupAtLevel,
  groupDepths,
  narrowestCoveringGroup,
  signedBalanceOf,
  trialBalancePeriodQuery,
  type GeneralLedger,
  type TrialBalancePeriod,
  type TrialBalancePeriodAmounts,
  type TrialBalancePeriodGroup,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { rows } from '../modules/finance/finance-statements.service'

export interface LedgerReportDeps {
  db: Database
}

function parseQuery<S extends ZodTypeAny>(schema: S, query: unknown): z.infer<S> {
  const parsed = schema.safeParse(query ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw badRequest(issue?.message ?? 'Invalid query.', issue?.path.join('.'))
  }
  return parsed.data
}

const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v))

/** A branch-scoped viewer sees one branch's items; every other scope that
 *  holds `accounting:v` sees the organization's. */
const isBranchScoped = (principal: Principal): boolean =>
  principal.scope !== 'all' && principal.scope !== 'org' && principal.scope !== 'platform'

/** Posted items of live entries. The FROM/WHERE shared by both reports. */
const POSTED_ITEMS = sql`
  journal_lines jl
  join journal_entries je on je.org_id = jl.org_id and je.id = jl.journal_entry_id
  where je.status = 'posted' and je.deleted_at is null and jl.deleted_at is null
`

export function registerLedgerReportRoutes(app: FastifyInstance, deps: LedgerReportDeps): void {
  /* --------------------------- GET /accounting/reports/trial-balance-by-period */
  app.get('/accounting/reports/trial-balance-by-period', async (request): Promise<TrialBalancePeriod> => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = parseQuery(trialBalancePeriodQuery, request.query)
    const from = query.from ?? null
    const to = query.to ?? null
    const level = query.groupLevel ?? 0
    const branchScoped = isBranchScoped(principal)

    return withTenant(deps.db, principal, async (tx) => {
      const accounts = await rows<{
        id: string
        code: string
        name: string
        name_ar: string | null
        account_type: string
        type: string
        group_id: string | null
        balance: number
        all_net: number
        before_net: number
        period_debit: number
        period_credit: number
      }>(tx, sql`
        with items as (
          select jl.account_id, je.entry_date, jl.debit_halalas as d, jl.credit_halalas as c
          from ${POSTED_ITEMS}
        )
        select a.id, a.code, a.name, a.name_ar, a.account_type, a.type, a.group_id,
               a.balance_halalas::bigint as balance,
               coalesce(sum(i.d - i.c), 0)::bigint as all_net,
               coalesce(sum(i.d - i.c) filter (where ${from}::date is not null and i.entry_date < ${from}::date), 0)::bigint as before_net,
               coalesce(sum(i.d) filter (where (${from}::date is null or i.entry_date >= ${from}::date)
                                          and (${to}::date is null or i.entry_date <= ${to}::date)), 0)::bigint as period_debit,
               coalesce(sum(i.c) filter (where (${from}::date is null or i.entry_date >= ${from}::date)
                                          and (${to}::date is null or i.entry_date <= ${to}::date)), 0)::bigint as period_credit
        from chart_of_accounts a
        left join items i on i.account_id = a.id
        where a.deleted_at is null and a.org_id = ${principal.orgId}
        group by a.id
        order by a.code, a.id
      `)

      const groupRows = await rows<{
        id: string
        parent_id: string | null
        code_prefix_start: string
        code_prefix_end: string
        name: string
        name_ar: string | null
      }>(tx, sql`
        select id, parent_id, code_prefix_start, code_prefix_end, name, name_ar
        from account_groups
        where deleted_at is null and org_id = ${principal.orgId}
        order by code_prefix_start, code_prefix_end, id
      `)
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
    })
  })

  /* ------------------------------------- GET /accounting/reports/general-ledger */
  app.get('/accounting/reports/general-ledger', async (request): Promise<GeneralLedger> => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = parseQuery(generalLedgerQuery, request.query)
    const from = query.from ?? null
    const to = query.to ?? null
    const branchScoped = isBranchScoped(principal)

    return withTenant(deps.db, principal, async (tx) => {
      const [account] = await rows<{
        id: string
        code: string
        name: string
        name_ar: string | null
        account_type: string
        type: string
        balance: number
      }>(tx, sql`
        select id, code, name, name_ar, account_type, type, balance_halalas::bigint as balance
        from chart_of_accounts
        where id = ${query.accountId} and deleted_at is null and org_id = ${principal.orgId}
        limit 1
      `)
      if (!account) throw notFound('Account')

      const [sums] = await rows<{
        all_net: number
        before_net: number
        period_debit: number
        period_credit: number
        period_count: number
      }>(tx, sql`
        select coalesce(sum(jl.debit_halalas - jl.credit_halalas), 0)::bigint as all_net,
               coalesce(sum(jl.debit_halalas - jl.credit_halalas)
                 filter (where ${from}::date is not null and je.entry_date < ${from}::date), 0)::bigint as before_net,
               coalesce(sum(jl.debit_halalas) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
                 and (${to}::date is null or je.entry_date <= ${to}::date)), 0)::bigint as period_debit,
               coalesce(sum(jl.credit_halalas) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
                 and (${to}::date is null or je.entry_date <= ${to}::date)), 0)::bigint as period_credit,
               (count(*) filter (where (${from}::date is null or je.entry_date >= ${from}::date)
                 and (${to}::date is null or je.entry_date <= ${to}::date)))::int as period_count
        from ${POSTED_ITEMS} and jl.account_id = ${account.id}
      `)

      const accountBalance = signedBalanceOf(account.type, num(account.balance))
      const carried = branchScoped ? 0 : accountBalance - num(sums?.all_net)
      const opening = carried + num(sums?.before_net)
      const debit = num(sums?.period_debit)
      const credit = num(sums?.period_credit)
      const lineCount = num(sums?.period_count)

      /* The running balance is a window over the whole period, so it is right
       * on every row even when the response is cut at the line cap. */
      const lines = await rows<{
        line_id: string
        entry_id: string
        entry_code: string
        entry_date: string
        journal_code: string | null
        move_type: string
        ref: string | null
        label: string | null
        partner_id: string | null
        matching_number: string | null
        debit: number
        credit: number
        running: number
      }>(tx, sql`
        select jl.id as line_id, je.id as entry_id, je.code as entry_code,
               to_char(je.entry_date, 'YYYY-MM-DD') as entry_date,
               aj.code as journal_code, je.move_type, je.ref,
               coalesce(jl.name, jl.narration, je.narration) as label,
               coalesce(jl.partner_id, je.partner_id) as partner_id,
               rs.matching_number,
               jl.debit_halalas::bigint as debit, jl.credit_halalas::bigint as credit,
               sum(jl.debit_halalas - jl.credit_halalas)
                 over (order by je.entry_date, je.code, jl.sort, jl.id rows unbounded preceding)::bigint as running
        from journal_lines jl
        join journal_entries je on je.org_id = jl.org_id and je.id = jl.journal_entry_id
        left join account_journals aj on aj.org_id = je.org_id and aj.id = je.journal_id
        left join journal_line_reconcile_state rs on rs.journal_line_id = jl.id
        where je.status = 'posted' and je.deleted_at is null and jl.deleted_at is null
          and jl.account_id = ${account.id}
          and (${from}::date is null or je.entry_date >= ${from}::date)
          and (${to}::date is null or je.entry_date <= ${to}::date)
        order by je.entry_date, je.code, jl.sort, jl.id
        limit ${GENERAL_LEDGER_MAX_LINES}
      `)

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
    })
  })
}
