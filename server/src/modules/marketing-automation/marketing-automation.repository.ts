/** Marketing automation: every query behind the rules, the audience a rule
 *  resolves to, and the append-only log of runs.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. Reads run under the
 *  caller's RLS, as the route always did.
 */
import { and, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { customers, marketingAutomationRules, marketingAutomationRuns, vehicles } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type RuleRow = typeof marketingAutomationRules.$inferSelect
export type RunRow = typeof marketingAutomationRuns.$inferSelect

export interface Recipient {
  id: string
  name: string
  phone: string
}

export interface LastRunRow {
  rule_id: string
  status: string
  created_at: string | Date
  runs: number
}

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────────────────── rules */

export function listRules(tx: Tx, limit: number): Promise<RuleRow[]> {
  return tx
    .select()
    .from(marketingAutomationRules)
    .where(isNull(marketingAutomationRules.deletedAt))
    .orderBy(desc(marketingAutomationRules.createdAt))
    .limit(limit)
}

/** The newest run of every rule, with how many runs each has had. */
export function lastRunPerRule(tx: Tx): Promise<LastRunRow[]> {
  return rows<LastRunRow>(
    tx,
    sql`
      select distinct on (rule_id) rule_id, status, created_at,
             count(*) over (partition by rule_id)::int as runs
        from ${marketingAutomationRuns}
       order by rule_id, created_at desc, id desc
    `,
  )
}

export async function findRule(tx: Tx, id: string, options: { forUpdate?: boolean } = {}): Promise<RuleRow | undefined> {
  const base = tx
    .select()
    .from(marketingAutomationRules)
    .where(and(eq(marketingAutomationRules.id, id), isNull(marketingAutomationRules.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  return found[0]
}

export async function insertRule(tx: Tx, values: typeof marketingAutomationRules.$inferInsert): Promise<RuleRow | undefined> {
  const [row] = await tx.insert(marketingAutomationRules).values(values).returning()
  return row
}

export async function updateRule(
  tx: Tx,
  id: string,
  values: Partial<typeof marketingAutomationRules.$inferInsert>,
): Promise<RuleRow | undefined> {
  const [row] = await tx.update(marketingAutomationRules).set(values).where(eq(marketingAutomationRules.id, id)).returning()
  return row
}

/* ───────────────────────────────────────────────────────────────── runs */

export function listRuns(tx: Tx, ruleId: string, limit: number): Promise<RunRow[]> {
  return tx
    .select()
    .from(marketingAutomationRuns)
    .where(ruleId ? eq(marketingAutomationRuns.ruleId, ruleId) : undefined)
    .orderBy(desc(marketingAutomationRuns.createdAt), desc(marketingAutomationRuns.id))
    .limit(limit)
}

export async function insertRun(tx: Tx, values: typeof marketingAutomationRuns.$inferInsert): Promise<RunRow | undefined> {
  const [run] = await tx.insert(marketingAutomationRuns).values(values).returning()
  return run
}

/* ───────────────────────────────────────────────────────────── audience */

/** The customer predicate (alias `c`) for a trigger, or `undefined` for a
 *  trigger with nothing to resolve against. */
function audiencePredicate(trigger: string, days: number): SQL | undefined {
  switch (trigger) {
    case 'inactive_days':
      return sql`c.last_visit_at is not null and c.last_visit_at < now() - make_interval(days => ${days})`
    case 'after_visit':
      return sql`c.last_visit_at is not null
        and (c.last_visit_at at time zone 'Asia/Riyadh')::date
            = ((now() at time zone 'Asia/Riyadh')::date - ${days}::int)`
    case 'service_due':
      return sql`exists (
        select 1 from ${vehicles} v
         where v.customer_id = c.id and v.deleted_at is null
           and v.last_service_at is not null
           and v.last_service_at < now() - make_interval(days => ${days}))`
    default:
      return undefined
  }
}

/** The audience a trigger resolves to, under the caller's RLS: `matched` over
 *  everyone, `recipients` the first `limit` of them by id. `undefined` for a
 *  trigger with nothing to resolve against. */
export async function resolveAudience(
  tx: Tx,
  trigger: string,
  days: number,
  limit: number,
): Promise<{ matched: number | string | null | undefined; recipients: Recipient[] } | undefined> {
  const predicate = audiencePredicate(trigger, days)
  if (!predicate) return undefined
  const [count] = await rows<{ matched: number }>(
    tx,
    sql`select count(*)::int as matched from ${customers} c where c.deleted_at is null and ${predicate}`,
  )
  const recipients = await rows<Recipient>(
    tx,
    sql`select c.id, c.name, c.phone from ${customers} c
         where c.deleted_at is null and ${predicate}
         order by c.id
         limit ${limit}`,
  )
  return { matched: count?.matched, recipients }
}
