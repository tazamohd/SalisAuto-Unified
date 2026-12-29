/** The ZATCA queue's restart-proof retry (WF13).
 *
 *  `ZatcaService` retries on a timer that lives in this process's memory, so
 *  a restart forgets it: an unsent document then waited until the next one
 *  was issued, and could pass ZATCA's 24-hour limit. This worker re-derives
 *  what is due from the database. It runs shortly after start and then every
 *  five minutes, finds the organizations with a due `pending` row, and calls
 *  the existing `ZatcaService.drain()` for each.
 *
 *  - **Discovery is cross-tenant; the work is not.** One short read under a
 *    `platform` principal lists org ids, as `jobs/stuck-jobs.ts` does.
 *    `drain()` opens its own transactions under that org's own principal.
 *  - **The most urgent organization goes first**, by its earliest deadline.
 *  - **One organization's failure does not stop the rest.**
 *  - **No job lease, on purpose.** `withJobLease` holds a transaction open for
 *    the length of the work, and this work is a network call. It is not
 *    needed either: `process()` claims each row with a compare-and-set before
 *    it sends it, so two API copies ticking together send a document once.
 *  - **Never two ticks at once in one process.** A tick slowed by an authority
 *    that does not answer outlives the interval; the next one is skipped.
 *
 *  `npm run zatca:drain` stays for running the same pass by hand. */
import { and, asc, eq, lte, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import type { Database } from '../db/client'
import { zatcaSubmissions } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import type { ZatcaService } from '../zatca/service'

export interface ZatcaDrainTiming {
  /** From start to the first pass. */
  firstRunMs: number
  /** Between passes after that. */
  everyMs: number
}

/** Long enough after start for the API to be answering, short enough that a
 *  restart costs a waiting document nothing. Five minutes is ample against
 *  the 24-hour window: the rows carry their own backoff. */
export const ZATCA_DRAIN_TIMING: ZatcaDrainTiming = { firstRunMs: 10_000, everyMs: 5 * 60 * 1000 }

/** Scope `platform`, admitted across tenants by `p_tenant`. Lists org ids
 *  only and never writes. */
const discoveryPrincipal: Principal = {
  userId: 'job-zatca-drain',
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'zatca queue discovery',
}

export interface ZatcaDrainDeps {
  db: Database
  zatca: ZatcaService
  log?: Pick<FastifyBaseLogger, 'info' | 'error'>
}

/** The organizations with a submission due now, earliest deadline first. */
async function organizationsWithDueRows(db: Database): Promise<string[]> {
  const rows = await withTenant(db, discoveryPrincipal, (tx) =>
    tx
      .select({ orgId: zatcaSubmissions.orgId })
      .from(zatcaSubmissions)
      .where(and(eq(zatcaSubmissions.status, 'pending'), lte(zatcaSubmissions.nextAttemptAt, sql`now()`)))
      .groupBy(zatcaSubmissions.orgId)
      .orderBy(asc(sql`min(${zatcaSubmissions.deadlineAt})`)),
  )
  return rows.map((row) => row.orgId)
}

export interface ZatcaDrainResult {
  tenants: number
  /** Submissions the authority answered for good. */
  settled: number
  /** Submissions left pending, with their next attempt on the row. */
  retried: number
  failures: number
}

/** One pass over every organization with something due. */
export async function runZatcaDrainTick(
  deps: ZatcaDrainDeps,
  stopped: () => boolean = () => false,
): Promise<ZatcaDrainResult> {
  const total: ZatcaDrainResult = { tenants: 0, settled: 0, retried: 0, failures: 0 }
  for (const orgId of await organizationsWithDueRows(deps.db)) {
    if (stopped()) break
    total.tenants += 1
    try {
      for (const { outcome } of await deps.zatca.drain(orgId)) {
        if (outcome === 'accepted' || outcome === 'rejected') total.settled += 1
        else if (outcome === 'retry') total.retried += 1
      }
    } catch (error) {
      total.failures += 1
      deps.log?.error({ err: error, orgId }, 'zatca drain failed for a tenant')
    }
  }
  if (total.tenants > 0) deps.log?.info({ zatcaDrain: total }, 'zatca drain pass')
  return total
}

export interface ZatcaDrainScheduler {
  /** Cancels the timers and waits for a pass in flight, so an answer already
   *  on its way is recorded before the pool closes. Close the `ZatcaService`
   *  first: that ends the pass after the submission it is on. */
  stop(): Promise<void>
}

/** Starts the worker, or returns null when ZATCA is off or not configured:
 *  there is then nothing to send with, and no timer is created. A mode that is
 *  on with a setting missing is said in the log, by name: documents may be
 *  waiting and nothing is sending them. */
export function startZatcaDrainScheduler(
  deps: ZatcaDrainDeps,
  timing: ZatcaDrainTiming = ZATCA_DRAIN_TIMING,
): ZatcaDrainScheduler | null {
  if (!deps.zatca.configured) {
    const { ZATCA_MODE: mode, zatcaMissing: missing } = deps.zatca.config
    if (mode !== 'off') deps.log?.error({ mode, missing }, 'zatca drain not started: ZATCA is not configured')
    return null
  }
  let stopped = false
  let running: Promise<void> | null = null
  const tick = (): void => {
    if (stopped || running) return
    running = runZatcaDrainTick(deps, () => stopped)
      .then(() => undefined)
      .catch((error: unknown) => {
        deps.log?.error({ err: error }, 'zatca drain pass crashed')
      })
      .finally(() => {
        running = null
      })
  }
  const first = setTimeout(tick, timing.firstRunMs)
  const every = setInterval(tick, timing.everyMs)
  first.unref?.()
  every.unref?.()
  return {
    async stop() {
      stopped = true
      clearTimeout(first)
      clearInterval(every)
      await running
    },
  }
}
