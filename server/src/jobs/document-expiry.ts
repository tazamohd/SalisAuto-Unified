/** The daily expiry sweep (MM-02).
 *
 *  Once a day, every tenant that has documents in the system is swept: the
 *  documents are read, the lead times that have been reached are worked out,
 *  and the alerts that are due are raised — each one exactly once.
 *
 *  **Discovery is cross-tenant and runs under one narrow, named grant.** The
 *  `expiry-sweep-job` principal (scope `external`, this exact user id) may
 *  *read* `document_expiry_settings` and nothing else — a table holding an
 *  org id, a list of lead times and the date of the last sweep, and no
 *  personal data and no documents. It can write nothing. Every tenant is then
 *  swept under its own org's tenant context, where the documents are read and
 *  the alerts are written.
 *
 *  This is the arrangement `drizzle/0072` built for the approval link worker
 *  and `drizzle/0075` extended for it; `drizzle/0119` adds the same two
 *  policies for this job. The user id is not a ULID, so no signed-in request
 *  can carry it, and the org id is a placeholder no tenant has.
 *
 *  **A tenant registers itself.** The sweep can only find a tenant that has a
 *  row in `document_expiry_settings`, and that row is written by the tenant's
 *  own context the first time it uses the expiry feature. A tenant that has
 *  documents but has never opened the screen is registered by
 *  `server/scripts/expiry-sweep.ts`, which runs from cron and sweeps every
 *  tenant on the platform; this worker then keeps it up to date in between.
 *
 *  **Running it twice raises nothing.** The alerts carry a unique index, so a
 *  second sweep of the same tenant on the same day writes nothing and reports
 *  the alerts it skipped. `tests/document-expiry.test.ts` says so in a test
 *  rather than in a comment. The tick also takes the job's lease
 *  (`jobs/lease.ts`), so a second API replica does not sweep the same tenants
 *  at the same minute in the first place.
 */
