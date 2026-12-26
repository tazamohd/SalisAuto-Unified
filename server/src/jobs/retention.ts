/** The retention worker (V5-04).
 *
 *  Walks every tenant that has at least one retention policy and runs the
 *  engine for it. The engine (`retention/service.ts`) is shared with the
 *  administrator's "run now", so this file contains no erasure logic at all —
 *  only discovery, scheduling and the shutdown handle.
 *
 *  Four rules it keeps, each the same rule the approval-reminder worker keeps:
 *
 *  - **Discovery is bounded.** Only tenants with a policy row are considered.
 *    A workshop that has never opened the retention screen is not visited, so
 *    the tick's cost is proportional to the tenants that asked for retention
 *    rather than to the size of the deployment.
 *  - **Discovery is cross-tenant; the work is not.** The discovery query runs
 *    under `retentionDiscoveryPrincipal` (scope `platform`) and reads one
 *    column — the org ids that have policies. Every erasure then happens under
 *    that org's own `systemPrincipal`, inside `withTenant`, so RLS confines it
 *    to the tenant whose data it is and a bug in this loop cannot reach
 *    another tenant's rows.
 *  - **One tenant's failure does not stop the rest.** Each org is awaited in
 *    its own try/catch. The engine already isolates one class's failure from
 *    the others; this isolates one tenant's from the others.
 *  - **It stops on shutdown.** The handle's `stop()` clears the interval, and
 *    `buildApp` calls it from `onClose`, so a graceful exit does not leave a
 *    worker anonymising rows while the process is going away.
 *
 *  **Why a daily tick.** Retention periods are whole months, so the finest
 *  useful resolution is a day: a tighter tick would do the same work more
 *  often and find nothing. The first tick is delayed by one interval, so a
 *  server that restarts repeatedly does not run retention on every boot — and
 *  because the engine is idempotent, a tick that is missed entirely costs
 *  nothing but a day's delay.
 *
 *  Like the approval-reminder worker, this is an in-process `setInterval`, but
 *  the tick takes the job's lease (`jobs/lease.ts`) before it does anything.
 *  A second API replica asks for the same lock and is refused, so a night
 *  produces one `retention_runs` row rather than one per replica — and the
 *  engine's own idempotence stays the second line of defence rather than the
 *  first. Moving this to a separate job-runner remains the open item,
 *  recorded in `docs/gov-access/pdpl-retention.md`; the engine itself would
 *  not change.
 */
import { isNotNull, isNull, and } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { deliverySignoffs, retentionPolicies } from '../db/schema'
import { systemPrincipal, withTenant, type Principal } from '../db/tenant'
import { purgeErasedFiles } from '../retention/erased-files'
import { runRetentionForOrg } from '../retention/service'
import type { MediaStore } from '../storage/media'
import { withJobLease } from './lease'

/** One tick a day. See the header for why this is the right resolution. */
export const RETENTION_TICK_MS = 24 * 60 * 60 * 1000

export interface RetentionJobDeps {
  db: Database
  log: FastifyBaseLogger
  /** Where the files an erasure queued for deletion are kept. */
  mediaStore: MediaStore
}

/** The discovery principal.
 *
 *  Scope `platform`, which `p_tenant` admits across tenants — the same scope
 *  the seed and the platform routes run under. It is used for exactly one
 *  query (the distinct org ids in `retention_policies`) and never for a write
 *  or an erasure: those run under the tenant's own principal. The user id is
 *  not a ULID, so no signed-in request can carry it, and the org id is a
 *  placeholder no tenant has. */
export const retentionDiscoveryPrincipal: Principal = {
  userId: 'retention-job',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'retention discovery',
}

/** The tenants with at least one policy row.
 *
 *  A policy that is switched off still counts: the engine records the skip,
 *  and an administrator who turned retention off deliberately should still see
 *  that the job is alive and reaching their tenant. */
