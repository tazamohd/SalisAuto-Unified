/** AI platform: the queries behind the admin surface the route serves itself —
 *  org prompt templates, the outputs log, and automation rules and runs.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Settings, the assistant,
 *  recommenders and damage assessments keep their queries in `src/ai/`.
 */
import { and, desc, eq, isNull } from 'drizzle-orm'
import { aiOutputs, aiPromptTemplates, automationRules, automationRuns } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type TemplateRow = typeof aiPromptTemplates.$inferSelect
export type OutputRow = typeof aiOutputs.$inferSelect
export type RuleRow = typeof automationRules.$inferSelect
export type RunRow = typeof automationRuns.$inferSelect

/* ──────────────────────────────────────────────────────────── templates */

export async function insertTemplate(tx: Tx, values: typeof aiPromptTemplates.$inferInsert): Promise<TemplateRow | undefined> {
  const [row] = await tx.insert(aiPromptTemplates).values(values).returning()
  return row
}

/* ──────────────────────────────────────────────────────────── outputs */

/** The newest hundred outputs, optionally of one surface. */
export function listOutputs(tx: Tx, orgId: string, surface: string | undefined): Promise<OutputRow[]> {
  return tx
    .select()
    .from(aiOutputs)
    .where(and(eq(aiOutputs.orgId, orgId), surface ? eq(aiOutputs.surface, surface) : undefined))
    .orderBy(desc(aiOutputs.createdAt), desc(aiOutputs.id))
    .limit(100)
}

/* ───────────────────────────────────────────────────────── automation */

export function listRules(tx: Tx, orgId: string): Promise<RuleRow[]> {
  return tx
    .select()
    .from(automationRules)
    .where(and(eq(automationRules.orgId, orgId), isNull(automationRules.deletedAt)))
    .orderBy(automationRules.createdAt)
}

export async function findRule(tx: Tx, orgId: string, id: string): Promise<RuleRow | undefined> {
  const [row] = await tx
    .select()
    .from(automationRules)
    .where(and(eq(automationRules.id, id), eq(automationRules.orgId, orgId), isNull(automationRules.deletedAt)))
    .limit(1)
  return row
}

export async function insertRule(tx: Tx, values: typeof automationRules.$inferInsert): Promise<RuleRow | undefined> {
  const [row] = await tx.insert(automationRules).values(values).returning()
  return row
}

export async function updateRule(
  tx: Tx,
  id: string,
  values: Partial<typeof automationRules.$inferInsert>,
): Promise<RuleRow | undefined> {
  const [row] = await tx.update(automationRules).set(values).where(eq(automationRules.id, id)).returning()
  return row
}

/** Soft delete; returns nothing, as the route's statement never did. */
export async function softDeleteRule(tx: Tx, id: string, userId: string): Promise<void> {
  await tx
    .update(automationRules)
    .set({ deletedAt: new Date(), enabled: false, updatedBy: userId })
    .where(eq(automationRules.id, id))
}

export function listRuns(tx: Tx, orgId: string): Promise<RunRow[]> {
  return tx
    .select()
    .from(automationRuns)
    .where(eq(automationRuns.orgId, orgId))
    .orderBy(desc(automationRuns.createdAt), desc(automationRuns.id))
    .limit(100)
}
