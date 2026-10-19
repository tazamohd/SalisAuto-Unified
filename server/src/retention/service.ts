/** The retention run engine (V5-04).
 *
 *  One function — `runRetentionForOrg` — does the work, and both callers use
 *  it unchanged: the scheduled job (`jobs/retention.ts`) and the
 *  administrator's "run now" (`routes/retention.ts`). A second
 *  implementation for the manual path is how the two would drift, and the
 *  thing that must not drift here is which rows get erased.
 *
 *  **What the engine decides, and what it refuses to decide.** It decides
 *  whether a policy is in a state to act — enabled, with a period, with
 *  counsel's confirmation recorded — and what the cutoff instant is. It
 *  decides nothing about how long a class should be kept: that number comes
 *  from the tenant's own policy row, and there is no fallback if it is absent.
 *  A class with no policy is skipped with `no_policy`, not run on a default.
 *
 *  **Every class is accounted for on every run.** The run writes one
 *  `retention_run_items` row per class in the taxonomy, including the exempt
 *  ones (`exempt`) and the ones nobody has configured (`no_policy`). A run
 *  that only recorded what it touched would make "retention is off for this
 *  class" and "retention ran and found nothing" indistinguishable, and those
 *  are the two states an administrator most needs to tell apart.
 *
 *  **One class's failure does not stop the others.** Each class is applied in
 *  its own transaction, so a constraint it trips rolls back that class alone;
 *  the error lands on its item row and the run continues. The run's status is
 *  `completed` with a non-zero `classes_failed`, which is honest: some work
 *  was done. `failed` is reserved for a run that could not even record itself.
 *
 *  **The run is audited.** `writeAudit` is called inside the same transaction
 *  as the erasure for each class, so a class cannot be erased without a trail
 *  saying so, and the audit trail is itself an exempt class — this job cannot
 *  trim the evidence of its own work.
 */
import { eq, isNull } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  type DataClassId,
  type RetentionAction,
  type RetentionRunTrigger,
  type RetentionSkipReason,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { retentionPolicies, retentionRunItems, retentionRuns } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { cutoffForMonths, EraserNotRegistered, ExemptDataClass } from './ports/eraser'
import { eraserFor, registerDefaultErasers } from './registry'

/** What one class's turn produced. */
export interface ClassOutcome {
  dataClass: DataClassId
  action: RetentionAction | null
  rowsAffected: number
  skipReason: RetentionSkipReason | null
  error: string | null
}

export interface RunSummary {
  runId: string
  trigger: RetentionRunTrigger
  status: 'completed' | 'failed'
  rowsAnonymised: number
  rowsArchived: number
  classesActed: number
  classesSkipped: number
  classesFailed: number
  items: ClassOutcome[]
}

/** The policy rows this tenant has, keyed by class. */
async function policiesOf(tx: Tx): Promise<Map<string, PolicyRow>> {
  const rows = await tx
    .select({
      dataClass: retentionPolicies.dataClass,
      retentionMonths: retentionPolicies.retentionMonths,
      action: retentionPolicies.action,
      enabled: retentionPolicies.enabled,
      counselConfirmedAt: retentionPolicies.counselConfirmedAt,
    })
    .from(retentionPolicies)
    .where(isNull(retentionPolicies.deletedAt))
  return new Map(rows.map((row) => [row.dataClass, row as PolicyRow]))
}

interface PolicyRow {
  dataClass: string
  retentionMonths: number | null
  action: string
  enabled: boolean
  counselConfirmedAt: Date | null
}

/** Why this class is not being acted on, or null if it is.
 *
 *  Order matters: `exempt` is checked first and alone, because an exempt class
 *  cannot have a policy at all, so asking about its period would be a question
 *  with no meaning. After that the reasons are reported most-specific first,
 *  so an administrator is told the one thing to change rather than the first
 *  thing that happens to be wrong. */
function skipReasonFor(dataClass: DataClassId, policy: PolicyRow | undefined): RetentionSkipReason | null {
  const entry = DATA_CLASSES.find((candidate) => candidate.id === dataClass)
  if (entry?.exempt) return 'exempt'
  if (!policy) return 'no_policy'
  if (!policy.enabled) return 'disabled'
  if (policy.retentionMonths === null) return 'no_period'
  if (policy.counselConfirmedAt === null) return 'counsel_not_confirmed'
  return null
}

/** Runs retention for one tenant.
 *
 *  `principal` must be scoped to that tenant: every read and write below goes
 *  through `withTenant`, so RLS confines the whole run to the org whose data
 *  it is handling, and a bug in the class loop cannot reach another tenant's
 *  rows. */
