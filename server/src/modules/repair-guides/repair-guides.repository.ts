/** Repair guides: the queries behind reading and writing a guide, and behind
 *  ticking its steps on a job card (0214).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`); RLS
 *  confines every one to the caller's organization, and a technician to the
 *  cards that are theirs. */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import type { JobStage } from '@salis/contract'
import { jobCards, jobGuideSteps, kbProcedures, users } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type GuideRow = typeof kbProcedures.$inferSelect

export async function findGuide(tx: Tx, id: string, forUpdate = false): Promise<GuideRow | undefined> {
  const query = tx
    .select()
    .from(kbProcedures)
    .where(and(eq(kbProcedures.id, id), isNull(kbProcedures.deletedAt)))
    .limit(1)
  const [row] = forUpdate ? await query.for('update') : await query
  return row
}

export async function insertGuide(tx: Tx, values: typeof kbProcedures.$inferInsert): Promise<GuideRow> {
  const [row] = await tx.insert(kbProcedures).values(values).returning()
  if (!row) throw new Error('kb_procedures: no row returned')
  return row
}

export async function updateGuide(
  tx: Tx,
  id: string,
  values: Partial<typeof kbProcedures.$inferInsert>,
): Promise<GuideRow | undefined> {
  const [row] = await tx
    .update(kbProcedures)
    .set({ ...values, updatedAt: sql`now()` })
    .where(eq(kbProcedures.id, id))
    .returning()
  return row
}

const TICK = {
  key: jobGuideSteps.stepKey,
  text: jobGuideSteps.stepText,
  textAr: jobGuideSteps.stepTextAr,
  at: jobGuideSteps.createdAt,
  byName: users.name,
}

const tickedBy = and(eq(users.orgId, jobGuideSteps.orgId), eq(users.id, jobGuideSteps.createdBy))

/** The live ticks for one guide on one card, in the order they were made. */
export function listTicks(tx: Tx, jobCardId: string, procedureId: string) {
  return tx
    .select({ id: jobGuideSteps.id, ...TICK })
    .from(jobGuideSteps)
    .leftJoin(users, tickedBy)
    .where(
      and(
        eq(jobGuideSteps.jobCardId, jobCardId),
        eq(jobGuideSteps.procedureId, procedureId),
        isNull(jobGuideSteps.deletedAt),
      ),
    )
    .orderBy(asc(jobGuideSteps.createdAt), asc(jobGuideSteps.id))
}

/** Every live tick for a guide on the `cards` cards at one of `stages` that
 *  were ticked last, newest tick first. */
export function listTicksOnCards(tx: Tx, procedureId: string, stages: readonly JobStage[], cards: number) {
  const onJobCard = and(eq(jobCards.orgId, jobGuideSteps.orgId), eq(jobCards.id, jobGuideSteps.jobCardId))
  const live = and(
    eq(jobGuideSteps.procedureId, procedureId),
    isNull(jobGuideSteps.deletedAt),
    isNull(jobCards.deletedAt),
    ne(jobCards.status, 'cancelled'),
    inArray(jobCards.stage, [...stages]),
  )
  const lastTicked = tx
    .select({ id: jobGuideSteps.jobCardId })
    .from(jobGuideSteps)
    .innerJoin(jobCards, onJobCard)
    .where(live)
    .groupBy(jobGuideSteps.jobCardId)
    .orderBy(desc(sql`max(${jobGuideSteps.createdAt})`))
    .limit(cards)
  return tx
    .select({ jobCardId: jobCards.id, jobCode: jobCards.code, ...TICK })
    .from(jobGuideSteps)
    .innerJoin(jobCards, onJobCard)
    .leftJoin(users, tickedBy)
    .where(and(live, inArray(jobGuideSteps.jobCardId, lastTicked)))
    .orderBy(desc(jobGuideSteps.createdAt), desc(jobGuideSteps.id))
}

/** Every live tick on a card, with the guide it belongs to. A guide taken out
 *  of the library since still counts: it was followed on this car. */
export function listGuideTicksOnCard(tx: Tx, jobCardId: string) {
  return tx
    .select({ guide: kbProcedures, key: jobGuideSteps.stepKey, text: jobGuideSteps.stepText, textAr: jobGuideSteps.stepTextAr })
    .from(jobGuideSteps)
    .innerJoin(kbProcedures, and(eq(kbProcedures.orgId, jobGuideSteps.orgId), eq(kbProcedures.id, jobGuideSteps.procedureId)))
    .where(and(eq(jobGuideSteps.jobCardId, jobCardId), isNull(jobGuideSteps.deletedAt)))
    .orderBy(asc(jobGuideSteps.createdAt), asc(jobGuideSteps.id))
}

export async function insertTick(tx: Tx, values: typeof jobGuideSteps.$inferInsert): Promise<void> {
  await tx.insert(jobGuideSteps).values(values)
}

/** Takes a tick back. The row stays, so the card keeps its history. */
export async function retireTick(tx: Tx, id: string, userId: string): Promise<void> {
  await tx
    .update(jobGuideSteps)
    .set({ deletedAt: sql`now()`, updatedAt: sql`now()`, updatedBy: userId })
    .where(eq(jobGuideSteps.id, id))
}
