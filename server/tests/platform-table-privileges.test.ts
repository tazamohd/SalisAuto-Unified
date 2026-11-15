/** Migration 0156, exercised as the non-superuser application role. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { createDb, type DbHandle } from '../src/db/client'
import { resetDatabase } from './harness'

let app: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  app = createDb(env.DATABASE_URL)
}, 120_000)

afterAll(async () => {
  if (app) await app.close()
})

function pgCode(error: unknown): string {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: unknown; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate.code
    current = candidate.cause
  }
  return 'unknown'
}

async function inScope(scope: 'platform' | 'all' | 'self' | 'external', statement: ReturnType<typeof sql>) {
  try {
    return await app.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', ${scope}, true)`)
      const rows = await tx.execute(statement)
      return { code: null, rows: rows as unknown as Array<Record<string, unknown>> }
    })
  } catch (error) {
    return { code: pgCode(error), rows: [] }
  }
}

async function withoutScope(statement: ReturnType<typeof sql>) {
  const rows = await app.db.execute(statement)
  return rows as unknown as Array<Record<string, unknown>>
}

const planId = ulid()
const healthId = ulid()

beforeAll(async () => {
  expect(
    await inScope('platform', sql`insert into plans (id, code, name) values (${planId}, ${`test-${planId}`}, 'Privilege test')`),
  ).toMatchObject({ code: null })
  expect(
    await inScope('platform', sql`insert into system_health (id, notes) values (${healthId}, 'Privilege test')`),
  ).toMatchObject({ code: null })
})

describe('staff-readable global catalogues', () => {
  it.each(['plans', 'system_health'])('%s remains readable in a staff scope', async (table) => {
    const id = table === 'plans' ? planId : healthId
    const result = await inScope('all', sql`select id from ${sql.identifier(table)} where id = ${id}`)
    expect(result.code).toBeNull()
    expect(result.rows).toHaveLength(1)
  })

  it.each(['plans', 'system_health'])('%s refuses a tenant-scoped insert', async (table) => {
    const id = ulid()
    const statement =
      table === 'plans'
        ? sql`insert into plans (id, code, name) values (${id}, ${`denied-${id}`}, 'Denied')`
        : sql`insert into system_health (id, notes) values (${id}, 'Denied')`
    expect((await inScope('all', statement)).code).toBe('42501')
  })

  it('does not treat an unset scope as staff', async () => {
    expect(await withoutScope(sql`select id from plans where id = ${planId}`)).toEqual([])
    expect(await withoutScope(sql`select id from system_health where id = ${healthId}`)).toEqual([])
  })

  it.each(['self', 'external'] as const)('%s cannot read the staff catalogues', async (scope) => {
    expect((await inScope(scope, sql`select id from plans where id = ${planId}`)).rows).toEqual([])
    expect((await inScope(scope, sql`select id from system_health where id = ${healthId}`)).rows).toEqual([])
  })
})

const platformCases = [
  {
    table: 'supplier_applications',
    insert: (id: string) => sql`insert into supplier_applications (id, company, contact_name, phone, email)
      values (${id}, 'Privilege test', 'Test', '+966500000000', ${`${id}@example.test`})`,
  },
  {
    table: 'otp_challenges',
    insert: (id: string) => sql`insert into otp_challenges (id, channel, destination, code_hash, expires_at)
      values (${id}, 'email', ${`${id}@example.test`}, 'not-a-real-hash', now() + interval '10 minutes')`,
  },
  {
    table: 'auth_challenges',
    insert: (id: string) => sql`insert into auth_challenges (id, purpose, challenge, expires_at)
      values (${id}, 'sso', ${id}, now() + interval '10 minutes')`,
  },
  {
    table: 'webhook_events',
    insert: (id: string) => sql`insert into webhook_events (id, provider, event_id, event_type, outcome)
      values (${id}, 'test', ${id}, 'test', 'ignored')`,
  },
  {
    table: 'message_deliveries',
    insert: (id: string) => sql`insert into message_deliveries
      (id, channel, purpose, recipient_hash, recipient_masked, provider)
      values (${id}, 'email', 'test', ${id.padEnd(64, 'x').slice(0, 64)}, '***@example.test', 'test')`,
  },
]

describe('platform-only global tables', () => {
  it.each(platformCases)('$table permits the control-plane write and hides it from tenants', async ({ table, insert }) => {
    const id = ulid()
    expect((await inScope('platform', insert(id))).code).toBeNull()

    const tenantRead = await inScope('all', sql`select id from ${sql.identifier(table)} where id = ${id}`)
    expect(tenantRead.code).toBeNull()
    expect(tenantRead.rows).toEqual([])

    expect((await inScope('all', insert(ulid()))).code).toBe('42501')
  })
})
