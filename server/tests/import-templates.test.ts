/** The bulk-import template pack, end to end, on the real database.
 *
 *  `packages/contract/test/import-templates.test.ts` proves every template's
 *  columns and example rows against the validator. This suite proves the rest:
 *  that the files committed under `docs/data-import/templates/` are the ones
 *  the contract generates today, and that every example file, uploaded through
 *  `POST /data-import/:entity` in migration order, passes the dry run and then
 *  really imports — including the links between templates (a part put away in
 *  a zone imported a moment earlier, a vehicle linked to its owner by phone).
 *
 *  Example values that must be unique (codes, SKUs, plates, phones) are
 *  rewritten with a per-run tag before upload, consistently across files, so
 *  the vehicle's `customerPhone` still names the customer imported before it.
 */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { createHash } from 'node:crypto'
import { ulid } from 'ulid'
import {
  IMPORT_SPECS,
  importTemplateCsv,
  importTemplatesInOrder,
  parseCsv,
  type ImportTemplate,
  type RoleId,
  type TemplateImportEntity,
} from '@salis/contract'
import { templateFileStem, templateWorkbook } from '../../packages/contract/scripts/generate-import-templates'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

const TEMPLATE_DIR = new URL('../../docs/data-import/templates/', import.meta.url)
const TAG = ulid().slice(-5)

interface Result {
  entity: string
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: { line: number; column: string | null; message: string }[]
}

async function upload(entity: string, csv: string, opts: { role?: RoleId; dryRun?: boolean } = {}) {
  const bearer = await harness.token(opts.role ?? 'owner')
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/data-import/${entity}?dryRun=${opts.dryRun === false ? 'false' : 'true'}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: { csv },
  })
}

async function query<T>(text: string): Promise<T[]> {
  return (await withAuthPlane(admin.db, (tx) => tx.execute(sql.raw(text)))) as unknown as T[]
}

