/** Bank reconciliation: importing the bank side, ranking the matches, and the
 *  one write that records one.
 *
 *   - GET  /accounting/bank-accounts/summary  per-account figures  accounting:v
 *   - POST /bank-statements/import      a statement, as a CSV   accounting:c
 *   - POST /bank-statements/sync        a live feed → 503        accounting:c
 *   - GET  /bank-statements/match-queue unmatched + suggestions  accounting:v
 *   - POST /bank-statements/:id/match   record one match         accounting:e
 *
 *  The `bankStatements` collection is read-only through the generic router
 *  (registry.ts). These are the writes and the reads a page of rows cannot
 *  produce, and they live here because each is more than a column write.
 *
 *  This file is the HTTP layer only: it parses the request, checks the
 *  permission, opens the tenant transaction and shapes the reply. The rules —
 *  why matching posts nothing to the ledger, how a file is judged, how
 *  candidates are ranked — live in `modules/bank/bank.service.ts`, and every
 *  query in `modules/bank/bank.repository.ts`.
 *
 *  Reads need `accounting:v`. Recording a match needs `accounting:e`, as it
 *  has since the action existed. Importing needs `accounting:c`.
 *
 *  All of these are grants the **accountant** holds (`accounting: vcedax` in
 *  the generated matrix) and the **owner** does not (`vax`). That is deliberate
 *  and is not new: the owner has never been able to reconcile a line either,
 *  because `accounting:e` is the gate the action has always used. Bank
 *  reconciliation is bookkeeping, and no permission module id was added or
 *  moved for this phase — the RBAC matrix is generated and parity-tested.
 */
import type { FastifyInstance } from 'fastify'
import { IMPORT_MAX_CHARS, bankAccountSummary, bankStatementImportRequest, bankStatementMatch } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as bank from '../modules/bank/bank.service'
import { collectionByKey } from '../registry'
import { requirePermission } from '../security/permissions'
import { presentRow, type RouteDeps } from './collections'

const MODULE = 'accounting'

function statementDef() {
  const def = collectionByKey('bankStatements')
  if (!def) throw new Error('collection "bankStatements" is not registered')
  return def
}

export function registerBankRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ---------------------------------------------------------- the summary */

  /** `GET /accounting/bank-accounts/summary`
   *
   *  The per-account directory for `Bank Account Management` (F-154), summed
   *  in SQL over every statement line the caller's tenant holds — never a
   *  browser sum over a page of rows. Movement is signed in integer halalas
   *  (credits add, debits subtract); the reconciled and unreconciled halves
   *  are reported separately so a page can show both without deriving one
   *  from the other. No **available balance** is claimed: an imported
   *  statement has no verified opening balance, so the aggregate stops at
   *  net movement and names that boundary in the screen copy. */
  app.get('/accounting/bank-accounts/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    const summary = await withTenant(deps.db, principal, (tx) => bank.accountSummary(tx, principal.orgId))
    return bankAccountSummary.parse(summary)
  })

  /* ------------------------------------------------------------- import */

  /** `POST /bank-statements/import?dryRun=true`
   *
   *  The statement, as the bank exported it and the accountant remapped it.
   *  All-or-nothing: the file is judged first and a single bad row refuses the
   *  whole import (422) without writing a line.
   *
   *  `dryRun` validates and reports, writing nothing — which is how the screen
   *  shows what a file would do before it does it. A dry run needs only
   *  `accounting:v`, because it changes nothing and reading a file the user
   *  already has is not a write.
   *
   *  JSON-escaping can roughly double a CSV's length, so the body ceiling sits
   *  above the character limit the contract enforces on the CSV itself — the
   *  same reasoning as `routes/data-import.ts`.
   */
  app.post('/bank-statements/import', { bodyLimit: IMPORT_MAX_CHARS * 3 }, async (request, reply) => {
    const principal = principalOf(request)
    const dryRun = String((request.query as { dryRun?: string }).dryRun ?? 'false') === 'true'
    requirePermission(principal, MODULE, dryRun ? 'v' : 'c')

    const parsed = bankStatementImportRequest.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid import.', issue?.path.join('.'))
    }
    const fallbackAccount =
      parsed.data.bankAccount && parsed.data.bankAccount !== '' ? parsed.data.bankAccount : null

    const result = await withTenant(deps.db, principal, (tx) =>
      bank.importStatement(tx, principal, { csv: parsed.data.csv, fallbackAccount, dryRun }, metaOf(request)),
    )

    reply.code(result.status)
    return result.body
  })

  /* --------------------------------------------------------------- sync */

  /** `POST /bank-statements/sync` — a live bank feed.
   *
   *  There is no provider. The port raises `GovAccessNotConfigured` and this
   *  answers 503 with the message in both languages, so the screen can say
   *  "not connected — import the CSV instead" rather than "this failed".
   *  Register row **G-21**; open questions in `docs/gov-access/bank-feed.md`.
   */
  app.post('/bank-statements/sync', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'c')
    return bank.syncFeed()
  })

  /* -------------------------------------------------------- match queue */

  /** `GET /bank-statements/match-queue`
   *
   *  The unmatched lines, newest first, each with its ranked suggestions.
   *
   *  Every figure in `totals` is a server aggregate over **every** line in the
   *  caller's scope, not a sum of the page (§A10) — so the "still to
   *  reconcile" figure does not change when the page does. The suggestion
   *  counts are over the lines returned, and say so by name.
   */
  app.get('/bank-statements/match-queue', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'v')
    return withTenant(deps.db, principal, (tx) => bank.matchQueue(tx))
  })

  /* -------------------------------------------------------------- match */

  /** `POST /bank-statements/:id/match` — reconciles one line to one book entry
   *  (a receipt, a payment, or a posted journal entry). Idempotent: a line
   *  already matched comes back as it is. */
  app.post('/bank-statements/:id/match', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, MODULE, 'e')

    const parsed = bankStatementMatch.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid match.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const line = await withTenant(deps.db, principal, (tx) =>
      bank.matchLine(tx, principal, id, parsed.data, metaOf(request)),
    )
    return presentRow(statementDef(), principal, line as Record<string, unknown>)
  })
}
