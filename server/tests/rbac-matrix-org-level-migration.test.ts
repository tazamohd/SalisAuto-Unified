/** `drizzle/0195` lifts permission overrides off the branch they were written
 *  from.
 *
 *  A scratch database is built to the migration before it and given what the
 *  old editor left behind, in two organizations: cells stamped with a branch,
 *  an organization-level cell, and a stamped cell superseded by a live one.
 *  Then the rest of the migrations run, as a deploy would. The migration is
 *  found by name, not number, because its number moves when it is renumbered
 *  at merge. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnvFile, loadEnv } from '../src/env'

const SUFFIX = '_rbac_org_level'
const DB = `${(process.env.TEST_DATABASE ?? 'salis_auto_test')
  .toLowerCase()
  .replace(/[^a-z0-9_]/g, '_')
  .slice(0, 63 - SUFFIX.length)}${SUFFIX}`
const ORG_A = '01JRBACMIGORGA000000000001'
const ORG_B = '01JRBACMIGORGB000000000001'
const BRANCH_1 = '01JRBACMIGBRANCH0000000001'
const BRANCH_2 = '01JRBACMIGBRANCH0000000002'
const EDITOR = '01JRBACMIGEDITOR0000000001'
const migrations = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'drizzle')

const swap = (url: string, database: string): string => {
  const parsed = new URL(url)
  parsed.pathname = `/${database}`
  return parsed.toString()
}

const cells = [
  { id: 'A1', org: ORG_A, branch: BRANCH_1, module: 'accounting', role: 'manager', actions: '', deleted: false },
  { id: 'A2', org: ORG_A, branch: BRANCH_2, module: 'customers', role: 'manager', actions: 'v', deleted: false },
  { id: 'A3', org: ORG_A, branch: null, module: 'hr', role: 'manager', actions: 'v', deleted: false },
  /* An older A1, replaced: same organization, module and role. */
  { id: 'A4', org: ORG_A, branch: BRANCH_2, module: 'accounting', role: 'manager', actions: 'vx', deleted: true },
  /* What 0194 copied from a stamped `accounting` cell, branch included. */
  { id: 'A6', org: ORG_A, branch: BRANCH_1, module: 'expenses', role: 'manager', actions: '', deleted: false },
  { id: 'B1', org: ORG_B, branch: BRANCH_1, module: 'accounting', role: 'manager', actions: 'v', deleted: false },
]

let base = ''
let client: ReturnType<typeof postgres>
let before: Record<string, unknown>[]
let partial = ''

const readCells = () =>
  client`select id, org_id, module, role, actions, updated_at, updated_by, version, deleted_at
           from rbac_matrix order by id`

beforeAll(async () => {
  loadDotEnvFile()
  const env = loadEnv()
  base = env.DATABASE_ADMIN_URL ?? env.DATABASE_URL
  const maintenance = postgres(swap(base, 'postgres'), { max: 1, onnotice: () => {} })
  await maintenance.unsafe(`drop database if exists ${DB} with (force)`)
  await maintenance.unsafe(`create database ${DB}`)
  await maintenance.end({ timeout: 5 })

  partial = mkdtempSync(join(tmpdir(), 'rbac-mig-'))
  cpSync(migrations, partial, { recursive: true })
  const journalPath = join(partial, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { idx: number; tag: string }[] }
  const at = journal.entries.findIndex((entry) => entry.tag.endsWith('_rbac_matrix_org_level'))
  expect(at).toBeGreaterThan(0)
  journal.entries = journal.entries.slice(0, at)
  writeFileSync(journalPath, JSON.stringify(journal))

  client = postgres(swap(base, DB), { max: 1, onnotice: () => {} })
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: partial })

  /* One connection, so a session setting covers the inserts and the reads. */
  await client`select set_config('app.scope', 'platform', false)`
  for (const [id, slug] of [[ORG_A, 'rbac-a'], [ORG_B, 'rbac-b']] as const) {
    await client`insert into organizations (id, name, slug) values (${id}, ${slug}, ${slug})`
  }
  for (const c of cells) {
    await client`
      insert into rbac_matrix (id, org_id, branch_id, module, role, actions, updated_by, version, updated_at, deleted_at)
      values (${c.id}, ${c.org}, ${c.branch}, ${c.module}, ${c.role}, ${c.actions}, ${EDITOR}, 3,
              '2026-11-01T09:00:00Z', ${c.deleted ? '2026-11-02T09:00:00Z' : null})`
  }
  before = [...(await readCells())]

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

describe('0195 — permission overrides become organization-level', () => {
  it('clears the branch of every row, soft-deleted ones included', async () => {
    const [row] = await client`
      select count(*)::int as total, count(branch_id)::int as stamped from rbac_matrix
       where id in ('A1', 'A2', 'A3', 'A4', 'A6', 'B1')`
    expect(row).toEqual({ total: 6, stamped: 0 })
  })

  it('changes nothing else about them', async () => {
    const seeded = new Set(cells.map((c) => c.id))
    const after = (await readCells()).filter((row) => seeded.has(row.id as string))
    expect(after).toEqual(before)
  })

  it('refuses a branch on the table from then on', async () => {
    await expect(
      client`insert into rbac_matrix (id, org_id, branch_id, module, role, actions, updated_by)
             values ('A5', ${ORG_A}, ${BRANCH_1}, 'reports', 'manager', '', ${EDITOR})`,
    ).rejects.toMatchObject({ constraint_name: 'rbac_matrix_org_level_check' })
  })
})
