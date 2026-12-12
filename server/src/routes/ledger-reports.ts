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
 *  holds none and is refused, as it is on the journal entries.
 *
 *  The rules live in `modules/finance/ledger-reports.service.ts` and the
 *  queries in `modules/finance/ledger-reports.repository.ts`; this file is the
 *  HTTP side. */
import type { FastifyInstance } from 'fastify'
import type { ZodTypeAny, z } from 'zod'
import {
  generalLedgerQuery,
  trialBalancePeriodQuery,
  type GeneralLedger,
  type TrialBalancePeriod,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as ledgerReports from '../modules/finance/ledger-reports.service'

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

export function registerLedgerReportRoutes(app: FastifyInstance, deps: LedgerReportDeps): void {
  /* --------------------------- GET /accounting/reports/trial-balance-by-period */
  app.get('/accounting/reports/trial-balance-by-period', async (request): Promise<TrialBalancePeriod> => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = parseQuery(trialBalancePeriodQuery, request.query)
    const from = query.from ?? null
    const to = query.to ?? null
    const level = query.groupLevel ?? 0

    return withTenant(deps.db, principal, (tx) =>
      ledgerReports.trialBalanceByPeriod(tx, principal, { from, to, level }),
    )
  })

  /* ------------------------------------- GET /accounting/reports/general-ledger */
  app.get('/accounting/reports/general-ledger', async (request): Promise<GeneralLedger> => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    const query = parseQuery(generalLedgerQuery, request.query)
    const from = query.from ?? null
    const to = query.to ?? null

    return withTenant(deps.db, principal, (tx) =>
      ledgerReports.generalLedger(tx, principal, { accountId: query.accountId, from, to }),
    )
  })
}
