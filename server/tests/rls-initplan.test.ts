/** RLS predicates evaluate the tenant context once per statement (DEF-012).
 *
 *  0078 rewrote every policy so `app_org()`, `app_scope()`, `app_branch()`,
 *  `app_user()` and `app_customer()` are called as scalar subqueries —
 *  `(SELECT app_org())` — which PostgreSQL evaluates once as an InitPlan
 *  instead of once per row. Measured on a 150k-row table, a tenant's
 *  `count(*)` went from 440 ms to 33 ms. A policy added later in the bare
 *  form would quietly bring the per-row cost back on its table, so this
 *  fails on any policy, USING or WITH CHECK, that calls one bare. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { createDb, type DbHandle } from '../src/db/client'
import { withAuthPlane } from '../src/auth/context'
import { resetDatabase } from './harness'

let handle: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
}, 180_000)

afterAll(async () => {
  await handle?.close()
})

/** A call not already the body of `( SELECT app_x() AS app_x)`. */
const BARE_CALL = /(?<!SELECT )\bapp_(org|branch|user|scope|customer)\(\)/

interface PolicyRow {
  tablename: string
  policyname: string
  qual: string | null
  with_check: string | null
}

describe('row-level security policies', () => {
  it('call every app_*() context function as a scalar subquery', async () => {
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public'`),
    )) as unknown as PolicyRow[]
    expect(rows.length).toBeGreaterThan(500)
    const bare = rows
      .filter((row) => BARE_CALL.test(row.qual ?? '') || BARE_CALL.test(row.with_check ?? ''))
      .map((row) => `${row.tablename}.${row.policyname}`)
    expect(bare, `policies calling app_*() per row: ${bare.join(', ')}`).toEqual([])
  })

  it('still reference the tenant context — the rewrite kept every predicate', async () => {
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select count(*)::int as n from pg_policies where schemaname = 'public' and policyname = 'p_tenant' and qual like '%SELECT app_org()%'`),
    )) as unknown as Array<{ n: number }>
    expect(rows[0]!.n).toBeGreaterThan(150)
  })
})
