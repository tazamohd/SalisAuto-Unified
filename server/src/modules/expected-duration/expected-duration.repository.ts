/** Expected duration: every query behind the assigning screen's prefill and
 *  the comeback link — the canned job's standard time, the garage's own net
 *  times per completed job, and the job card reads and write.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { cannedJobs, jobCards, jobTimeEntries } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type JobCardRow = typeof jobCards.$inferSelect

/** The standard job time for a service: the `standard_minutes` of the active
 *  canned job that declares itself the garage's standard bundle for it.
 *
 *  At most one row can match (`canned_jobs_standard_service_idx`), so this is
 *  a lookup and not a choice. Read under the caller's own RLS context, so a
 *  branch-scoped package another branch owns is simply not there. */
export async function findStandardMinutes(
  tx: Tx,
  service: string,
): Promise<{ standardMinutes: number | null } | undefined> {
  const [row] = await tx
    .select({ standardMinutes: cannedJobs.standardMinutes })
    .from(cannedJobs)
    .where(
      and(
        eq(cannedJobs.service, service),
        eq(cannedJobs.active, true),
        isNull(cannedJobs.deletedAt),
        sql`${cannedJobs.standardMinutes} is not null`,
      ),
    )
    .limit(1)
  return row
}

/** The net times of this garage's completed jobs of one service, one row per
 *  job card.
 *
 *  Summed per job because a job can be timed more than once (a technician
 *  stops and later starts a new timer on it — CC-01 never reopens a stopped
 *  one), and the suggestion is about how long the *job* took. Only stopped
 *  timers with a recorded `net_minutes` count: a running timer has no net time
 *  yet, and treating it as zero would pull every suggestion down. */
export async function listNetMinutesPerJob(tx: Tx, service: string): Promise<{ net: number | string }[]> {
  return (await tx.execute(sql`
    select coalesce(sum(${jobTimeEntries.netMinutes}), 0)::int as net
    from ${jobCards}
    join ${jobTimeEntries}
      on ${jobTimeEntries.jobCardId} = ${jobCards.id} and ${jobTimeEntries.orgId} = ${jobCards.orgId}
    where ${jobCards.deletedAt} is null
      and ${jobTimeEntries.deletedAt} is null
      and ${jobCards.service} = ${service}
      and ${jobCards.status} in ('completed', 'delivered')
      and ${jobTimeEntries.status} = 'stopped'
      and ${jobTimeEntries.netMinutes} is not null
    group by ${jobCards.id}
    having coalesce(sum(${jobTimeEntries.netMinutes}), 0) > 0
  `)) as unknown as { net: number | string }[]
}

/** A live job card by its id or its human code. */
export async function findJobCardByRef(tx: Tx, ref: string): Promise<JobCardRow | undefined> {
  const [row] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
  return row
}

/** Whether a live job card with this id is visible to the caller. */
export async function findLiveJobCardId(tx: Tx, id: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: jobCards.id })
    .from(jobCards)
    .where(and(eq(jobCards.id, id), isNull(jobCards.deletedAt)))
    .limit(1)
  return row
}

/** Sets (or clears) the job this one redoes, at the version the caller read.
 *  `undefined` when the version moved on. */
export async function updateRedoesJobCard(
  tx: Tx,
  id: string,
  version: number,
  redoesJobCardId: string | null,
  updatedBy: string,
): Promise<JobCardRow | undefined> {
  const [row] = await tx
    .update(jobCards)
    .set({ redoesJobCardId, updatedBy })
    .where(and(eq(jobCards.id, id), eq(jobCards.version, version)))
    .returning()
  return row
}