export async function runRetentionForOrg(input: {
  db: Database
  principal: Principal
  trigger: RetentionRunTrigger
  log?: FastifyBaseLogger
}): Promise<RunSummary> {
  registerDefaultErasers()

  const runId = ulid()
  const startedAt = new Date()

  /* The run row is written first, so a crash mid-run leaves evidence that a
   * run was attempted rather than no trace at all — and it is written as
   * `failed`, not `completed`.
   *
   * That is the fail-safe direction. The row is only moved to `completed` by
   * the update at the end of this function, so a process that dies half way
   * through leaves a run that says it failed, with no `finished_at`. Writing
   * `completed` up front would leave a crashed run claiming success with zero
   * totals, which is the one reading an administrator must never be given:
   * "retention ran last night and nothing was due" when in fact it died. */
  await withTenant(input.db, input.principal, async (tx) => {
    await tx.insert(retentionRuns).values({
      id: runId,
      orgId: input.principal.orgId,
      branchId: null,
      trigger: input.trigger,
      status: 'failed',
      startedAt,
      createdBy: input.principal.userId,
      updatedBy: input.principal.userId,
    })
  })

  const policies = await withTenant(input.db, input.principal, (tx) => policiesOf(tx))

  const items: ClassOutcome[] = []

  for (const entry of DATA_CLASSES) {
    const policy = policies.get(entry.id)
    const skip = skipReasonFor(entry.id, policy)

    if (skip) {
      items.push({ dataClass: entry.id, action: null, rowsAffected: 0, skipReason: skip, error: null })
      continue
    }

    /* `skipReasonFor` returning null guarantees these are set; the assertion
     * is a type narrowing, not a new decision. */
    const months = policy!.retentionMonths!
    const action = policy!.action as RetentionAction

    try {
      const outcome = await withTenant(input.db, input.principal, async (tx) => {
        const eraser = eraserFor(entry.id)
        const cutoff = await cutoffForMonths(tx, months)
        const plan = await eraser.plan(tx, { olderThan: cutoff })

        if (plan.sourceIds.length === 0) {
          return { rowsAffected: 0, nothingDue: true as const }
        }

        const applied = await eraser.apply(tx, plan, action, { kind: 'retention_run', runId })

        /* Audited in the same transaction as the erasure. `after` carries the
         * count and the cutoff, never the data that was erased — re-recording
         * the person's details in the audit log would defeat the erasure. */
        await writeAudit(tx, {
          actor: input.principal,
          action: 'update',
          entity: 'retention_run',
          entityId: runId,
          after: {
            dataClass: entry.id,
            action,
            retentionMonths: months,
            cutoff: cutoff.toISOString(),
            rowsAffected: applied.rowsAffected,
            sourceTable: eraser.sourceTable,
          },
          reason: `retention policy applied to ${entry.id}`,
          source: input.trigger === 'schedule' ? 'job' : 'api',
        })

        return { rowsAffected: applied.rowsAffected, nothingDue: false as const }
      })

      if (outcome.nothingDue) {
        items.push({
          dataClass: entry.id,
          action: null,
          rowsAffected: 0,
          skipReason: 'nothing_due',
          error: null,
        })
      } else {
        items.push({
          dataClass: entry.id,
          action,
          rowsAffected: outcome.rowsAffected,
          skipReason: null,
          error: null,
        })
      }
    } catch (error) {
      /* A class that cannot run is reported, not fatal. `ExemptDataClass` and
       * `EraserNotRegistered` carry their own wording; anything else is the
       * driver's message, which is what a reviewer needs to see. */
      const message =
        error instanceof ExemptDataClass
          ? error.messageEn
          : error instanceof EraserNotRegistered
            ? error.message
            : error instanceof Error
              ? error.message
              : String(error)
      items.push({
        dataClass: entry.id,
        action: null,
        rowsAffected: 0,
        skipReason: 'failed',
        error: message,
      })
      input.log?.error({ err: error, dataClass: entry.id, runId }, 'retention class failed')
    }
  }

  const rowsAnonymised = items
    .filter((item) => item.action === 'anonymise')
    .reduce((total, item) => total + item.rowsAffected, 0)
  const rowsArchived = items
    .filter((item) => item.action === 'archive')
    .reduce((total, item) => total + item.rowsAffected, 0)
  const classesActed = items.filter((item) => item.action !== null).length
  const classesSkipped = items.filter((item) => item.skipReason !== null && item.error === null).length
  const classesFailed = items.filter((item) => item.skipReason === 'failed').length

  await withTenant(input.db, input.principal, async (tx) => {
    for (const item of items) {
      await tx.insert(retentionRunItems).values({
        id: ulid(),
        orgId: input.principal.orgId,
        branchId: null,
        runId,
        dataClass: item.dataClass,
        action: item.action,
        rowsAffected: item.rowsAffected,
        skipReason: item.skipReason,
        error: item.error,
        createdBy: input.principal.userId,
        updatedBy: input.principal.userId,
      })
    }

    await tx
      .update(retentionRuns)
      .set({
        status: 'completed',
        finishedAt: new Date(),
        rowsAnonymised,
        rowsArchived,
        classesActed,
        classesSkipped,
        classesFailed,
      })
      .where(eq(retentionRuns.id, runId))
  })

  return {
    runId,
    trigger: input.trigger,
    status: 'completed',
    rowsAnonymised,
    rowsArchived,
    classesActed,
    classesSkipped,
    classesFailed,
    items,
  }
}
