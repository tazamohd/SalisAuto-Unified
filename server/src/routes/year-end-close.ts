/** The year-end close — finance F2-08.
 *
 *   - POST /accounting/year-end-close   close a fiscal year    accounting:a
 *   - GET  /accounting/year-end-closes  the close register     accounting:v
 *
 *  ── What the close is ───────────────────────────────────────────────────
 *
 *  At a year end revenue and expense stop being balances and become a result.
 *  The close entry debits every revenue account by its movement over the year,
 *  credits every expense account by its, and carries the net to
 *  `3100 Retained Earnings`. The year's trading then ends at zero in the P&L
 *  accounts and sits in equity, which is where the following year's accountant
 *  looks for it. Nothing new writes to `journal_lines`: this posts through
 *  `postJournalEntry` like an invoice does.
 *
 *  **The client sends a year and nothing else.** Every figure the close posts
 *  is the server's own arithmetic over the posted ledger, from the same
 *  `accountLedger` the statements and the Loss Account read (§A10). A route
 *  that accepted an amount would let a year be closed at a number the ledger
 *  does not hold, and the entry would still balance.
 *
 *  ── The lock, and the one hole in it ────────────────────────────────────
 *
 *  A year is closable only when every one of its twelve months is locked, and
 *  the close is dated the last day of the year — so the close is, by
 *  definition, a posting into a locked month. That contradiction was in the
 *  first draft of the plan and is resolved by the owner's decision of
 *  2026-11-07: the posting gateway admits `source = 'year_end_close'` into a
 *  locked month, gated on `accounting:a` and on every month being locked.
 *  The condition is stated and enforced in exactly one place —
 *  `accounting/periods.ts`, at `assertPeriodOpen` — and this route does not
 *  re-implement it, test it or work around it. If that exemption were removed,
 *  this route would start failing with the lock's own refusal, which is the
 *  correct way for it to fail.
 *
 *  The close writes one audit row (`action: 'close'`) naming the exemption, so
 *  the one posting that entered a locked year is answerable from the log.
 *
 *  ── One close per year, and no un-close ─────────────────────────────────
 *
 *  `year_end_closes_org_year_idx` (`drizzle/0158`) is the rule, and a second
 *  attempt is a 409 from the database with the posting it had already written
 *  rolled back. `assertNoOverlappingClose` in the service adds the rule the index
 *  cannot express — a month belongs to one closed year only — which matters
 *  because the fiscal-year boundary is a setting and can move. There is no reopen path in this phase, and reversing a close
 *  through `POST /accounting/journal-entries/:id/reverse` is refused with its
 *  reason in `routes/ledger.ts`: the mirror would be dated today — a different
 *  fiscal year — and `reversal` is not a source the reports exclude, so the
 *  undone year's revenue would reappear as *next* year's trading. Whether a
 *  closed year may be reopened at all is `drizzle/0157`'s open question for the
 *  tax adviser, and nothing here assumes an answer.
 *
 *  ── Why a closed year still reports its trading ─────────────────────────
 *
 *  Owner decision 2. Once the close posts, a report that summed ledger lines by
 *  year would show net income 0 for every closed year — arithmetically true and
 *  useless. So three call sites exclude `year_end_close` lines from a period's
 *  trading figures: `accountLedger`'s movement and period debit/credit (it
 *  stays in `closing`, or `unclosedEarnings` would double-count against
 *  retained earnings), `ledgerSplits` in `modules/bi/bi-reports.service.ts`, and
 *  `GET /accounting/reports/net-income-by-year`. Each carries the reason.
 *
 *  Gated `accounting:a`, the authority that locks a period — not `:c`, which is
 *  data entry. The owner holds `a` and not `c` (the matrix grants owner `vax`),
 *  which is the right way round here: closing a year is an act of ledger
 *  authority.
 *
 *  The rules live in `modules/year-end-close/year-end-close.service.ts` and the
 *  queries in `year-end-close.repository.ts` beside it; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { yearEndCloseCreate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as yearEndClose from '../modules/year-end-close/year-end-close.service'

export interface YearEndCloseDeps {
  db: Database
}

const MODULE = 'accounting'

export function registerYearEndCloseRoutes(app: FastifyInstance, deps: YearEndCloseDeps): void {
  /* --------------------------------------------------------- close a year */
  app.post('/accounting/year-end-close', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'a')
    const parsed = yearEndCloseCreate.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid year-end close.', issue?.path.join('.') || undefined)
    }
    const input = parsed.data

    const body = await withTenant(deps.db, principal, (tx) =>
      yearEndClose.closeYear(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return body
  })

  /* ------------------------------------------------------- the register */
  app.get('/accounting/year-end-closes', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')

    return withTenant(deps.db, principal, (tx) => yearEndClose.register(tx, principal))
  })
}
