/** The `_erased_login_cannot_sign_in` migration finishes the erasures made
 *  before the eraser cleared the phone.
 *
 *  A scratch database is built to the migration before it and given accounts
 *  as the old eraser left them. Then the rest of the migrations run, as a
 *  deploy would. The migration is found by name, not number, because its
 *  number moves when it is renumbered at merge. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'

const SUFFIX = '_erased_login'
const DB = `${(process.env.TEST_DATABASE ?? 'salis_auto_test')
  .toLowerCase()
  .replace(/[^a-z0-9_]/g, '_')
  .slice(0, 63 - SUFFIX.length)}${SUFFIX}`
const ORG_A = '01JERASEMIGORGA00000000001'
const ORG_B = '01JERASEMIGORGB00000000001'
const migrations = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'drizzle')

const swap = (url: string, database: string): string => {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

const accounts = [
  { id: 'ERASED', org: ORG_A, role: 'customer', phone: '+966500000001', expires: null },
  { id: 'ENDED', org: ORG_A, role: 'customer', phone: '+966500000002', expires: '2026-01-01T00:00:00Z' },
  /* Never erased, though a ledger row of another organization or another class names its id. */
  { id: 'LIVE', org: ORG_A, role: 'customer', phone: '+966500000003', expires: null },
  { id: 'STAFF', org: ORG_A, role: 'advisor', phone: '+966500000004', expires: null },
]
const ledger = [
  { id: 'L1', org: ORG_A, dataClass: 'portal_login', source: 'ERASED' },
  { id: 'L2', org: ORG_A, dataClass: 'portal_login', source: 'ENDED' },
  { id: 'L3', org: ORG_B, dataClass: 'portal_login', source: 'LIVE' },
  { id: 'L4', org: ORG_A, dataClass: 'customer_contact', source: 'LIVE' },
  { id: 'L5', org: ORG_A, dataClass: 'portal_login', source: 'STAFF' },
]

let base = ''
let client: ReturnType<typeof postgres>
let partial = ''

beforeAll(async () => {
  loadDotEnvFile()
  const env = loadEnv()
  base = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.unsafe(`create database ${DB}`)
  await maintenance.end({ timeout: 5 })

  partial = mkdtempSync(join(tmpdir(), 'erased-mig-'))
  cpSync(migrations, partial, { recursive: true })
  const journalPath = join(partial, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number; tag: string }[] }
  const at = journal.entries.findIndex((entry) => entry.tag.endsWith('_erased_login_cannot_sign_in'))
  expect(at).toBeGreaterThan(0)
  journal.entries = journal.entries.slice(0, at)
  writeFileSync(journalPath, JSON.stringify(journal))

  client = postgres(swap(base, DB), { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: partial })

  /* One connection, so a session setting covers the inserts and the reads. */
  await client`select set_config('app.scope', 'platform', false)`
  for (const [id, slug] of [[ORG_A, 'erased-a'], [ORG_B, 'erased-b']] as const) {
    await client`insert into organizations (id, name, slug) values (${id}, ${slug}, ${slug})`
  }
  for (const a of accounts) {
    const customer = a.role === 'customer' ? `C-${a.id}` : null
    if (customer) {
      await client`insert into customers (id, org_id, name, phone, type) values (${customer}, ${a.org}, ${a.id}, ${a.phone}, 'individual')`
    }
    await client`
      insert into users (id, org_id, email, name, role, customer_id, phone, status, expires_at)
      values (${a.id}, ${a.org}, ${`${a.id.toLowerCase()}@example.test`}, ${a.id}, ${a.role}, ${customer}, ${a.phone}, 'active', ${a.expires})`
    await client`
      insert into user_sessions (id, org_id, user_id, refresh_token_hash, family_id, expires_at)
      values (${`S-${a.id}`}, ${a.org}, ${a.id}, ${`hash-${a.id}`}, ${`F-${a.id}`}, now() + interval '30 days')`
  }
  for (const l of ledger) {
    await client`
      insert into retention_erasures (id, org_id, data_class, source_table, source_id, action, run_id)
      values (${l.id}, ${l.org}, ${l.dataClass}, 'users', ${l.source}, 'anonymise', 'RUN')`
  }

  await migrate(db, { migrationsFolder: migrations })
  await client`select set_config('app.scope', 'platform', false)`
}, 120_000)

afterAll(async () => {
  await client?.end({ timeout: 5 })
  if (partial) rmSync(partial, { recursive: true, force: true })
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.end({ timeout: 5 })
})

describe('accounts erased before the eraser cleared the phone', () => {
  it('lose the phone, the open session and the way back in, and no other account changes', async () => {
    const rows = await client`
      select u.id, u.phone, u.expires_at <= now() as ended, s.revoked_at is not null as revoked
        from users u join user_sessions s on s.user_id = u.id order by u.id`
    expect([...rows]).toEqual([
      { id: 'ENDED', phone: null, ended: true, revoked: true },
      { id: 'ERASED', phone: null, ended: true, revoked: true },
      { id: 'LIVE', phone: '+966500000003', ended: null, revoked: false },
      { id: 'STAFF', phone: '+966500000004', ended: null, revoked: false },
    ])
  })

  it('keeps an end date that had already passed', async () => {
    const [row] = await client`select expires_at from users where id = 'ENDED'`
    expect(new Date(row!.expires_at as string).toISOString()).toBe('2026-01-01T00:00:00.000Z')
  })
})
