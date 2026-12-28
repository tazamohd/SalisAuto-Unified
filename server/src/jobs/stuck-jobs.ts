/** Stuck-job escalation (MVP fix list item 8).
 *
 *  A job card that sits at one stage past the garage's threshold is *stuck*.
 *  Two things follow from that, and both live here so they cannot disagree:
 *
 *  - **The list.** `GET /workshop/stuck-jobs` (`routes/workshop-floor.ts`)
 *    reads every live card at a stage that can be stuck and returns those past
 *    their threshold, longest overdue first, under the caller's RLS.
 *  - **The escalation.** Once per stay at a stage, managers, the owner and the
 *    advisors are told (`events.jobStuck`), and the card records when
 *    (`stage_escalated_at`, 0186). `moveJobStage` clears that column on every
 *    move, so a card that goes back from QC to repair and sticks there again
 *    is escalated again — and a card that sits still is told about once, not
 *    once per tick.
 *
 *  The thresholds are the garage's (`workshop.stuck*Minutes`, D-223..D-229),
 *  and the contract's `STUCK_JOB_DEFAULT_MINUTES` where it has set none. A
 *  stored 0 switches one stage off.
 *
 *  The worker keeps the rules the retention worker keeps (`jobs/retention.ts`):
 *
 *  - **Discovery is cross-tenant; the work is not.** One query under
 *    `stuckJobDiscoveryPrincipal` (scope `platform`) reads the org ids that
 *    have a live card waiting for an escalation. Everything else — reading
 *    the thresholds, judging the cards, marking them, auditing — runs under
 *    that org's own `systemPrincipal` inside `withTenant`.
 *  - **Bounded.** The discovery and the per-org read both go through the
 *    partial index `job_cards_stage_clock_idx`, which holds only live cards
 *    that have not been escalated yet.
 *  - **One tenant's failure does not stop the rest.**
 *  - **One replica at a time.** The tick takes the job's lease
 *    (`jobs/lease.ts`). The mark is also conditional
 *    (`stage_escalated_at IS NULL` and the stage unchanged), so a race that
 *    got past the lease still notifies once.
 *  - **The inbox row is part of the mark.** The card is marked, audited and
 *    its inbox notification written in one transaction: a crash after the
 *    commit cannot lose the alert, and a failed inbox write rolls the mark
 *    back so the next tick retries. Pushes go out after the commit; the inbox
 *    row, not the nudge, is the record.
 */
