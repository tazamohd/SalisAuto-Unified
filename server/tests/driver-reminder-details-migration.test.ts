/** The `_driver_reminder_details` migration takes the driver's name and the
 *  date off the reminders already in the shared inbox.
 *
 *  A scratch database is built to the migration before it and given the rows
 *  the old sweep filed, in two organizations. Then the rest of the migrations
 *  run, as a deploy would. The migration is found by name, not number, because
 *  its number moves when it is renumbered at merge. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'

const SUFFIX = '_driver_reminder'
const DB = `${(process.env.TEST_DATABASE ?? 'salis_auto_test')
  .toLowerCase()
  .replace(/[^a-z0-9_]/g, '_')
  .slice(0, 63 - SUFFIX.length)}${SUFFIX}`
const ORG_A = '01JDRVMIGORGA0000000000001'
const ORG_B = '01JDRVMIGORGB0000000000001'
const OLD_TITLE = 'A document is close to its expiry date'
const migrations = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'drizzle')

const swap = (url: string, database: string): string => {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

const alerts = [
  { id: 'AL1', org: ORG_A, kind: 'driver', label: 'Driver One', document: 'iqama', expires: '2026-12-20' },
  { id: 'AL2', org: ORG_A, kind: 'vehicle', label: 'EXR 1001', document: 'registration', expires: '2026-12-20' },
  { id: 'AL3', org: ORG_B, kind: 'driver', label: 'Driver Two', document: 'driving_licence', expires: '2026-12-21' },
]
const inbox = [
  { id: 'N1', org: ORG_A, title: OLD_TITLE, message: 'Driver One — 2026-12-20', deleted: false },
  { id: 'N2', org: ORG_A, title: OLD_TITLE, message: 'EXR 1001 — 2026-12-20', deleted: false },
  { id: 'N3', org: ORG_B, title: OLD_TITLE, message: 'Driver Two — 2026-12-21', deleted: true },
  /* Another organization's driver is no reason to change this one. */
  { id: 'N5', org: ORG_B, title: OLD_TITLE, message: 'Driver One — 2026-12-20', deleted: false },
  /* The same words under another title are not a reminder. */
  { id: 'N4', org: ORG_A, title: 'Invoice paid in full', message: 'Driver One — 2026-12-20', deleted: false },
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

  partial = mkdtempSync(join(tmpdir(), 'driver-mig-'))
  cpSync(migrations, partial, { recursive: true })
  const journalPath = join(partial, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number; tag: string }[] }
  const at = journal.entries.findIndex((entry) => entry.tag.endsWith('_driver_reminder_details'))
  expect(at).toBeGreaterThan(0)
  journal.entries = journal.entries.slice(0, at)
  writeFileSync(journalPath, JSON.stringify(journal))

  client = postgres(swap(base, DB), { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: partial })

  /* One connection, so a session setting covers the inserts and the reads. */
  await client`select set_config('app.scope', 'platform', false)`
  for (const [id, slug] of [[ORG_A, 'driver-a'], [ORG_B, 'driver-b']] as const) {
    await client`insert into organizations (id, name, slug) values (${id}, ${slug}, ${slug})`
  }
  for (const a of alerts) {
    await client`
      insert into expiry_alerts (id, org_id, subject_kind, subject_id, subject_label, document_id, kind,
                                 expiry_date, threshold_days, days_left_at_fire, severity)
      values (${a.id}, ${a.org}, ${a.kind}, ${a.id}, ${a.label}, ${a.id}, ${a.document}, ${a.expires}, 7, 7, 'critical')`
  }
  for (const n of inbox) {
    await client`
      insert into notifications (id, org_id, category, severity, title, message, deleted_at)
      values (${n.id}, ${n.org}, 'system', 'warning', ${n.title}, ${n.message},
              ${n.deleted ? '2026-12-22T09:00:00Z' : null})`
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

describe('driver reminders already in the inbox', () => {
  it('lose the name and the date, deleted ones included, and nothing else changes', async () => {
    const rows = await client`select id, title, message from notifications order by id`
    const redacted = { title: 'A driver document is close to its expiry date', message: '—' }
    expect([...rows]).toEqual([
      { id: 'N1', ...redacted },
      { id: 'N2', title: OLD_TITLE, message: 'EXR 1001 — 2026-12-20' },
      { id: 'N3', ...redacted },
      { id: 'N4', title: 'Invoice paid in full', message: 'Driver One — 2026-12-20' },
      { id: 'N5', title: OLD_TITLE, message: 'Driver One — 2026-12-20' },
    ])
  })
})
