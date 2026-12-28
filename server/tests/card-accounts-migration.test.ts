/** The `_card_accounts_per_branch` migration moves the one Moyasar account a
 *  workshop could store on its integration row into `card_accounts`.
 *
 *  A scratch database is built to the migration before it and given two
 *  workshops as the old release left them. Then the rest of the migrations run
 *  as a deploy would, and the move once more as a role that is no superuser,
 *  because the test database's superuser skips row-level security.
 *  The migration is found by name, because its number moves at merge. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'

const SUFFIX = '_card_accounts'
const DB = `${(process.env.TEST_DATABASE ?? 'salis_auto_test')
  .toLowerCase()
  .replace(/[^a-z0-9_]/g, '_')
  .slice(0, 63 - SUFFIX.length)}${SUFFIX}`
const ORG_A = '01JCRDMIGORGA0000000000001'
const ORG_B = '01JCRDMIGORGB0000000000001'
const migrations = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'drizzle')

const swap = (url: string, database: string): string => {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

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

  partial = mkdtempSync(join(tmpdir(), 'card-mig-'))
  cpSync(migrations, partial, { recursive: true })
  const journalPath = join(partial, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number; tag: string }[] }
  const at = journal.entries.findIndex((entry) => entry.tag.endsWith('_card_accounts_per_branch'))
  expect(at).toBeGreaterThan(0)
  journal.entries = journal.entries.slice(0, at)
  writeFileSync(journalPath, JSON.stringify(journal))

  client = postgres(swap(base, DB), { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: partial })

  /* One connection, so a session setting covers the inserts and the reads. */
  await client`select set_config('app.scope', 'platform', false)`
  for (const [id, slug] of [[ORG_A, 'card-a'], [ORG_B, 'card-b']] as const) {
    await client`insert into organizations (id, name, slug) values (${id}, ${slug}, ${slug})`
  }
  /* A stored its account, turned it on and replaced it once: OLDACCOUNT. B
   * only ever recorded a payment on an account it has since removed. */
  await client`
    insert into integrations (id, org_id, name, provider_key, status, credentials_sealed, credentials_digest,
                              card_account_ref, card_payments_enabled, card_checked_digest, health_ok, health_mode, health_checked_at)
    values ('INT_A', ${ORG_A}, 'Card gateway', 'card_gateway', 'sandbox', 'sealed-a', 'digest-a', 'ACCOUNT_A', true, 'digest-a', true, 'sandbox', now()),
           ('INT_B', ${ORG_B}, 'Card gateway', 'card_gateway', 'not_connected', null, null, 'ACCOUNT_B', false, null, null, null, null)`
  await client`
    insert into invoices (id, org_id, code, customer_name, due_date)
    values ('INV_A', ${ORG_A}, 'INV-1', 'Payer', '2026-12-31'),
           ('INV_B', ${ORG_B}, 'INV-1', 'Payer', '2026-12-31')`
  for (const [id, org, invoice, account] of [
    ['GP1', ORG_A, 'INV_A', 'ACCOUNT_A'],
    ['GP2', ORG_A, 'INV_A', 'OLDACCOUNT'],
    ['GP3', ORG_B, 'INV_B', 'GONE_FROM_B'],
    ['GP4', ORG_B, 'INV_B', null],
  ] as const) {
    await client`
      insert into gateway_payments (id, org_id, invoice_id, provider, mode, status, currency, amount_halalas, account_ref)
      values (${id}, ${org}, ${invoice}, 'moyasar', 'hosted', 'failed', 'SAR', 100, ${account})`
  }

  await client`select set_config('app.scope', '', false)`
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