import { and, eq, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import {
  STUCK_JOB_DECISIONS,
  STUCK_JOB_STAGES,
  judgeStuck,
  stuckThresholdMinutes,
  type JobStage,
  type StuckJobItem,
  type StuckJobStage,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { jobCards } from '../db/schema'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../db/tenant'
import { events, type FiledEvent, type Notifier } from '../notifications/events'
import { readOrgDecision } from '../services/org-decisions'
import { withJobLease } from './lease'

/** Every five minutes. The shortest default threshold is an hour, so an
 *  escalation is never more than a twelfth of its threshold late, and a tick
 *  that finds nothing reads one small partial index. */
export const STUCK_JOB_TICK_MS = 5 * 60 * 1000

/** The user id the worker acts as, in the audit trail and as the notifier's
 *  actor. Not a ULID, so no signed-in request can carry it. */
export const STUCK_JOB_ACTOR_ID = 'job-stuck-escalation'

/** The discovery principal. Scope `platform`, which `p_tenant` admits across
 *  tenants — the arrangement `jobs/retention.ts` uses. It runs one query (the
 *  distinct org ids with a live, unescalated card) and never writes. */
export const stuckJobDiscoveryPrincipal: Principal = {
  userId: STUCK_JOB_ACTOR_ID,
  orgId: '00000000000000000000000000',
  branchId: null,
  role: 'superadmin',
  scope: 'platform',
  name: 'stuck-job discovery',
}

export type StuckThresholds = Readonly<Record<StuckJobStage, number | null>>

/** The organization's threshold for every stage, in minutes; `null` where it
 *  switched a stage off. Read under the caller's RLS. */
export async function readStuckThresholds(tx: Tx, orgId: string): Promise<StuckThresholds> {
  const entries = await Promise.all(
    STUCK_JOB_STAGES.map(
      async (stage) =>
        [stage, stuckThresholdMinutes(stage, await readOrgDecision(tx, orgId, STUCK_JOB_DECISIONS[stage]))] as const,
    ),
  )
  return Object.fromEntries(entries) as Record<StuckJobStage, number | null>
}

const iso = (value: Date | string | null): string | null =>
  value === null ? null : (value instanceof Date ? value : new Date(value)).toISOString()

/** The live cards past their stage's threshold at `now`, longest overdue
 *  first. Runs inside the caller's tenant transaction. `onlyUnescalated`
 *  narrows it to the cards the worker still has to escalate. */
export async function readStuckJobs(
  tx: Tx,
  orgId: string,
  now: Date,
  options: { onlyUnescalated?: boolean } = {},
): Promise<StuckJobItem[]> {
  const thresholds = await readStuckThresholds(tx, orgId)
  const live = STUCK_JOB_STAGES.filter((stage) => thresholds[stage] !== null)
  if (live.length === 0) return []
  const shortest = Math.min(...live.map((stage) => thresholds[stage] as number))
  /* Nothing younger than the shortest threshold can be stuck, so the read
   * asks the index for the older cards alone. */
  const cutoff = new Date(now.getTime() - shortest * 60_000)

  const rows = await tx
    .select({
      id: jobCards.id,
      code: jobCards.code,
      stage: jobCards.stage,
      stageEnteredAt: jobCards.stageEnteredAt,
      stageEscalatedAt: jobCards.stageEscalatedAt,
      assignedTechId: jobCards.assignedTechId,
      customerName: jobCards.customerName,
      vehicleLabel: jobCards.vehicleLabel,
    })
    .from(jobCards)
    .where(
      and(
        /* Explicit, not left to RLS: a superadmin's `platform` scope reads
         * every organization, and these are this organization's thresholds. */
        eq(jobCards.orgId, orgId),
        isNull(jobCards.deletedAt),
        ne(jobCards.status, 'cancelled'),
        inArray(jobCards.stage, [...live]),
        lt(jobCards.stageEnteredAt, cutoff),
        ...(options.onlyUnescalated ? [isNull(jobCards.stageEscalatedAt)] : []),
      ),
    )

  const items: StuckJobItem[] = []
  for (const row of rows) {
    const thresholdMinutes = thresholds[row.stage as StuckJobStage] ?? null
    const judged = judgeStuck({ stage: row.stage, enteredAt: row.stageEnteredAt, now, thresholdMinutes })
    if (!judged.stuck || thresholdMinutes === null) continue
    items.push({
      jobCardId: row.id,
      jobCode: row.code,
      stage: row.stage as JobStage,
      stageEnteredAt: iso(row.stageEnteredAt) as string,
      ageMinutes: judged.ageMinutes,
      thresholdMinutes,
      overdueMinutes: judged.overdueMinutes,
      escalatedAt: iso(row.stageEscalatedAt),
      assignedTechId: row.assignedTechId ?? null,
      customerName: row.customerName,
      vehicleLabel: row.vehicleLabel,
    })
  }
  return items.sort((a, b) => b.overdueMinutes - a.overdueMinutes || a.jobCode.localeCompare(b.jobCode))
}

/** Marks one judged stay as escalated. Conditional on the stay still being
 *  the one judged: the stage has not moved, nobody escalated it in between,
 *  and the card is still past the threshold — so a card that left and came
 *  back to the same stage (QC → repair → QC) is not marked on the old stay's
 *  age. It does not claim a version (the mark is the worker's own
 *  bookkeeping); the `bump_version` trigger still moves it, so an advisor
 *  saving this card in the same instant is asked to reload — once per stay at
 *  most. `undefined` when the stay is no longer the one judged. */
export async function markEscalated(
  tx: Tx,
  item: Pick<StuckJobItem, 'jobCardId' | 'stage' | 'thresholdMinutes'>,
  now: Date,
): Promise<{ branchId: string | null; stageEscalatedAt: Date | string | null } | undefined> {
  const [row] = await tx
    .update(jobCards)
    .set({ stageEscalatedAt: sql`now()` } as never)
    .where(
      and(
        eq(jobCards.id, item.jobCardId),
        eq(jobCards.stage, item.stage),
        lte(jobCards.stageEnteredAt, new Date(now.getTime() - item.thresholdMinutes * 60_000)),
        isNull(jobCards.stageEscalatedAt),
        isNull(jobCards.deletedAt),
        ne(jobCards.status, 'cancelled'),
      ),
    )
    .returning({ branchId: jobCards.branchId, stageEscalatedAt: jobCards.stageEscalatedAt })
  return row
}

export interface EscalationDeps {
  db: Database
  notifier?: Notifier
  log?: Pick<FastifyBaseLogger, 'warn' | 'info' | 'error'>
}

/** Escalates every stuck, unescalated card of one organization. Returns the
 *  cards it escalated. Each card's mark, audit row and inbox notification are
 *  filed in one transaction, so a crash can no longer lose the alert: either
 *  all of them are on file or none are and the next tick retries. The pushes
 *  go out after the commit; a failed push is logged and leaves the inbox row
 *  as the record. */
export async function escalateStuckJobsForOrg(
  deps: EscalationDeps,
  orgId: string,
  now: Date = new Date(),
): Promise<StuckJobItem[]> {
  const principal = systemPrincipal(orgId, STUCK_JOB_ACTOR_ID)
  const deliverable: FiledEvent[] = []
  const escalated = await withTenant(deps.db, principal, async (tx) => {
    const due = await readStuckJobs(tx, orgId, now, { onlyUnescalated: true })
    const marked: StuckJobItem[] = []
    for (const item of due) {
      const row = await markEscalated(tx, item, now)
      if (!row) continue
      await writeAudit(tx, {
        actor: principal,
        action: 'escalate',
        entity: 'job_card',
        entityId: item.jobCardId,
        after: {
          stage: item.stage,
          stageEnteredAt: item.stageEnteredAt,
          ageMinutes: item.ageMinutes,
          thresholdMinutes: item.thresholdMinutes,
        },
        source: 'job',
      })
      if (deps.notifier) {
        /* The inbox row is written in this transaction, beside the mark: the
         * alert can no longer be lost between the commit and its delivery. */
        deliverable.push(
          await deps.notifier.fileInTx(
            tx,
            { orgId, branchId: row.branchId ?? null, actorUserId: null },
            events.jobStuck(item.jobCode),
          ),
        )
      }
      marked.push({ ...item, escalatedAt: iso(row.stageEscalatedAt) })
    }
    return marked
  })

  /* After the commit: the inbox row is the record, the push is the nudge. */
  if (deps.notifier) {
    for (const entry of deliverable) {
      await deps.notifier.deliver(entry)
    }
  }
  return escalated
}

/** The organizations with at least one live card that has not been escalated
 *  and has been at its stage for more than a minute. */
async function tenantsToCheck(db: Database): Promise<string[]> {
  const rows = await withTenant(db, stuckJobDiscoveryPrincipal, (tx) =>
    tx
      .selectDistinct({ orgId: jobCards.orgId })
      .from(jobCards)
      .where(
        and(
          isNull(jobCards.deletedAt),
          sql`${jobCards.stage} <> 'closed'`,
          ne(jobCards.status, 'cancelled'),
          isNull(jobCards.stageEscalatedAt),
          lt(jobCards.stageEnteredAt, sql`now() - interval '1 minute'`),
        ),
      ),
  )
  return rows.map((row) => row.orgId)
}

export interface StuckJobTickResult {
  tenants: number
  escalated: number
  failures: number
  leaseDenied?: boolean
}

/** One tick: every organization with a card that could be stuck, each in its
 *  own tenant context, under the job's lease. */
export async function runStuckJobTick(deps: EscalationDeps, now: Date = new Date()): Promise<StuckJobTickResult> {
  const leased = await withJobLease(deps.db, 'stuck-job-escalation', async () => {
    const orgIds = await tenantsToCheck(deps.db)
    let escalated = 0
    let failures = 0
    for (const orgId of orgIds) {
      try {
        escalated += (await escalateStuckJobsForOrg(deps, orgId, now)).length
      } catch (error) {
        failures += 1
        deps.log?.error({ err: error, orgId }, 'stuck-job escalation failed for a tenant')
      }
    }
    return { tenants: orgIds.length, escalated, failures }
  })
  if (!leased.acquired) {
    deps.log?.info({ job: 'stuck-job-escalation' }, 'stuck-job tick skipped — another process holds the lease')
    return { tenants: 0, escalated: 0, failures: 0, leaseDenied: true }
  }
  return leased.result!
}

export interface StuckJobScheduler {
  stop(): void
}

/** Starts the in-process tick; `stop()` is called from `onClose`. */
export function startStuckJobScheduler(deps: EscalationDeps): StuckJobScheduler {
  const handle = setInterval(() => {
    void runStuckJobTick(deps).catch((error) => {
      deps.log?.error({ err: error }, 'stuck-job tick crashed')
    })
  }, STUCK_JOB_TICK_MS)
  handle.unref?.()
  return {
    stop() {
      clearInterval(handle)
    },
  }
}
