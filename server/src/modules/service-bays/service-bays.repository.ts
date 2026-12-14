/** Service bays: every query behind the bay board and moving a car into or
 *  out of a bay — the board read, the locked job and bay, the job already
 *  holding a bay, and the version-checked write of `job_cards.bay_id`.
 *
 *  Each function takes the caller's `tx` — opened by `withTenant()`, so row
 *  level security already limits it to what the caller may see — and returns
 *  rows, or `undefined` when nothing matched. A job "holds" a bay only while
 *  it is in one of the contract's `BAY_OCCUPYING_STAGES`.
 */
import { and, eq, isNull, ne, sql, type SQL } from 'drizzle-orm'
import { BAY_OCCUPYING_STAGES } from '@salis/contract'
import { jobCards, serviceBays, technicians } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type BayJobRow = typeof jobCards.$inferSelect
export type ServiceBayRow = typeof serviceBays.$inferSelect

const LIVE = sql.raw(BAY_OCCUPYING_STAGES.map((stage) => `'${stage}'`).join(','))

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface BayBoardRow {
  id: string
  code: string
  name: string
  name_ar: string | null
  kind: string
  status: string
  blocked_reason: string | null
  blocked_since: string | Date | null
  job_id: string | null
  job_code: string | null
  vehicle_label: string | null
  customer_name: string | null
  stage: string | null
  job_updated_at: string | Date | null
  technician_id: string | null
  technician_name: string | null
}

/** Every live bay, with the visible job (if any) in a stage that holds it and
 *  that job's assigned technician, ordered by bay code. */
export function bayBoardRows(tx: Tx): Promise<BayBoardRow[]> {
  return rows<BayBoardRow>(
    tx,
    sql`
          select b.id, b.code, b.name, b.name_ar, b.kind, b.status, b.blocked_reason, b.blocked_since,
                 j.id as job_id, j.code as job_code, j.vehicle_label, j.customer_name, j.stage,
                 j.updated_at as job_updated_at,
                 t.id as technician_id, t.name as technician_name
            from ${serviceBays} b
            left join ${jobCards} j
              on j.bay_id = b.id and j.deleted_at is null and j.stage in (${LIVE})
            left join ${technicians} t
              on t.id = j.assigned_tech_id and t.deleted_at is null
           where b.deleted_at is null
           order by b.code
        `,
  )
}

/** A live job card by id or code, locked FOR UPDATE. */
export async function lockJobByRef(tx: Tx, ref: string): Promise<BayJobRow | undefined> {
  const [job] = await tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
    .for('update')
  return job
}

/** A live bay, locked FOR UPDATE. */
export async function lockBay(tx: Tx, id: string): Promise<ServiceBayRow | undefined> {
  const [bay] = await tx
    .select()
    .from(serviceBays)
    .where(and(eq(serviceBays.id, id), isNull(serviceBays.deletedAt)))
    .limit(1)
    .for('update')
  return bay
}

/** A live job other than `jobId` that holds `bayId`. */
export async function findOtherBayHolder(
  tx: Tx,
  bayId: string,
  jobId: string,
): Promise<{ code: string } | undefined> {
  const [holder] = await tx
    .select({ code: jobCards.code })
    .from(jobCards)
    .where(
      and(
        eq(jobCards.bayId, bayId),
        ne(jobCards.id, jobId),
        isNull(jobCards.deletedAt),
        sql`${jobCards.stage} in (${LIVE})`,
      ),
    )
    .limit(1)
  return holder
}

/** Set the job's bay only while it is still at `expectedVersion`. */
export async function updateJobBay(
  tx: Tx,
  jobId: string,
  expectedVersion: number,
  values: { bayId: string | null; updatedBy: string },
): Promise<BayJobRow | undefined> {
  const [after] = await tx
    .update(jobCards)
    .set(values)
    .where(and(eq(jobCards.id, jobId), eq(jobCards.version, expectedVersion)))
    .returning()
  return after
}
