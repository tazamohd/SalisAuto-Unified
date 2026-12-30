/** Receivables reports: aging on either side of the ledger, and one
 *  partner's ledger — which partner and which account it may be asked for.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). The arithmetic is in `accounting/aging.ts`; the lookups are in
 *  `receivables.repository.ts`. The route has already checked the
 *  `accounting` grant and parsed the query before any of this runs; the "why"
 *  is written at the top of `routes/receivables.ts`.
 */
import type { z } from 'zod'
import type { agingQuery, partnerLedgerQuery } from '@salis/contract'
import { aging, partnerLedger } from '../../accounting/aging'
import { orgDay } from '../../db/org-timezone'
import type { Tx } from '../../db/tenant'
import { badRequest, notFound } from '../../http/errors'
import * as repo from './receivables.repository'

/** The five buckets over every open document on one side, and the same five
 *  per counterparty, worst first. With no `asOf` it is taken on the
 *  organization's own day, the day the screens judge an invoice late by and
 *  the payables summary defaults to. */
export async function agingOnSide(
  tx: Tx,
  orgId: string,
  side: z.infer<typeof agingQuery>['side'],
  asOfDay?: string,
) {
  const asOf = asOfDay ?? (await orgDay(tx, orgId))
  const totals = await aging(tx, side, asOf)
  return { side, asOf, ...totals }
}

/** One partner's movement on the reconcilable accounts, with a running
 *  balance and a server-computed opening balance. */
export async function partnerLedgerFor(tx: Tx, query: z.infer<typeof partnerLedgerQuery>) {
  /* The partner is read inside the tenant transaction, so a partner id
   * from another organization is a 404 rather than an empty ledger — the
   * caller learns the id is wrong instead of reading it as "no
   * movement". */
  const partner = await repo.findLivePartner(tx, query.partnerId)
  if (!partner) throw notFound('That partner could not be found.')

  if (query.accountId) {
    const account = await repo.findLiveAccountReconcile(tx, query.accountId)
    if (!account) throw notFound('That account could not be found.')
    /* A non-reconcilable account carries no partner position: asking for
     * one would always answer "nothing", which reads as a settled partner
     * rather than as the wrong question. */
    if (!account.reconcile) {
      throw badRequest('That account is not reconcilable, so it carries no partner ledger.', 'accountId')
    }
  }

  const ledger = await partnerLedger(tx, {
    partnerId: query.partnerId,
    from: query.from,
    to: query.to,
    accountId: query.accountId,
  })
  return {
    partnerId: partner.id,
    partnerName: partner.name,
    from: query.from ?? null,
    to: query.to ?? null,
    ...ledger,
  }
}
