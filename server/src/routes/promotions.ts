/** Promotions and discount codes (MM-11 · N32): the catalogue an organization
 *  runs, and the two places a code may be used — an estimate and an invoice.
 *
 *  The money a code produces is not computed here. `quoteDiscountCode` in
 *  `@salis/contract/rules` owns the arithmetic, this file owns the reading and
 *  the locking, and the figure that ends up in `discount_halalas` is always the
 *  one those rules returned — a client never sends an amount for a code, because
 *  a client that can send an amount can send a wrong one.
 *
 *  ── Where the cap is enforced ──
 *
 *  Twice, deliberately. Under the row lock this route takes on the code, the cap
 *  is read and answered with a 409 before anything is written — that is the
 *  common case and the one that can explain itself ("that code has reached its
 *  limit"). Then the database guard `discount_code_redeem_guard()` re-checks the
 *  same cap under the same lock at the moment of insert, and is the thing that
 *  actually decides: two advisors applying the last remaining use of a code
 *  arrive here in either order, and whichever loses the guard race is translated
 *  by `capError` into the same 409 rather than a 500.
 *
 *  The route's check is an optimisation and an explanation. The guard is the
 *  enforcement point, exactly as the loyalty ledger's balance guard is
 *  (`loyalty.service.ledgerError`).
 *
 *  ── ZATCA ──
 *
 *  Nothing here touches the signed document. `discount_halalas` is the field the
 *  invoice header already carried, `ubl.ts` already renders it as a
 *  document-level `cac:AllowanceCharge` with VAT computed on the net
 *  (`total = subtotal + tax − discount`), and the hash chain and QR are taken
 *  over whatever document is issued. A code changes who chose the number, never
 *  the shape of the document. An invoice raised from an estimate that carried a
 *  code inherits `discount_halalas` the way it always has and inherits
 *  `discount_code_id` so the screen can still say which promotion it was; **no
 *  second redemption is consumed**, because the customer used the code once.
 *
 *  ── Permissions ──
 *
 *  Editing the catalogue is org configuration — `settings:e`, owner /
 *  superadmin / manager, the same module loyalty settings use — because a
 *  promotion is priced by the company, not by the advisor who happens to apply
 *  it. Reading it and applying it are the documents' own permissions:
 *  `estimates:c` on an estimate, `invoices:c` on an invoice.
 */
import type { FastifyInstance } from 'fastify'
import {
  discountCodeApplyBody,
  discountCodeCreate,
  discountCodeUpdate,
  discountCodeValidateBody,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { STAFF_TOOL_ONLY } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { parseBody } from './crm-loyalty-common'
import * as promotions from '../modules/promotions/promotions.service'
import { capError } from '../modules/promotions/promotions.service'

export interface PromotionsDeps {
  db: Database
}

/** The catalogue is read from both the estimate and the invoice side, so either
 *  grant opens it. `requirePermission` takes one module; this takes the pair,
 *  because an accountant who may not open estimates still has to be able to
 *  price an invoice.
 *
 *  A customer portal login is refused outright rather than left to the `r_self`
 *  policy, which would answer 200 with an empty list: a customer must not be
 *  able to read the running offers and share one. The code they may use is on
 *  their own document, which they read through the invoice. This is the same
 *  question `requireStaff` answers for the loyalty endpoints. */
function requireCatalogueRead(principal: Principal): void {
  if (principal.scope === 'self') throw forbidden(STAFF_TOOL_ONLY)
  if (hasPermission(principal, 'estimates', 'v') || hasPermission(principal, 'invoices', 'v')) return
  requirePermission(principal, 'estimates', 'v')
}

export function registerPromotionRoutes(app: FastifyInstance, deps: PromotionsDeps): void {
  /* --------------------------------------------------------- catalogue */
  app.get('/discount-codes', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    const rows = await withTenant(deps.db, principal, (tx) => promotions.catalogue(tx, principal))
    return { rows }
  })

  app.post('/discount-codes', async (request, reply) => {
    const principal = principalOf(request)
    /* Org configuration, so `settings:e` — owner, superadmin, manager — and not
     * a module an advisor holds. Pricing an offer is the company's decision. */
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(discountCodeCreate, request.body, 'Invalid discount code.')
    const row = await withTenant(deps.db, principal, (tx) =>
      promotions.createCode(tx, principal, input, metaOf(request)),
    )
    reply.code(201)
    return { row }
  })

  app.patch('/discount-codes/:id', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'settings', 'e')
    const { id } = request.params as { id: string }
    const row = await withTenant(deps.db, principal, (tx) =>
      promotions.updateCode(
        tx,
        principal,
        id,
        () => parseBody(discountCodeUpdate, request.body, 'Invalid discount code change.'),
        metaOf(request),
      ),
    )
    return { row }
  })

  /* --------------------------------------------------------- validate */
  /* Answers "what would this code do to a document worth this much?" and
   * consumes nothing. A customer testing three codes at the counter must not
   * burn three redemptions of any of them. */
  app.post('/discount-codes/validate', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    const input = parseBody(discountCodeValidateBody, request.body, 'Invalid discount code.')
    return withTenant(deps.db, principal, (tx) => promotions.previewCode(tx, principal, input))
  })

  /* ------------------------------------------------------- redemptions */
  app.get('/discount-codes/:id/redemptions', async (request) => {
    const principal = principalOf(request)
    requireCatalogueRead(principal)
    const { id } = request.params as { id: string }
    const rows = await withTenant(deps.db, principal, (tx) => promotions.redemptions(tx, principal, id))
    return { rows }
  })

  /* ------------------------------------------------------------ apply */
  app.post('/estimates/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const { id } = request.params as { id: string }
    const input = parseBody(discountCodeApplyBody, request.body, 'Invalid discount code.')
    try {
      const applied = await withTenant(deps.db, principal, (tx) =>
        promotions.applyCode(tx, principal, 'estimate', id, input.code, metaOf(request)),
      )
      return { estimateId: id, ...applied }
    } catch (error) {
      throw capError(error)
    }
  })

  app.delete('/estimates/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'estimates', 'c')
    const { id } = request.params as { id: string }
    try {
      const result = await withTenant(deps.db, principal, (tx) =>
        promotions.releaseCode(tx, principal, 'estimate', id, metaOf(request)),
      )
      return { estimateId: id, discountCodeId: null, discountHalalas: result.discountHalalas }
    } catch (error) {
      throw capError(error)
    }
  })

  app.post('/invoices/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { id } = request.params as { id: string }
    const input = parseBody(discountCodeApplyBody, request.body, 'Invalid discount code.')
    try {
      const applied = await withTenant(deps.db, principal, (tx) =>
        promotions.applyCode(tx, principal, 'invoice', id, input.code, metaOf(request)),
      )
      return { invoiceId: id, ...applied }
    } catch (error) {
      throw capError(error)
    }
  })

  app.delete('/invoices/:id/apply-discount-code', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'invoices', 'c')
    const { id } = request.params as { id: string }
    try {
      const result = await withTenant(deps.db, principal, (tx) =>
        promotions.releaseCode(tx, principal, 'invoice', id, metaOf(request)),
      )
      return { invoiceId: id, discountCodeId: null, discountHalalas: result.discountHalalas }
    } catch (error) {
      throw capError(error)
    }
  })
}
