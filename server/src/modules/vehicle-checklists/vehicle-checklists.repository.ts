/** Vehicle checklists: every query behind starting a checklist from a
 *  template, recording its answers, and the checklist summary.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The answer update carries
 *  the version it expects, so a concurrent change shows up here as
 *  `undefined` and the service decides what that means.
 */
import { and, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { checklistTemplates, vehicleChecklists, vehicles, workshopPhotos } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TemplateRow = typeof checklistTemplates.$inferSelect
export type ChecklistRow = typeof vehicleChecklists.$inferSelect
export type ChecklistPhotoRow = typeof workshopPhotos.$inferSelect

/** A raw SQL read, as the driver returns it. */
async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ───────────────────────────────────────────────────────────────── start */

export async function findLiveTemplate(tx: Tx, id: string): Promise<TemplateRow | undefined> {
  const [row] = await tx
    .select()
    .from(checklistTemplates)
    .where(and(eq(checklistTemplates.id, id), isNull(checklistTemplates.deletedAt)))
    .limit(1)
  return row
}

export async function findLiveVehicle(
  tx: Tx,
  id: string,
): Promise<{ id: string; plate: string; makeModel: string } | undefined> {
  const [row] = await tx
    .select({ id: vehicles.id, plate: vehicles.plate, makeModel: vehicles.makeModel })
    .from(vehicles)
    .where(and(eq(vehicles.id, id), isNull(vehicles.deletedAt)))
    .limit(1)
  return row
}

export async function insertChecklist(
  tx: Tx,
  values: typeof vehicleChecklists.$inferInsert,
): Promise<ChecklistRow | undefined> {
  const [row] = await tx.insert(vehicleChecklists).values(values).returning()
  return row
}

/* ─────────────────────────────────────────────────────────────── answers */

export async function lockLiveChecklist(tx: Tx, id: string): Promise<ChecklistRow | undefined> {
  const [row] = await tx
    .select()
    .from(vehicleChecklists)
    .where(and(eq(vehicleChecklists.id, id), isNull(vehicleChecklists.deletedAt)))
    .limit(1)
    .for('update')
  return row
}

/** Updates the checklist only if it is still at `version`. */
export async function updateChecklistAtVersion(
  tx: Tx,
  id: string,
  version: number,
  values: Partial<typeof vehicleChecklists.$inferInsert>,
): Promise<ChecklistRow | undefined> {
  const [row] = await tx
    .update(vehicleChecklists)
    .set(values)
    .where(and(eq(vehicleChecklists.id, id), eq(vehicleChecklists.version, version)))
    .returning()
  return row
}

/* ────────────────────────────────────────────────────────────── summary */

export interface ChecklistTotals {
  total: number
  completed: number
  in_progress: number
  clean: number
  with_failures: number
  with_attention: number
  failed_items: number
}

export async function checklistTotals(tx: Tx): Promise<ChecklistTotals | undefined> {
  const [row] = await rows<ChecklistTotals>(
    tx,
    sql`
      select
        count(*)::int as total,
        count(*) filter (where status = 'completed')::int as completed,
        count(*) filter (where status = 'in_progress')::int as in_progress,
        count(*) filter (where status = 'completed' and fail_count = 0 and attention_count = 0)::int as clean,
        count(*) filter (where status = 'completed' and fail_count > 0)::int as with_failures,
        count(*) filter (where status = 'completed' and fail_count = 0 and attention_count > 0)::int as with_attention,
        coalesce(sum(fail_count) filter (where status = 'completed'), 0)::int as failed_items
      from ${vehicleChecklists}
      where deleted_at is null
    `,
  )
  return row
}

export async function templateTotals(tx: Tx): Promise<{ active: number; total: number } | undefined> {
  const [row] = await rows<{ active: number; total: number }>(
    tx,
    sql`select count(*) filter (where active)::int as active, count(*)::int as total
          from ${checklistTemplates} where deleted_at is null`,
  )
  return row
}

export async function insertChecklistPhoto(
  tx: Tx,
  values: typeof workshopPhotos.$inferInsert,
): Promise<ChecklistPhotoRow | undefined> {
  const [row] = await tx.insert(workshopPhotos).values(values).returning()
  return row
}

/** The points of a checklist that have at least one live photo. */
export async function photographedKeys(tx: Tx, orgId: string, checklistId: string): Promise<Set<string>> {
  const found = await tx
    .selectDistinct({ key: workshopPhotos.checklistItemKey })
    .from(workshopPhotos)
    .where(
      and(
        /* RLS already confines this; naming the org lets the index seek. */
        eq(workshopPhotos.orgId, orgId),
        eq(workshopPhotos.vehicleChecklistId, checklistId),
        isNull(workshopPhotos.deletedAt),
      ),
    )
  return new Set(found.flatMap((row) => (row.key === null ? [] : [row.key])))
}

/** How many live checklists were started from each template. */
export async function checklistsByTemplate(tx: Tx): Promise<{ template_id: string; checklists: number }[]> {
  return rows(
    tx,
    sql`select template_id, count(*)::int as checklists
          from ${vehicleChecklists} where deleted_at is null group by template_id`,
  )
}

export interface PointSkips {
  template_id: string
  key: string
  answered: number
  skipped: number
}

/** Per template and point, over checklists completed in the last 12 months (so
 *  the read stays bounded and an old habit ages out): how often the point was
 *  answered, and how often that answer was "not applicable". */
export async function pointSkips(tx: Tx): Promise<PointSkips[]> {
  return rows<PointSkips>(
    tx,
    sql`select c.template_id, a.value ->> 'key' as key,
               count(*)::int as answered,
               count(*) filter (where a.value ->> 'result' = 'na')::int as skipped
          from ${vehicleChecklists} c, jsonb_array_elements(c.answers) a
         where c.deleted_at is null and c.status = 'completed'
           and c.completed_at >= now() - interval '12 months'
         group by c.template_id, a.value ->> 'key'`,
  )
}
