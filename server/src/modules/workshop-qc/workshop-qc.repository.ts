/** Workshop QC: every query behind the QC results read model, the QC photos
 *  and the photo a vision score is asked for.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The audit log is
 *  org-scoped; the join to `job_cards` runs under the caller's RLS, so a
 *  decision on a job the caller cannot see is not counted or listed.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { auditLog, jobCards, users, workshopPhotos } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type WorkshopPhotoRow = typeof workshopPhotos.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ─────────────────────────────────────────────────────────── QC results */

export async function countDecisions(
  tx: Tx,
): Promise<{ decisions: number; passes: number; returns: number; jobs: number } | undefined> {
  /* The join to job_cards runs under the caller's RLS, so a decision on a
   * job the caller cannot see is not counted or listed. */
  const [totals] = await rows<{ decisions: number; passes: number; returns: number; jobs: number }>(
    tx,
    sql`
      select
        count(*)::int as decisions,
        count(*) filter (where a.after->>'stage' = 'delivery')::int as passes,
        count(*) filter (where a.after->>'stage' <> 'delivery')::int as returns,
        count(distinct j.id)::int as jobs
      from ${auditLog} a
      join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
      where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
    `,
  )
  return totals
}

/** Jobs that passed QC the first time they reached a decision — the
 *  right-first-time figure, from the same trail. */
export async function countPassedFirstTime(tx: Tx): Promise<{ passed_first_time: number } | undefined> {
  const [firstTime] = await rows<{ passed_first_time: number }>(
    tx,
    sql`
      select count(*)::int as passed_first_time from (
        select distinct on (a.entity_id) a.after->>'stage' as outcome
          from ${auditLog} a
          join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
         where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
         order by a.entity_id, a.ts asc
      ) first_decisions
      where outcome = 'delivery'
    `,
  )
  return firstTime
}

export async function countAwaiting(tx: Tx): Promise<{ awaiting: number } | undefined> {
  const [waiting] = await rows<{ awaiting: number }>(
    tx,
    sql`select count(*)::int as awaiting from ${jobCards} where ${jobCards.deletedAt} is null and ${jobCards.stage} = 'qc'`,
  )
  return waiting
}

export async function countQcPhotos(tx: Tx): Promise<{ photos: number } | undefined> {
  const [photos] = await rows<{ photos: number }>(
    tx,
    sql`select count(*)::int as photos from ${workshopPhotos} where ${workshopPhotos.deletedAt} is null and ${workshopPhotos.purpose} = 'qc'`,
  )
  return photos
}

export interface RecentDecisionRow {
  id: string
  job_id: string
  job_code: string
  vehicle_label: string
  outcome: string | null
  reason: string | null
  actor_id: string | null
  actor_name: string | null
  actor_role: string | null
  ts: string | Date
  photos: number
}

/** The latest QC decisions, newest first, with the QC photo count per job. */
export function listRecentDecisions(tx: Tx, limit: number): Promise<RecentDecisionRow[]> {
  return rows<RecentDecisionRow>(
    tx,
    sql`
      select a.id, j.id as job_id, j.code as job_code, j.vehicle_label,
             a.after->>'stage' as outcome, a.reason, a.actor_id, u.name as actor_name, a.actor_role, a.ts,
             (select count(*)::int from ${workshopPhotos} p
               where p.job_card_id = j.id and p.purpose = 'qc' and p.deleted_at is null) as photos
        from ${auditLog} a
        join ${jobCards} j on j.id = a.entity_id and j.deleted_at is null
        left join ${users} u on u.id = a.actor_id
       where a.entity = 'job_card' and a.action = 'transition' and a.before->>'stage' = 'qc'
       order by a.ts desc
       limit ${limit}
    `,
  )
}

/* ─────────────────────────────────────────────────────────────── photos */

export async function insertPhoto(
  tx: Tx,
  values: typeof workshopPhotos.$inferInsert,
): Promise<WorkshopPhotoRow | undefined> {
  const [row] = await tx.insert(workshopPhotos).values(values).returning()
  return row
}

/** A live photo by id, under the caller's RLS. */
export async function findLivePhoto(tx: Tx, id: string): Promise<WorkshopPhotoRow | undefined> {
  const [row] = await tx
    .select()
    .from(workshopPhotos)
    .where(and(eq(workshopPhotos.id, id), isNull(workshopPhotos.deletedAt)))
    .limit(1)
  return row
}