describe('card accounts stored before the move', () => {
  it('keep their id and keys, switched off and linked to no branch', async () => {
    const rows = await client`
      select id, org_id, name, credentials_sealed, credentials_digest, payments_enabled, health_ok, closed_at is not null as closed
        from card_accounts order by id`
    expect([...rows]).toEqual([
      { id: 'ACCOUNT_A', org_id: ORG_A, name: 'Moyasar', credentials_sealed: 'sealed-a', credentials_digest: 'digest-a', payments_enabled: false, health_ok: true, closed: false },
      { id: 'GONE_FROM_B', org_id: ORG_B, name: 'Earlier Moyasar account FROM_B', credentials_sealed: null, credentials_digest: null, payments_enabled: false, health_ok: null, closed: true },
      { id: 'OLDACCOUNT', org_id: ORG_A, name: 'Earlier Moyasar account CCOUNT', credentials_sealed: null, credentials_digest: null, payments_enabled: false, health_ok: null, closed: true },
    ])
    expect(await client`select id from branch_card_accounts`).toHaveLength(0)
  })

  it('leave no second copy of the keys, and every payment with the account it had', async () => {
    const old = await client`
      select status, credentials_sealed, credentials_digest, card_payments_enabled from integrations order by id`
    expect([...old]).toEqual(Array(2).fill({ status: 'not_connected', credentials_sealed: null, credentials_digest: null, card_payments_enabled: false }))
    const paid = await client`select id, account_ref from gateway_payments order by id`
    expect(paid.map((row) => row.account_ref)).toEqual(['ACCOUNT_A', 'OLDACCOUNT', 'GONE_FROM_B', null])
  })

  it('cannot be named by another workshop’s payment', async () => {
    await expect(client`update gateway_payments set account_ref = 'ACCOUNT_A' where id = 'GP4'`).rejects.toThrow(/gateway_payments_account_fk/)
  })

  it('are moved for a role that the forced policies bind too', async () => {
    const tag = (JSON.parse(readFileSync(join(migrations, 'meta', '_journal.json'), 'utf8')) as { entries: { tag: string }[] })
      .entries.find((entry) => entry.tag.endsWith('_card_accounts_per_branch'))!.tag
    const move = readFileSync(join(migrations, `${tag}.sql`), 'utf8')
      .split('--> statement-breakpoint')
      .find((part) => part.includes('INSERT INTO card_accounts')) as string
    const rolledBack = new Error('rolled back on purpose')
    let moved: unknown[] = []
    await client.begin(async (tx) => {
      await tx`insert into organizations (id, name, slug) values ('ORG_C', 'card-c', 'card-c')`
      await tx`
        insert into integrations (id, org_id, name, provider_key, status, credentials_sealed, credentials_digest, card_account_ref)
        values ('INT_C', 'ORG_C', 'Card gateway', 'card_gateway', 'needs_credentials', 'sealed-c', 'digest-c', 'ACCOUNT_C')`
      await tx.unsafe('create role card_move_probe nologin nosuperuser nobypassrls')
      await tx.unsafe('grant usage on schema public to card_move_probe')
      await tx.unsafe('grant select on all tables in schema public to card_move_probe')
      await tx.unsafe('grant select, insert, update on integrations to card_move_probe')
      /* Owned, as on a real server, and without the foreign key it is to add. */
      await tx.unsafe('alter table gateway_payments drop constraint gateway_payments_account_fk')
      await tx.unsafe('alter table card_accounts owner to card_move_probe')
      await tx.unsafe('alter table gateway_payments owner to card_move_probe')
      await tx`select set_config('app.scope', '', true)`
      await tx.unsafe('set local role card_move_probe')
      expect(await tx`select id from card_accounts`).toHaveLength(0)
      await tx.unsafe(move)
      await tx.unsafe('reset role')
      expect(await tx`select convalidated from pg_constraint where conname = 'gateway_payments_account_fk'`).toEqual([{ convalidated: true }])
      moved = [...await tx`select org_id, credentials_sealed from card_accounts where id = 'ACCOUNT_C'`]
      throw rolledBack
    }).catch((error: unknown) => {
      if (error !== rolledBack) throw error
    })
    expect(moved).toEqual([{ org_id: 'ORG_C', credentials_sealed: 'sealed-c' }])
  })
})