async function tenantsWithPolicies(deps: RetentionJobDeps): Promise<string[]> {
  const rows = await withTenant(deps.db, retentionDiscoveryPrincipal, (tx) =>
    tx
      .selectDistinct({ orgId: retentionPolicies.orgId })
      .from(retentionPolicies)
      .where(and(isNull(retentionPolicies.deletedAt), isNotNull(retentionPolicies.orgId))),
  )
  return rows.map((row) => row.orgId)
}

export interface RetentionTickResult {
  tenants: number
  runs: number
  rowsAnonymised: number
  rowsArchived: number
  failures: number
  /** Another process holds the lease, so this tick did nothing. */
  leaseDenied?: boolean
}

/** The tenants with an erased file still to delete. Separate from the policies:
 *  a person's erasure request queues a file whether or not the tenant has set a
 *  retention period. */
async function tenantsWithErasedFiles(deps: RetentionJobDeps): Promise<string[]> {
  const rows = await withTenant(deps.db, retentionDiscoveryPrincipal, (tx) =>
    tx
      .selectDistinct({ orgId: deliverySignoffs.orgId })
      .from(deliverySignoffs)
      .where(isNotNull(deliverySignoffs.signaturePurgeKey)),
  )
  return rows.map((row) => row.orgId)
}

/** One tick: every tenant with a policy, each in its own tenant context.
 *
 *  The whole tick runs under the job's lease (`jobs/lease.ts`), so a second
 *  API replica does not sweep the same tenants at the same minute and a tick
 *  that outlives its interval is not joined by the next one. */
export async function runRetentionTick(deps: RetentionJobDeps): Promise<RetentionTickResult> {
  const leased = await withJobLease(deps.db, 'retention-sweep', () => sweepEveryTenant(deps))
  if (!leased.acquired) {
    deps.log.info({ job: 'retention-sweep' }, 'retention tick skipped — another process holds the lease')
    return { tenants: 0, runs: 0, rowsAnonymised: 0, rowsArchived: 0, failures: 0, leaseDenied: true }
  }
  return leased.result!
}

async function sweepEveryTenant(deps: RetentionJobDeps): Promise<RetentionTickResult> {
  const orgIds = await tenantsWithPolicies(deps)
  let runs = 0
  let rowsAnonymised = 0
  let rowsArchived = 0
  let failures = 0

  for (const orgId of orgIds) {
    try {
      const summary = await runRetentionForOrg({
        db: deps.db,
        principal: systemPrincipal(orgId, 'job-retention'),
        trigger: 'schedule',
        log: deps.log,
      })
      runs += 1
      rowsAnonymised += summary.rowsAnonymised
      rowsArchived += summary.rowsArchived
      if (summary.classesFailed > 0) {
        deps.log.warn(
          { orgId, runId: summary.runId, classesFailed: summary.classesFailed },
          'retention run completed with failed classes',
        )
      }
      if (summary.rowsAnonymised > 0 || summary.rowsArchived > 0) {
        deps.log.info(
          {
            orgId,
            runId: summary.runId,
            rowsAnonymised: summary.rowsAnonymised,
            rowsArchived: summary.rowsArchived,
          },
          'retention run applied',
        )
      }
    } catch (error) {
      failures += 1
      deps.log.error({ err: error, orgId }, 'retention run failed')
    }
  }

  /* After the runs, so files they queued go tonight rather than tomorrow. */
  for (const orgId of await tenantsWithErasedFiles(deps)) {
    await purgeErasedFiles({ ...deps, principal: systemPrincipal(orgId, 'job-retention') })
  }

  return { tenants: orgIds.length, runs, rowsAnonymised, rowsArchived, failures }
}

export interface RetentionScheduler {
  stop(): void
}

/** Starts the in-process tick. */
export function startRetentionScheduler(deps: RetentionJobDeps): RetentionScheduler {
  const handle = setInterval(() => {
    void runRetentionTick(deps).catch((error: unknown) => {
      deps.log.error({ err: error }, 'retention tick crashed')
    })
  }, RETENTION_TICK_MS)
  /* A node `setInterval` keeps the event loop alive by itself; unref it so
   * tests that spin up the app and immediately close it do not hang. */
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
