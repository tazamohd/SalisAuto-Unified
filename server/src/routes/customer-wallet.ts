/** A customer's store credit, for staff (`drizzle/0192`).
 *
 *    GET  /customers/:id/wallet                                 payments:v
 *    POST /customers/:id/wallet/cash-out                        payments:c + invoices:e, approval ceiling, Idempotency-Key
 *    POST /customers/:id/wallet/movements/:movementId/reverse   payments:a, Idempotency-Key
 *    POST /customers/:id/wallet/freeze · /unfreeze              payments:a
 *
 *  Credit is granted and spent elsewhere: a credit-note refund and an invoice
 *  payment both take `Store credit` as their method (`routes/invoices.ts`). A
 *  pay-out needs the same two grants a credit-note refund does, because it is
 *  the same money leaving later. The customer's own read is
 *  `GET /customer-app/wallet`.
 *
 *  HTTP only: the rules live in `modules/customer-wallet/`.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { ZodType } from 'zod'
import { walletCashOutCreate, walletReason, type WalletStatus } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import * as wallet from '../modules/customer-wallet/customer-wallet.service'
import { assertNotImpersonating } from '../security/impersonation'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { idempotencyKeyOf, once } from './invoices'

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body ?? {})
  if (parsed.success) return parsed.data
  const issue = parsed.error.issues[0]
  throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
}

const customerOf = (request: FastifyRequest) => (request.params as { id: string }).id

export function registerCustomerWalletRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/customers/:id/wallet', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'v')
    return withTenant(deps.db, principal, (tx) => wallet.readWallet(tx, principal, customerOf(request)))
  })

  app.post('/customers/:id/wallet/cash-out', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'c')
    requirePermission(principal, 'invoices', 'e')
    assertNotImpersonating(principal, 'payments')
    const input = parse(walletCashOutCreate, request.body)
    const key = idempotencyKeyOf(request, 'Paying out store credit')
    const result = await withTenant(deps.db, principal, (tx) =>
      once(tx, request, { principal, endpoint: 'POST /customers/:id/wallet/cash-out', status: 201, key }, () =>
        wallet.cashOut(tx, principal, customerOf(request), input, metaOf(request)),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  app.post('/customers/:id/wallet/movements/:movementId/reverse', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'payments', 'a')
    assertNotImpersonating(principal, 'payments')
    const { reason } = parse(walletReason, request.body)
    const key = idempotencyKeyOf(request, 'Reversing a store credit pay-out')
    const { movementId } = request.params as { movementId: string }
    const result = await withTenant(deps.db, principal, (tx) =>
      once(tx, request, { principal, endpoint: 'POST /customers/:id/wallet/movements/:movementId/reverse', status: 201, key }, () =>
        wallet.reverseCashOut(tx, principal, customerOf(request), movementId, reason, metaOf(request)),
      ),
    )
    reply.code(result.status)
    return result.body
  })

  const statusRoute = (path: string, status: WalletStatus) =>
    app.post(path, async (request) => {
      const principal = principalOf(request)
      requirePermission(principal, 'payments', 'a')
      assertNotImpersonating(principal, 'payments')
      const { reason } = parse(walletReason, request.body)
      return withTenant(deps.db, principal, (tx) =>
        wallet.setWalletStatus(tx, principal, customerOf(request), status, reason, metaOf(request)),
      )
    })
  statusRoute('/customers/:id/wallet/freeze', 'frozen')
  statusRoute('/customers/:id/wallet/unfreeze', 'active')
}
