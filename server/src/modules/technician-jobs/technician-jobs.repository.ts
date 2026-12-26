/** The technician's own job cards, counted on the server (4.3.1).
 *
 *  Every query here is a *count over the whole set the caller may see* — not
 *  a count of the rows the browser happens to be holding. A workshop with
 *  three hundred job cards must not report the twenty-five on the first page.
 *
 *  Attribution is `job_cards.assigned_tech_id`: the card is assigned to this
 *  technician. The technician is resolved from the caller's own user account
 *  (`technicians.user_id`), so nobody can ask for another technician's count,
 *  and the row-level security under the technician's `own` scope leaves the
 *  same rows to see.
 */
import { notInArray, sql, type SQL } from 'drizzle-orm'
import { jobCards, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** The statuses the assigned count leaves out (the owner's rule, 25 Dec 2026):
 *  finished work — completed or delivered — and a cancelled card are not open
 *  assignments. What is left is the work still in front of the technician. */
export const NOT_OPEN_STATUSES = ['completed', 'delivered', 'cancelled'] as const

/** Every status a job card may carry, in the contract's order. Named here so
 *  the summary can state the whole population the count was taken over. */
export const JOB_STATUSES = ['pending', 'in_progress', 'completed', 'delivered', 'cancelled'] as const

export type JobStatus = (typeof JOB_STATUSES)[number]

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/** The technician record behind a user account, or undefined when the account
 *  is not (or is no longer) a technician's. */
export async function findTechnicianByUser(
  tx: Tx,
  userId: string,
): Promise<{ id: string; name: string } | undefined> {
  const [tech] = await rows<{ id: string; name: string }>(
    tx,
    sql`select ${technicians.id} as id, ${technicians.name} as name
        from ${technicians}
        where ${technicians.userId} = ${userId}
          and ${technicians.deletedAt} is null
        limit 1`,
  )
  return tech
}

/** The technician's job cards, counted per status.
 *
 *  One query, so the total and the per-status counts are over exactly the
 *  same rows and cannot disagree. `assigned` is the count that leaves the
 *  finished and cancelled cards out; `total` is every card the technician is named on. */
export async function countAssignedJobs(
  tx: Tx,
  technicianId: string,
): Promise<{ assigned: number; total: number; byStatus: Record<JobStatus, number> }> {
  const [row] = await rows<{
    assigned: number
    total: number
    pending: number
    in_progress: number
    completed: number
    delivered: number
    cancelled: number
  }>(
    tx,
    sql`
      select
        count(*) filter (where ${notInArray(jobCards.status, [...NOT_OPEN_STATUSES])})::int as assigned,
        count(*)::int                                                             as total,
        count(*) filter (where ${jobCards.status} = 'pending')::int               as pending,
        count(*) filter (where ${jobCards.status} = 'in_progress')::int          as in_progress,
        count(*) filter (where ${jobCards.status} = 'completed')::int            as completed,
        count(*) filter (where ${jobCards.status} = 'delivered')::int            as delivered,
        count(*) filter (where ${jobCards.status} = 'cancelled')::int            as cancelled
      from ${jobCards}
      where ${jobCards.deletedAt} is null
        and ${jobCards.assignedTechId} = ${technicianId}
    `,
  )
  return {
    assigned: row?.assigned ?? 0,
    total: row?.total ?? 0,
    byStatus: {
      pending: row?.pending ?? 0,
      in_progress: row?.in_progress ?? 0,
      completed: row?.completed ?? 0,
      delivered: row?.delivered ?? 0,
      cancelled: row?.cancelled ?? 0,
    },
  }
}
