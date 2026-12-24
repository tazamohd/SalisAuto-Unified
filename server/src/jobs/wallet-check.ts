/** The daily store-credit check (`drizzle/0190`).
 *
 *  What customers are owed is kept in three places: each wallet's balance, the
 *  movements behind it, and the store-credit account in the ledger. They are
 *  written together, so they can only part through a bug or a hand edit. This
 *  compares them and, when they differ, tells the owner and the accountant. It
 *  changes nothing.
 *
 *  It ticks hourly, so a restart never costs a day, and an organization is
 *  told at most once a day (its last alert is in the audit trail). Discovery
 *  reads org ids across tenants; everything else runs in that tenant's own
 *  context, under the job's lease, and one tenant's failure does not stop the
 *  rest — the arrangement `jobs/stuck-jobs.ts` documents.
 */
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { systemPrincipal, withTenant, type Principal } from '../db/tenant'
import { findNewMismatch, orgsToCheck } from '../modules/customer-wallet/customer-wallet.service'
import { events, type FiledEvent, type Notifier } from '../notifications/events'
import { withJobLease } from './lease'

export const WALLET_CHECK_TICK_MS = 60 * 60 * 1000
const JOB = 'wallet-check'
const ACTOR_ID = 'job-wallet-check'

const discoveryPrincipal: Principal = {
  userId: ACTOR_ID,
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'store credit check discovery',
}

export interface WalletCheckDeps {
  db: Database
  notifier: Notifier
  log?: Pick<FastifyBaseLogger, 'info' | 'error'>
}

/** Checks one organization. True when it filed an alert. */
export async function checkWalletsForOrg(deps: WalletCheckDeps, orgId: string, now: Date = new Date()): Promise<boolean> {
  const principal = systemPrincipal(orgId, ACTOR_ID)
  const filed = await withTenant(deps.db, principal, async (tx): Promise<FiledEvent | null> => {
    const mismatch = await findNewMismatch(tx, principal, now)
    if (!mismatch) return null
    deps.log?.error({ orgId, ...mismatch }, 'store credit does not match the ledger')
    return deps.notifier.fileInTx(
      tx,
      { orgId, branchId: null, actorUserId: null },
      events.storeCreditMismatch(mismatch.accountCode),
    )
  })
  if (filed) await deps.notifier.deliver(filed)
  return filed !== null
}

export interface WalletCheckResult {
  tenants: number
  alerts: number
  failures: number
  leaseDenied?: boolean
}

export async function runWalletCheckTick(deps: WalletCheckDeps, now: Date = new Date()): Promise<WalletCheckResult> {
  const leased = await withJobLease(deps.db, JOB, async () => {
    const orgIds = await withTenant(deps.db, discoveryPrincipal, orgsToCheck)
    let alerts = 0
    let failures = 0
    for (const orgId of orgIds) {
      try {
        if (await checkWalletsForOrg(deps, orgId, now)) alerts += 1
      } catch (error) {
        failures += 1
        deps.log?.error({ err: error, orgId }, 'the store credit check failed for a tenant')
      }
    }
    return { tenants: orgIds.length, alerts, failures }
  })
  if (!leased.acquired) {
    deps.log?.info({ job: JOB }, 'store credit check skipped — another process holds the lease')
    return { tenants: 0, alerts: 0, failures: 0, leaseDenied: true }
  }
  return leased.result!
}

export interface WalletCheckScheduler {
  stop(): void
}

/** Starts the in-process tick; `stop()` is called from `onClose`. */
export function startWalletCheckScheduler(deps: WalletCheckDeps): WalletCheckScheduler {
  const handle = setInterval(() => {
    void runWalletCheckTick(deps).catch((error) => {
      deps.log?.error({ err: error }, 'the store credit check crashed')
    })
  }, WALLET_CHECK_TICK_MS)
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