/** The same original value always becomes the same tagged value. */
function digits(value: string, n: number): string {
  const hex = createHash('sha256').update(`${TAG}:${value}`).digest('hex')
  return BigInt(`0x${hex.slice(0, 15)}`).toString().padStart(n, '0').slice(-n)
}
const UNIQUE: Record<string, (v: string) => string> = {
  phone: (v) => `+966 5${digits(v, 8)}`,
  customerPhone: (v) => `+966 5${digits(v, 8)}`,
  plate: (v) => `T${TAG} ${v.slice(-4)}`,
  vin: (v) => v,
  code: (v) => `${v}-${TAG}`.slice(0, 16),
  zoneCode: (v) => `${v}-${TAG}`.slice(0, 16),
  sku: (v) => `${v}-${TAG}`,
  employeeNumber: (v) => `${v}-${TAG}`,
}

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function tagged(entity: TemplateImportEntity): string {
  const doc = parseCsv(importTemplateCsv(entity, { examples: true }))
  const rows = doc.rows.map((cells) =>
    cells.map((value, i) => {
      const rewrite = UNIQUE[doc.headers[i]!]
      return value && rewrite ? rewrite(value) : value
    }),
  )
  return [doc.headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

/** How many records a template's example rows make: one each, except that the
 *  rows of a service package sharing a name are one package. */
function exampleRecords(template: ImportTemplate): number {
  return template.entity === 'canned-jobs' ? new Set(template.examples.map((row) => row.name)).size : template.examples.length
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('committed template files', () => {
  it.each(importTemplatesInOrder().map((t) => [t.entity, t]))('%s files match the contract', (_entity, template) => {
    const stem = templateFileStem(template)
    expect(readFileSync(new URL(`${stem}.csv`, TEMPLATE_DIR), 'utf8')).toBe(importTemplateCsv(template.entity))
    expect(readFileSync(new URL(`${stem}.example.csv`, TEMPLATE_DIR), 'utf8')).toBe(
      importTemplateCsv(template.entity, { examples: true }),
    )
    expect(readFileSync(new URL(`${stem}.xlsx`, TEMPLATE_DIR)).equals(templateWorkbook(template))).toBe(true)
  })
})

describe('every example file imports, in migration order', () => {
  for (const template of importTemplatesInOrder()) {
    it(`${template.order}. ${template.entity}: dry run is clean, then the real run creates every record`, async () => {
      const csv = tagged(template.entity)
      const check = await upload(template.entity, csv)
      expect(check.statusCode, check.body).toBe(200)
      expect(check.json() as Result).toMatchObject({
        dryRun: true,
        rows: template.examples.length,
        valid: exampleRecords(template),
        created: 0,
        errors: [],
      })
      const real = await upload(template.entity, csv, { dryRun: false })
      expect(real.statusCode, real.body).toBe(200)
      expect(real.json() as Result).toMatchObject({ dryRun: false, created: exampleRecords(template), errors: [] })
    })
  }

  it('put the example part in the example zone, with its opening stock', async () => {
    const [part] = await query<{ zone_code: string; on_hand: number }>(
      `select zone_code, on_hand from parts where sku = 'EX-OF-1001-${TAG}'`,
    )
    expect(part).toEqual({ zone_code: `A1-${TAG}`, on_hand: 25 })
  })

  it('linked the example vehicle to the example customer by phone', async () => {
    const [row] = await query<{ customer: string | null; make_model: string; owner_name: string }>(
      `select c.name as customer, v.make_model, v.owner_name from vehicles v left join customers c on c.id = v.customer_id where v.plate = 'T${TAG} 1001'`,
    )
    // The example names its owner only by phone; the vehicle lists read owner_name.
    expect(row).toEqual({ customer: 'Example Customer One', make_model: 'Toyota Camry 2022', owner_name: 'Example Customer One' })
  })

  it('priced the example service from its two rows', async () => {
    const rows = await query<{ price: string; line_count: number }>(
      `select price_halalas::text as price, line_count from canned_jobs where name = 'Major service (example)'`,
    )
    /* 1.5 h x 12000 + 1 x 4500. */
    expect(rows).toEqual([{ price: '22500', line_count: 2 }])
  })

  it('wrote each imported record to the audit log as an import', async () => {
    const [row] = await query<{ n: number }>(
      `select count(*)::int as n from audit_log where source = 'import' and entity = 'supplier' and after->>'code' = 'EX-SUP-01-${TAG}'`,
    )
    expect(row?.n).toBe(1)
  })
})

describe('migration columns are judged row by row', () => {
  it('reports a customerPhone no customer has, and refuses it with customerId', async () => {
    const res = await upload(
      'vehicles',
      [
        'plate,makeModel,customerPhone,customerId',
        `N${TAG} 0001,Kia Rio 2019,+966 59 999 9999,`,
        `N${TAG} 0002,Kia Rio 2019,+966 59 999 9998,01HZZZZZZZZZZZZZZZZZZZZZZZ`,
      ].join('\n'),
    )
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as Result
    expect(body.valid).toBe(0)
    expect(body.errors).toEqual([
      { line: 2, column: 'customerPhone', message: expect.stringMatching(/no customer with phone/) },
      { line: 3, column: 'customerPhone', message: expect.stringMatching(/not both/) },
    ])
  })

  it('refuses a part with no cost on the dry run, and accepts a cost of 0', async () => {
    const res = await upload('parts', `name,sku,priceHalalas,costHalalas\nBolt,NC-${TAG},100,\nNut,ZC-${TAG},100,0`)
    expect(res.statusCode, res.body).toBe(200)
    const errors = (res.json() as Result).errors
    expect(errors.map((e) => [e.line, e.column])).toEqual([[2, 'costHalalas']])
  })

  it('reports a zoneCode no zone has on the dry run, before the real run', async () => {
    const res = await upload('parts', `name,sku,priceHalalas,costHalalas,zoneCode\nBolt,NZ-${TAG},100,50,NOPE-${TAG}`)
    expect(res.statusCode, res.body).toBe(200)
    expect((res.json() as Result).errors).toEqual([
      { line: 2, column: 'zoneCode', message: `no warehouse zone code "NOPE-${TAG}"` },
    ])
  })

  it('refuses a second supplier with a code already taken', async () => {
    const res = await upload('suppliers', `code,name\nEX-SUP-01-${TAG},Dup`)
    expect((res.json() as Result).errors[0]).toMatchObject({ column: 'code', message: expect.stringMatching(/already exists/) })
  })
})

describe('who may import the new entities', () => {
  it('lets HR check an employee file but only the owner commit it', async () => {
    const csv = `name,salaryHalalas\nHR check ${TAG},500000`
    expect((await upload('employees', csv, { role: 'hr' })).statusCode).toBe(200)
    expect((await upload('employees', csv, { role: 'hr', dryRun: false })).statusCode).toBe(403)
  })

  it('refuses a role without the module grant even a dry run', async () => {
    expect((await upload('suppliers', 'name\nX', { role: 'technician' })).statusCode).toBe(403)
  })

  it('covers every importable entity with a template', () => {
    expect(importTemplatesInOrder().map((t) => t.entity).sort()).toEqual(
      Object.keys(IMPORT_SPECS).filter((k) => !k.startsWith('odoo-')).sort(),
    )
  })
})
