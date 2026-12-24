/** `POST /data-import/:entity` (BLK-013, pack AH1) — bulk CSV import with a
 *  dry run, on the real database.
 *
 *  The properties pinned here are the ones an importer gets wrong quietly: a
 *  dry run that writes, a real run that half-succeeds, a duplicate discovered
 *  as a constraint failure instead of a row error, a header typo that drops a
 *  column, a price read as a float, and an import that escapes the tenant or
 *  the audit log. The export half is the existing `GET /{collection}/export`
 *  (tests/export.test.ts); the round trip at the end shows the two meet.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { IMPORT_MAX_ROWS } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

interface Result {
  entity: string
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: { line: number; column: string | null; message: string }[]
}

async function importCsv(entity: string, csv: string, opts: { role?: RoleId; dryRun?: boolean; orgId?: string } = {}) {
  const bearer = await harness.token(opts.role ?? 'owner', opts.orgId ? { orgId: opts.orgId, branchId: SEED.otherBranchId } : {})
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/data-import/${entity}?dryRun=${opts.dryRun === false ? 'false' : 'true'}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { csv },
  })
}

async function count(table: 'customers' | 'vehicles' | 'parts', where: string): Promise<number> {
  const rows = (await withAuthPlane(admin.db, (tx) =>
    tx.execute(sql`select count(*)::int as n from ${sql.identifier(table)} where ${sql.raw(where)}`),
  )) as unknown as { n: number }[]
  return rows[0]?.n ?? 0
}

/** A phone unique to this run, so cases never collide with the seed. */
const phone = () => `+966 5${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('dry run', () => {
  it('reports what would be created and writes nothing', async () => {
    const tag = ulid()
    const csv = `﻿name,phone,email,notes\r\n"Dry, ${tag}",${phone()},,"said ""hi"""\r\nSecond ${tag},${phone()},s@example.sa,\r\n`
    const res = await importCsv('customers', csv)
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Result
    expect(body).toMatchObject({ entity: 'customers', dryRun: true, rows: 2, valid: 2, created: 0, errors: [] })
    expect(await count('customers', `name like '%${tag}%'`)).toBe(0)
  })

  it('returns every row\'s errors with the line and column', async () => {
    const csv = [
      'name,sku,priceHalalas,costHalalas,backorderable',
      `Good filter,DRY-${ulid()},1840,1200,false`,
      `Decimal price,DRY-${ulid()},18.40,1200,false`,
      `,DRY-${ulid()},100,1200,maybe`,
      `Negative,DRY-${ulid()},-3,1200,true`,
    ].join('\n')
    const body = (await importCsv('parts', csv)).json() as Result
    expect(body.rows).toBe(4)
    expect(body.valid).toBe(1)
    const at = (line: number) => body.errors.filter((e) => e.line === line).map((e) => e.column)
    expect(at(3)).toEqual(['priceHalalas'])
    expect(at(4)).toContain('backorderable')
    expect(at(5)).toEqual(['priceHalalas'])
    expect(body.errors.find((e) => e.line === 3)?.message).toContain('halalas')
  })

  it('reports duplicates within the file and against existing records as row errors', async () => {
    const p = phone()
    const existing = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select phone from customers where org_id = ${SEED.orgId} limit 1`),
    )) as unknown as { phone: string }[]
    const csv = `name,phone\nFirst,${p}\nCopy,${p}\nClash,"${existing[0]!.phone}"\n`
    const body = (await importCsv('customers', csv)).json() as Result
    expect(body.valid).toBe(1)
    expect(body.errors).toEqual([
      expect.objectContaining({ line: 3, column: 'phone', message: expect.stringContaining('duplicates line 2') }),
      expect.objectContaining({ line: 4, column: 'phone', message: expect.stringContaining('already exists') }),
    ])
  })
})

describe('the file as a whole', () => {
  it.each([
    ['name,phnoe\nA,1\n', /unknown column "phnoe"/],
    ['name,phone\n"broken,1\n', /never closed/],
    ['name,phone\nA,1,extra\n', /expected 2 fields/],
  ])('refuses %j with a 400 naming the problem', async (csv, message) => {
    const res = await importCsv('customers', csv)
    expect(res.statusCode, res.body).toBe(400)
    expect((res.json() as { error: { message: string } }).error.message).toMatch(message)
  })

  it('refuses a file over the row limit', async () => {
    const rows = Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => `n${i},+9665${String(i).padStart(8, '0')}`)
    const res = await importCsv('customers', `name,phone\n${rows.join('\n')}\n`)
    expect(res.statusCode, res.body).toBe(400)
    expect(res.body).toContain('row limit')
  })

  it('refuses an entity that is not importable, and a body that is not { csv }', async () => {
    expect((await importCsv('invoices', 'code\nX\n')).statusCode).toBe(404)
    const bearer = await harness.token('owner')
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/data-import/customers?dryRun=true',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      payload: { csv: 'name,phone\n', extra: true },
    })
    expect(res.statusCode).toBe(400)
  })
})

