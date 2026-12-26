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

async function count(
  table: 'customers' | 'vehicles' | 'parts' | 'employees' | 'canned_jobs',
  where: string,
): Promise<number> {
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

describe('staff (employees)', () => {
  it('imports employees through the HR writer, numbering the ones the file left blank', async () => {
    const tag = ulid().slice(-8)
    const csv = [
      'employeeNumber,name,nameAr,title,hireDate,status,salaryHalalas',
      `IMP-${tag},Staff A ${tag},موظف,Technician,2024-03-17,active,550000`,
      `,Staff B ${tag},,Driver,,,400000`,
    ].join('\n')
    const dry = await importCsv('employees', csv)
    expect(dry.statusCode, dry.body).toBe(200)
    expect(dry.json()).toMatchObject({ entity: 'employees', dryRun: true, rows: 2, valid: 2, created: 0, errors: [] })
    expect(await count('employees', `name like '%${tag}%'`)).toBe(0)

    const res = await importCsv('employees', csv, { dryRun: false })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ dryRun: false, created: 2, errors: [] })
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        select employee_number, status, salary_halalas from employees
         where name like ${`%${tag}%`} and org_id = ${SEED.orgId} order by name
      `),
    )) as unknown as { employee_number: string; status: string; salary_halalas: string | number }[]
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ employee_number: `IMP-${tag}`, status: 'active' })
    expect(Number(rows[0]?.salary_halalas)).toBe(550000)
    /* The writer assigns the number a single create would. */
    expect(rows[1]?.employee_number).toMatch(/^EMP-\d{4,}$/)
  })

  it('reports a bad salary, a bad date and a repeated employee number as row errors', async () => {
    const tag = ulid().slice(-8)
    const csv = [
      'employeeNumber,name,hireDate,salaryHalalas',
      `DUP-${tag},First,2024-01-01,500000`,
      `DUP-${tag},Second,2024-01-01,500000`,
      `,Decimal pay,2024-01-01,5000.50`,
      `,Bad date,17/03/2024,500000`,
    ].join('\n')
    const body = (await importCsv('employees', csv)).json() as Result
    expect(body.valid).toBe(1)
    expect(body.errors.map((e) => [e.line, e.column])).toEqual([
      [3, 'employeeNumber'],
      [4, 'salaryHalalas'],
      [5, 'hireDate'],
    ])
  })

  it('never assigns a blank row a number a later row of the file states', async () => {
    const tag = ulid().slice(-8)
    /* The number the server would reach for next, stated by a later row. */
    const [top] = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        select coalesce(max(substring(employee_number from '^EMP-([0-9]+)$')::int), 0)::int as n
          from employees where org_id = ${SEED.orgId}
      `),
    )) as unknown as { n: number }[]
    const number = (step: number) => `EMP-${String((top?.n ?? 0) + step).padStart(4, '0')}`
    const csv = [
      'employeeNumber,name,salaryHalalas',
      `,Auto ${tag},300000`,
      `${number(1)},Stated A ${tag},300000`,
      `${number(2)},Stated B ${tag},300000`,
    ].join('\n')
    expect((await importCsv('employees', csv)).json()).toMatchObject({ valid: 3, errors: [] })
    const res = await importCsv('employees', csv, { dryRun: false })
    expect(res.statusCode, res.body).toBe(200)
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        select name, employee_number from employees
         where name like ${`%${tag}`} and org_id = ${SEED.orgId} order by name
      `),
    )) as unknown as { name: string; employee_number: string }[]
    expect(rows.map((r) => r.employee_number)).toEqual([number(3), number(1), number(2)])
  })

  it('needs hr:c to check a file and admin:c to commit it', async () => {
    const csv = 'name,salaryHalalas\nGate check,100000\n'
    expect((await importCsv('employees', csv, { role: 'manager' })).statusCode).toBe(403)
    expect((await importCsv('employees', csv, { role: 'hr' })).statusCode).toBe(200)
    expect((await importCsv('employees', csv, { role: 'hr', dryRun: false })).statusCode).toBe(403)
    expect(await count('employees', `name = 'Gate check'`)).toBe(0)
  })
})

describe('service packages (canned-jobs)', () => {
  const HEADER = 'name,nameAr,category,description,lineDescription,lineKind,qty,unitPriceHalalas,partSku'

  it('writes the rows of one name as one package, priced from its lines', async () => {
    const tag = ulid().slice(-8)
    const csv = [
      HEADER,
      `Major service ${tag},صيانة,Maintenance,"Oil, filters, plugs",Labour - major service,labour,3,12000,`,
      `Major service ${tag},,,,Labour - spark plugs,,1,15000,`,
      `Major service ${tag},,,,Oil filter,part,1,4500,FLT-${tag}`,
      `Scan ${tag},,Diagnostics,,Labour - scan,labour,0.75,20000,`,
    ].join('\n')
    const dry = await importCsv('canned-jobs', csv)
    expect(dry.statusCode, dry.body).toBe(200)
    expect(dry.json()).toMatchObject({ entity: 'canned-jobs', dryRun: true, rows: 4, valid: 2, created: 0, errors: [] })
    expect(await count('canned_jobs', `name like '%${tag}%'`)).toBe(0)

    const res = await importCsv('canned-jobs', csv, { dryRun: false })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json()).toMatchObject({ dryRun: false, rows: 4, valid: 2, created: 2, errors: [] })

    const jobs = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`
        select j.name, j.category, j.price_halalas, j.line_count,
               (select count(*)::int from canned_job_lines l where l.canned_job_id = j.id) as lines,
               (select count(*)::int from audit_log a
                 where a.entity = 'canned_job' and a.entity_id = j.id and a.source = 'import') as audited
          from canned_jobs j where j.name like ${`%${tag}%`} and j.org_id = ${SEED.orgId} order by j.name
      `),
    )) as unknown as { name: string; category: string; price_halalas: string | number; line_count: number; lines: number; audited: number }[]
    expect(jobs).toHaveLength(2)
    /* 3 × 12000 + 1 × 15000 + 1 × 4500 — summed by the server, never read from the file. */
    expect(jobs[0]).toMatchObject({ category: 'Maintenance', line_count: 3, lines: 3, audited: 1 })
    expect(Number(jobs[0]?.price_halalas)).toBe(55500)
    expect(Number(jobs[1]?.price_halalas)).toBe(15000)
  })

  it('reports a row that contradicts its package, and a rate that is not in halalas', async () => {
    const tag = ulid().slice(-8)
    const csv = [
      HEADER,
      `Brakes ${tag},,Brakes,,Labour - pads,labour,1,15000,`,
      `Brakes ${tag},,Tyres,,Labour - discs,labour,1,15000,`,
      `Wash ${tag},,,,Labour - wash,labour,0.5,120.50,`,
    ].join('\n')
    const body = (await importCsv('canned-jobs', csv)).json() as Result
    expect(body.valid).toBe(0)
    expect(body.errors).toEqual([
      expect.objectContaining({ line: 3, column: 'category', message: expect.stringContaining('differs from line 2') }),
      expect.objectContaining({ line: 4, column: 'unitPriceHalalas', message: expect.stringContaining('halalas') }),
    ])
  })

  it('refuses a name already in the catalog and a second claim on a standard job time, and writes nothing', async () => {
    const tag = ulid().slice(-8)
    const header = 'name,service,standardMinutes,lineDescription,qty,unitPriceHalalas'
    const first = await importCsv('canned-jobs', `${header}\nExisting ${tag},,,Labour,1,10000\n`, { dryRun: false })
    expect(first.statusCode, first.body).toBe(200)

    const csv = [
      header,
      `Existing ${tag},,,Labour,1,10000`,
      `Paint A ${tag},body_paint,480,Labour,5,18000`,
      `Paint B ${tag},body_paint,300,Labour,3,18000`,
    ].join('\n')
    const body = (await importCsv('canned-jobs', csv)).json() as Result
    const clash = body.errors.filter((e) => e.column === 'standardMinutes')
    expect(body.errors).toContainEqual(
      expect.objectContaining({ line: 2, column: 'name', message: expect.stringContaining('already exists') }),
    )
    /* Either the seed already claims body_paint (both rows clash) or the
     * second row loses to the first — the file never gets two claims in. */
    expect(clash.map((e) => e.line)).toContain(4)

    const real = await importCsv('canned-jobs', csv, { dryRun: false })
    expect(real.statusCode, real.body).toBe(422)
    expect(await count('canned_jobs', `name like 'Paint _ ${tag}'`)).toBe(0)
    expect(await count('canned_jobs', `name = 'Existing ${tag}'`)).toBe(1)
  })

  it('treats a name as the same service whatever its letter case, and counts no half-read service as valid', async () => {
    const tag = ulid().slice(-8)
    const header = 'name,lineDescription,qty,unitPriceHalalas'
    const first = await importCsv('canned-jobs', `${header}\nTyre Fit ${tag},Labour,1,10000\ntyre fit ${tag},Balancing,0.5,10000\n`, {
      dryRun: false,
    })
    expect(first.statusCode, first.body).toBe(200)
    expect(first.json()).toMatchObject({ rows: 2, created: 1 })

    const again = (await importCsv('canned-jobs', `${header}\nTYRE FIT ${tag},Labour,1,10000\n`)).json() as Result
    expect(again.errors).toEqual([expect.objectContaining({ line: 2, column: 'name' })])

    const half = (await importCsv('canned-jobs', `${header}\nHalf ${tag},Labour,1,10000\nHalf ${tag},Parts,x,10000\n`)).json() as Result
    expect(half.valid).toBe(0)
    expect(half.errors.map((e) => [e.line, e.column])).toEqual([[3, 'qty']])
  })

  it('needs estimates:c to check a file and admin:c to commit it', async () => {
    const tag = ulid().slice(-8)
    const csv = `name,lineDescription,qty,unitPriceHalalas\nGate ${tag},Labour,1,10000\n`
    expect((await importCsv('canned-jobs', csv, { role: 'technician' })).statusCode).toBe(403)
    expect((await importCsv('canned-jobs', csv, { role: 'advisor' })).statusCode).toBe(200)
    expect((await importCsv('canned-jobs', csv, { role: 'advisor', dryRun: false })).statusCode).toBe(403)
    expect(await count('canned_jobs', `name = 'Gate ${tag}'`)).toBe(0)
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
