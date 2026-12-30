/** Reconciliation of card checkouts that were never heard from again: the
 *  customer closed the gateway's page, or a webhook was lost. Each stale
 *  `initiated` row is re-read from the gateway — paid is recorded, declined is
 *  closed, and one left unpaid past its expiry is closed as `expired`. The
 *  rules are `modules/payments/payments.service.ts`; this is the tick.
 *
 *  As `jobs/stuck-jobs.ts`: discovery is cross-tenant and read-only, the work
 *  runs under each organization's own principal, and the job's lease keeps one
 *  replica at it. The lease is a transaction holding only an advisory lock
 *  (`jobs/lease.ts`); no row transaction is open while the gateway is asked.
 *  A tick asks about a bounded batch per card account, and each row less often
 *  as it ages. */
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import type { WorkshopGateways } from '../integrations/payments'
import { orgsToReconcile, reconcileCheckouts, type PaymentsLedger } from '../modules/payments/payments.service'
import { withJobLease } from './lease'

export const CARD_RECONCILE_TICK_MS = 5 * 60 * 1000

/** Scope `platform`, admitted across tenants by `p_tenant`. Lists org ids only. */
const discoveryPrincipal: Principal = {
  userId: 'job-card-reconcile',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'card payment discovery',
}

export interface CardReconcileDeps {
  db: Database
  gateways: WorkshopGateways
  ledger: PaymentsLedger
  log?: Pick<FastifyBaseLogger, 'info' | 'error'>
}

export async function runCardReconcileTick(deps: CardReconcileDeps, now: Date = new Date()) {
  const total = { checked: 0, captured: 0, closed: 0, failures: 0 }
  /* The mock answers "paid" for any checkout it remembers and "failed" for one
   * it does not: nothing it says may settle or close anything on a timer. */
  const { gateways, db, ledger } = deps
  if (gateways.name === 'mock' || gateways.name === 'unconfigured') return total
  await withJobLease(deps.db, 'card-payment-reconcile', async () => {
    const orgIds = await withTenant(deps.db, discoveryPrincipal, (tx) => orgsToReconcile(tx, now, gateways.name))
    for (const orgId of orgIds) {
      try {
        /* Every account of the workshop, the closed ones too: each is asked
         * only about the payments opened with it. */
        for (const gateway of await gateways.allAccounts(orgId)) {
          const result = await reconcileCheckouts({ db, gateways, ledger }, orgId, gateway, now, (err, gatewayPaymentId) =>
            deps.log?.error({ err, orgId, gatewayPaymentId }, 'card payment reconciliation failed'),
          )
          total.checked += result.checked
          total.captured += result.captured
          total.closed += result.closed
          total.failures += result.failures
        }
      } catch (error) {
        total.failures += 1
        deps.log?.error({ err: error, orgId }, 'card payment reconciliation failed for a tenant')
      }
    }
  })
  return total
}

export function startCardReconcileScheduler(deps: CardReconcileDeps): { stop(): void } {
  const handle = setInterval(() => {
    void runCardReconcileTick(deps).catch((error) => {
      deps.log?.error({ err: error }, 'card reconciliation tick crashed')
    })
  }, CARD_RECONCILE_TICK_MS)
  handle.unref?.()
  return { stop: () => clearInterval(handle) }
}