import { and, isNull, or, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { documentExpirySettings } from '../db/schema'
import { orgDay } from '../db/org-timezone'
import { systemPrincipal, withTenant, type Principal } from '../db/tenant'
import { sweepExpiry, type ExpiryProvider } from '../expiry/engine'
import type { Notifier } from '../notifications/events'
import { withJobLease } from './lease'

/** The tick cadence. The sweep is a daily job, but the tick that runs it is
 *  hourly: a tenant that registers at 09:00 should not wait until tomorrow
 *  for its first sweep, and a tenant whose last sweep was yesterday should
 *  not be swept twice in one day. The "due today" check — the `last_swept_on`
 *  column — is what makes the cadence safe, so the interval can be short
 *  without the work being done twice. */
export const EXPIRY_SWEEP_TICK_MS = 60 * 60 * 1000

export interface ExpiryJobDeps {
  db: Database
  log: FastifyBaseLogger
  /** The inbox the alerts are filed to. Optional. */
  notifier?: Notifier
  /** The providers the engine sweeps. Defaults to the workshop documents. */
  providers?: readonly ExpiryProvider[]
}

/** The discovery principal. Scope `external` with this exact user id is what
 *  `drizzle/0119`'s `r_external` on `document_expiry_settings` admits for
 *  reads — and that table is the only one that admits it, so this context
 *  sees a list of tenants and nothing else. The user id is not a ULID, so no
 *  signed-in request can carry it. The org id is a placeholder no tenant has:
 *  every other table's `p_tenant` matches nothing under it. */
export const expiryDiscoveryPrincipal: Principal = {
  userId: 'expiry-sweep-job',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'customer',
  scope: 'external',
  name: 'expiry sweep discovery',
}

/** Today, as `YYYY-MM-DD` in UTC. The whole feature counts in calendar days,
 *  so the job and the engine must agree on which day it is — and they must
 *  agree on it being UTC, or a sweep that started at 23:30 UTC would write
 *  `last_swept_on` for a day the tenant has not had yet. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** Today on the organization's own calendar. */
export function tenantDay(db: Database, orgId: string, now: Date = new Date()): Promise<string> {
  return withTenant(db, systemPrincipal(orgId, 'job-document-expiry'), (tx) => orgDay(tx, orgId, now))
}

/** The tenants that are due a sweep: those that have registered, and that
 *  were not swept today. */
async function findDueTenants(
  deps: ExpiryJobDeps,
  today: string,
): Promise<{ orgId: string; lastSweptOn: string | null }[]> {
  return withTenant(deps.db, expiryDiscoveryPrincipal, async (tx) =>
    tx
      .select({ orgId: documentExpirySettings.orgId, lastSweptOn: documentExpirySettings.lastSweptOn })
      .from(documentExpirySettings)
      .where(
        and(
          isNull(documentExpirySettings.deletedAt),
          or(
            isNull(documentExpirySettings.lastSweptOn),
            sql`${documentExpirySettings.lastSweptOn} < ${today}`,
          ),
        ),
      ),
  )
}

/** The day after a `YYYY-MM-DD`: no organization's day is later than the one
 *  after the UTC day. */
const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

/** One tick: find the tenants that are due, and sweep each of them under its
 *  own tenant context.
 *
 *  A tenant that fails does not stop the others — one tenant's broken row
 *  must not stop every other workshop's alerts. The failure is logged and
 *  the tick carries on.
 *
 *  The whole tick runs under the job's lease (`jobs/lease.ts`), so a second
 *  API replica does not sweep the same tenants at the same minute.
 *
 *  Each tenant is swept for its own organization's calendar day. `today`, when
 *  given, is the day for all of them. */
export async function runExpirySweepTick(deps: ExpiryJobDeps, today?: string, now: Date = new Date()): Promise<{
  tenants: number
  raised: number
  skipped: number
  failed: number
  leaseDenied?: boolean
}> {
  const leased = await withJobLease(deps.db, 'expiry-sweep', () => sweepDueTenants(deps, today, now))
  if (!leased.acquired) {
    deps.log.info({ job: 'expiry-sweep' }, 'expiry sweep skipped — another process holds the lease')
    return { tenants: 0, raised: 0, skipped: 0, failed: 0, leaseDenied: true }
  }
  return leased.result!
}

async function sweepDueTenants(
  deps: ExpiryJobDeps,
  given: string | undefined,
  now: Date,
): Promise<{ tenants: number; raised: number; skipped: number; failed: number }> {
  const found = await findDueTenants(deps, given ?? dayAfter(todayIso(now)))
  let tenants = 0
  let raised = 0
  let skipped = 0
  let failed = 0

  for (const tenant of found) {
    try {
      const today = given ?? (await tenantDay(deps.db, tenant.orgId, now))
      if (tenant.lastSweptOn && tenant.lastSweptOn >= today) continue
      tenants += 1
      const result = await sweepExpiry(
        { db: deps.db, notifier: deps.notifier, providers: deps.providers },
        { orgId: tenant.orgId, today },
      )
      raised += result.raised
      skipped += result.skipped
      deps.log.info(
        { orgId: tenant.orgId, items: result.items, raised: result.raised, skipped: result.skipped },
        'expiry sweep done',
      )
    } catch (error) {
      failed += 1
      deps.log.error({ err: error, orgId: tenant.orgId }, 'expiry sweep failed')
    }
  }

  return { tenants, raised, skipped, failed }
}

export interface ExpiryScheduler {
  stop(): void
}

/** Starts the in-process tick. Returns a handle whose `stop()` clears the
 *  interval — called from `app.addHook('onClose')` so a server shutdown does
 *  not leave the worker running. */
export function startExpiryScheduler(deps: ExpiryJobDeps): ExpiryScheduler {
  const handle = setInterval(() => {
    void runExpirySweepTick(deps).catch((error) => {
      deps.log.error({ err: error }, 'expiry sweep tick crashed')
    })
  }, EXPIRY_SWEEP_TICK_MS)
  /* A node `setInterval` keeps the event loop alive by itself; unref it so
   * tests that spin up the app and immediately close it do not hang. */
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
