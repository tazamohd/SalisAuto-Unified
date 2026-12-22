/** `GET` and `POST /accounting/opening-balances` — opening a pilot's books.
 *
 *  The two halves of one thing, which is why they share a file and a URL:
 *
 *  - **`GET`** answers whether this tenant can post at all (does the base chart
 *    exist?), what its opening entry said (if one was posted), and the trial
 *    balance that follows from the chart's own balances. That last figure is the
 *    one an operator reconciles their worksheet against: `differenceHalalas`
 *    zero means the two sides of the chart are equal.
 *  - **`POST`** provisions the base chart if it is missing, then posts **one**
 *    balanced opening journal entry through `postJournalEntry` — the same
 *    function every invoice, payment and goods receipt posts through, so the
 *    balance rule, the account-existence rule, the append-only rule on a posted
 *    entry and the header totals all apply unchanged.
 *
 *  **Why a bespoke route instead of the generic collection router.**
 *  `accounting/journal-entries` is read-only there: a create that took one column
 *  at a time could leave a header whose lines do not exist, and
 *  `journal_lines_balanced` (`drizzle/0031`) would abort the transaction at
 *  COMMIT with a database error rather than a sentence. Opening balances are the
 *  one manual entry a pilot needs, so they get a body shape that is the whole
 *  entry (`packages/contract/src/entities/opening-balance.ts`).
 *
 *  **One opening entry per tenant, ever.** Checked here and guaranteed by
 *  `journal_entries_opening_balance_uniq` (`drizzle/0139`): a second opening
 *  entry would double every balance it names and there is no screen that could
 *  tell the two apart afterwards. A later correction is a normal journal entry
 *  (or a reversing one), not a second opening.
 *
 *  **Who.** `accounting:c` — the create grant the module already carries — plus
 *  `admin:c`, because opening the books is an administrative act for the
 *  organization rather than a bookkeeping entry in a period: today that is the
 *  owner, who is the person a pilot workshop's books belong to. The `GET` needs
 *  only `accounting:v`. No cell of the RBAC matrix moves.
 *
 *  **What it deliberately does not do.** It does not invent a value for any
 *  account the caller left out: opening stock is a quantity (`parts.opening_stock`
 *  through the importer), and an inventory balance the operator did not state
 *  stays zero until they state it. It does not post a second entry to `3000` for
 *  a difference the caller's figures leave; a set of balances that does not add up
 *  is refused by the contract before this route runs. And it does not call
 *  ZATCA, a bank or any other provider: an opening balance is a bookkeeping fact,
 *  not a filing.
 *
 *  The rules live in `modules/opening-balances/opening-balances.service.ts` and
 *  the queries in `opening-balances.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { openingBalanceRequest } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as openingBalances from '../modules/opening-balances/opening-balances.service'
import type { RouteDeps } from './collections'

export function registerOpeningBalanceRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/accounting/opening-balances', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'v')
    return withTenant(deps.db, principal, (tx) => openingBalances.readState(tx, principal.orgId))
  })

  app.post('/accounting/opening-balances', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'accounting', 'c')
    /* The same double gate the CSV importer uses: a bookkeeping create grant is
     * not enough to open an organization's books. */
    requirePermission(principal, 'admin', 'c')

    const parsed = openingBalanceRequest.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid opening entry.', issue?.path.join('.'))
    }
    const body = parsed.data

    const state = await withTenant(deps.db, principal, (tx) =>
      openingBalances.openBooks(tx, principal, body, metaOf(request)),
    )

    reply.code(201)
    return state
  })
}
