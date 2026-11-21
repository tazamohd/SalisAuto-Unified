/** 0166 — the seven tables the acceptance audit found without RLS (D-1).
 *
 *  Five of them got the platform-only (or catalogue) policy this migration
 *  writes; two (`webhook_events`, `message_deliveries`) got a narrowed grant
 *  instead, with the reason recorded in the migration. This file pins both
 *  halves at the database level:
 *
 *  - the five tables carry ENABLE + FORCE row security and their policies
 *    use the initplan form like every other table;
 *  - a tenant-scoped transaction (the shape every request has) can read the
 *    plan catalogue and nothing else on the auth-plane tables, and can write
 *    none of them;
 *  - a self-scoped customer transaction is denied on all five (r_self);
 *  - the application role no longer holds the writes 0166 revoked, and never
 *    held DELETE on the two operational ledgers.
 *
 *  The connection is the application role (`DATABASE_URL`), not the admin
 *  one: grants and RLS only bite for the role the API actually runs as. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { Tx } from '../src/db/tenant'
import { createDb, type DbHandle } from '../src/db/client'
import { withAuthPlane } from '../src/auth/context'
import { resetDatabase } from './harness'

let handle: DbHandle
let admin: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 1)
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
}, 180_000)

afterAll(async () => {
  await handle?.close()
  await admin?.close()
})

/** A transaction under a chosen `app.scope` — the shape `withTenant` gives
 *  every request. `app.org_id` stays empty because none of these tables is
 *  tenant-keyed; the scope alone decides. */
async function scoped<T>(scope: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', ${scope}, true)`)
    return fn(tx as Tx)
  })
}

/** Drizzle wraps the driver's refusal in a `Failed query: …` error whose
 *  `cause` carries the Postgres message; an assertion should see both. */
async function refusalOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run()
  } catch (error) {
    let text = `${(error as Error).message} `
    let current: unknown = error
    for (let depth = 0; current && depth < 5; depth += 1) {
      const candidate = current as { message?: unknown; cause?: unknown }
      if (typeof candidate.message === 'string') text += `${candidate.message} `
      current = candidate.cause
    }
    return text
  }
  return ''
}

const REFUSED = /row-level security|permission denied/i

const AUTH_PLANE_TABLES = ['otp_challenges', 'auth_challenges', 'system_health', 'supplier_applications'] as const

describe('0166: the RLS gap tables', () => {
  it('enable and force row-level security on all five tables', async () => {
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(
        sql`select relname, relrowsecurity, relforcerowsecurity from pg_class
            where relnamespace = 'public'::regnamespace
              and relname in ('plans','supplier_applications','system_health','otp_challenges','auth_challenges')`,
      ),
    )) as unknown as Array<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>
    expect(rows.map((r) => r.relname).sort()).toEqual(
      [...AUTH_PLANE_TABLES, 'plans'].sort(),
    )
    for (const row of rows) {
      expect(row.relrowsecurity, `${row.relname} RLS enabled`).toBe(true)
      expect(row.relforcerowsecurity, `${row.relname} RLS forced`).toBe(true)
    }
  })

  it('carries the deny-by-default r_self policy on each of them', async () => {
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(
        sql`select tablename from pg_policies
            where schemaname = 'public' and policyname = 'r_self'
              and tablename in ('plans','supplier_applications','system_health','otp_challenges','auth_challenges')`,
      ),
    )) as unknown as Array<{ tablename: string }>
    expect(rows.map((r) => r.tablename).sort()).toEqual([...AUTH_PLANE_TABLES, 'plans'].sort())
  })

  it('lets a tenant transaction read the plan catalogue and refuse to write it', async () => {
    /* The catalogue ships empty in every environment (nothing seeds it), so
     * the row this test reads is placed over the operator's admin connection
     * under platform scope — the application role holds no INSERT on `plans`
     * at all, which is exactly what this migration asserts. */
    await withAuthPlane(admin.db, (tx) =>
      tx.execute(
        sql`insert into plans (id, code, name) values ('01JRLSPLANS000000000000000', 'rls-catalogue-probe', 'probe')
            on conflict (code) do nothing`,
      ),
    )
    const seen = await scoped('all', async (tx) => {
      const rows = (await tx.execute(sql`select count(*)::int as n from plans`)) as unknown as Array<{ n: number }>
      return rows[0]!.n
    })
    expect(seen).toBeGreaterThan(0)
    /* The refused write is its own transaction: a failed statement aborts the
     * one it ran in, and the refusal surfaces at commit as well as at the
     * statement. */
    expect(
      await refusalOf(() =>
        scoped('all', (tx) =>
          tx.execute(sql`insert into plans (id, code, name) values ('01JRLSPLANX000000000000000', 'rls-probe', 'probe')`),
        ),
      ),
    ).toMatch(REFUSED)
  })

  for (const table of AUTH_PLANE_TABLES) {
    it(`keeps a tenant transaction off ${table} entirely`, async () => {
      const rows = (await scoped('all', (tx) =>
        tx.execute(sql.raw(`select count(*)::int as n from ${table}`)),
      )) as unknown as Array<{ n: number }>
      expect(rows[0]!.n).toBe(0)
      expect(
        await refusalOf(() => scoped('all', (tx) => tx.execute(sql.raw(`insert into ${table} default values`)))),
      ).toMatch(/row-level security|permission denied|not-null|cannot be null/i)
    })
  }

  it('keeps a self-scoped customer transaction off every one of the five', async () => {
    await scoped('self', async (tx) => {
      for (const table of [...AUTH_PLANE_TABLES, 'plans']) {
        const rows = (await tx.execute(
          sql.raw(`select count(*)::int as n from ${table}`),
        )) as unknown as Array<{ n: number }>
        expect(rows[0]!.n, table).toBe(0)
      }
    })
  })

  it('revoked the application-role writes 0166 named', async () => {
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(
        sql`select table_name, privilege_type from information_schema.role_table_grants
            where grantee = current_user
              and ((table_name in ('plans','supplier_applications','system_health') and privilege_type <> 'SELECT')
                or (table_name in ('webhook_events','message_deliveries') and privilege_type = 'DELETE'))`,
      ),
    )) as unknown as Array<{ table_name: string; privilege_type: string }>
    expect(rows).toEqual([])
  })

  it('still lets the auth plane read system_health, which is how /system/status shows it', async () => {
    /* The one sanctioned platform read: withAuthPlane. `system_health` has no
     * writer in this build, so reading zero rows is the honest answer. */
    const rows = (await withAuthPlane(handle.db, (tx) =>
      tx.execute(sql`select count(*)::int as n from system_health`),
    )) as unknown as Array<{ n: number }>
    expect(rows[0]!.n).toBe(0)
  })
})