describe('real run', () => {
  it('writes every row in one transaction and audit-logs each as an import', async () => {
    const tag = ulid()
    const csv = `name,phone,type\nReal A ${tag},${phone()},individual\nReal B ${tag},${phone()},fleet\n`
    const res = await importCsv('customers', csv, { dryRun: false })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ dryRun: false, rows: 2, valid: 2, created: 2, errors: [] })
    expect(await count('customers', `name like '%${tag}%' and org_id = '${SEED.orgId}'`)).toBe(2)

    const audited = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        select count(*)::int as n from audit_log
         where entity = 'customer' and action = 'create' and source = 'import'
           and after->>'name' like ${`%${tag}%`}
      `),
    )) as unknown as { n: number }[]
    expect(audited[0]?.n).toBe(2)
  })

  it('is all-or-nothing: one bad row and nothing is written (422)', async () => {
    const tag = ulid()
    const csv = `name,phone\nKeep ${tag},${phone()}\n,${phone()}\n`
    const res = await importCsv('customers', csv, { dryRun: false })
    expect(res.statusCode, res.body).toBe(422)
    expect(await count('customers', `name like '%${tag}%'`)).toBe(0)
  })

  it('imports vehicles and parts through their own writers', async () => {
    const tag = ulid().slice(-8)
    const v = await importCsv('vehicles', `plate,makeModel,mileageKm\nIMP ${tag},Toyota Hilux 2021,42000\n`, { dryRun: false })
    expect(v.statusCode, v.body).toBe(200)
    const p = await importCsv('parts', `name,sku,priceHalalas,costHalalas,openingStock\nImported pad,IMP-${tag},9500,6000,4\n`, { dryRun: false })
    expect(p.statusCode, p.body).toBe(200)
    const stock = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select on_hand, reserved, price_halalas from parts where sku = ${`IMP-${tag}`}`),
    )) as unknown as { on_hand: number; reserved: number; price_halalas: string | number }[]
    /* The part writer turns openingStock into onHand exactly as a single create does. */
    expect(stock[0]?.on_hand).toBe(4)
    expect(stock[0]?.reserved).toBe(0)
    expect(Number(stock[0]?.price_halalas)).toBe(9500)
  })

  it('lands in the caller\'s own tenant only', async () => {
    const tag = ulid()
    const res = await importCsv('customers', `name,phone\nForeign ${tag},${phone()}\n`, {
      dryRun: false,
      orgId: SEED.otherOrgId,
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(await count('customers', `name like '%${tag}%' and org_id = '${SEED.otherOrgId}'`)).toBe(1)
    expect(await count('customers', `name like '%${tag}%' and org_id = '${SEED.orgId}'`)).toBe(0)
  })
})

describe('who may import', () => {
  it('a dry run needs the entity module\'s create grant', async () => {
    expect((await importCsv('customers', 'name,phone\nA,+966500000001\n', { role: 'technician' })).statusCode).toBe(403)
    expect((await importCsv('parts', 'name,sku,priceHalalas\nA,S,1\n', { role: 'advisor' })).statusCode).toBe(403)
    expect((await importCsv('customers', 'name,phone\nA,+966500000001\n', { role: 'manager' })).statusCode).toBe(200)
  })

  it('a real run also needs admin:c — a manager may check a file but not commit it', async () => {
    const tag = ulid()
    const csv = `name,phone\nMgr ${tag},${phone()}\n`
    expect((await importCsv('customers', csv, { role: 'manager', dryRun: false })).statusCode).toBe(403)
    expect(await count('customers', `name like '%${tag}%'`)).toBe(0)
    expect((await importCsv('customers', csv, { role: 'customer' })).statusCode).toBe(403)
  })
})

describe('export meets import', () => {
  it('the existing export route serves the entity, and its presented columns are refused on import', async () => {
    const bearer = await harness.token('owner')
    const exported = await harness.app.inject({
      method: 'GET',
      url: '/api/v1/customers/export',
      headers: { authorization: `Bearer ${bearer}` },
    })
    expect(exported.statusCode).toBe(200)
    expect(exported.headers['content-type']).toContain('text/csv')
    /* The export carries server-derived labels (`spent`, `vehicles`); an import
     * must never trust them back, so the file is refused by name. */
    const res = await importCsv('customers', exported.body)
    expect(res.statusCode).toBe(400)
    expect(res.body).toContain('unknown column')
  })
})
