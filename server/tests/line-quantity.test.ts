/** S2-T8 — line quantities are exact decimals, and the money they multiply is
 *  computed exactly.
 *
 *  estimate_lines, invoice_lines and canned_job_lines carried `qty` as a
 *  binary float until `drizzle/0030`. The defect that caused was not visible in
 *  any single figure: 0.7 is 0.69999… in IEEE-754, so three lines of
 *  0.7 × 45 halalas summed to 94.4999… and the subtotal rounded to 94 instead
 *  of 95. This file pins the three halves of the fix:
 *
 *    1. the contract arithmetic (`computeInvoiceTotals`) is exact — thousandths
 *       × halalas summed as integers, rounded ONCE at the subtotal, as
 *       rules/money.ts has always specified (never per line);
 *    2. the columns are numeric(12,3) and the API still speaks JSON numbers —
 *       `0.7`, not `"0.700"`;
 *    3. the migration's conversion function is lossless for every value a
 *       three-decimal column can hold and fails loudly for anything else, and
 *       the columns refuse NaN, which 0027's `qty > 0` let through.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { lineQuantity } from '@salis/contract'
import { computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

/* ═══════════════════════════════ the arithmetic (no database) ═══════════ */

describe('computeInvoiceTotals is exact for fractional quantities', () => {
  it('sums three 0.1 lines exactly and rounds once, half-up', () => {
    // 3 × 0.1 × 1005 = 301.5 exactly → 302.
    const totals = computeInvoiceTotals(
      Array.from({ length: 3 }, () => ({ qty: 0.1, unitPriceHalalas: 1005 })),
    )
    expect(totals.subtotalHalalas).toBe(302)
  })

  /** The regression proof. The float algorithm this replaced returns 94 here,
   *  because 0.7 × 45 × 3 accumulates to 94.49999999999999. */
  it('prices 3 × (0.7 × 45) at 95, not the float 94', () => {
    const floatSum = [1, 2, 3].reduce((sum) => sum + 0.7 * 45, 0)
    expect(Math.round(floatSum)).toBe(94) // the defect, documented
    const totals = computeInvoiceTotals(
      Array.from({ length: 3 }, () => ({ qty: 0.7, unitPriceHalalas: 45 })),
    )
    expect(totals.subtotalHalalas).toBe(95)
    expect(totals.taxHalalas).toBe(14) // 95 × 15% = 14.25
    expect(totals.totalHalalas).toBe(109)
  })

  it('rounds a half-halala up where the float product falls just short', () => {
    // 1.005 × 100 is 100.49999999999999 in floats; exactly 100.5 → 101.
    expect(computeInvoiceTotals([{ qty: 1.005, unitPriceHalalas: 100 }]).subtotalHalalas).toBe(101)
    // 3 × 2.675 × 180 = 1444.5 → 1445.
    expect(
      computeInvoiceTotals(Array.from({ length: 3 }, () => ({ qty: 2.675, unitPriceHalalas: 180 })))
        .subtotalHalalas,
    ).toBe(1445)
  })

  /** Once at the subtotal, never per line — the contract's rule, and the case
   *  app/tests/finance-money.test.ts pins from the other side. */
  it('still rounds once at the subtotal, not on every line', () => {
    const totals = computeInvoiceTotals(
      Array.from({ length: 500 }, () => ({ qty: 0.5, unitPriceHalalas: 1 })),
    )
    expect(totals.subtotalHalalas).toBe(250)
  })

  it('stays exact past 2^53 milli-halalas, where a float product would not', () => {
    // 100,000 × 1000 × 9e9 = 9e17 milli-halalas, beyond MAX_SAFE_INTEGER; the
    // subtotal itself (9e14) is a safe integer.
    const totals = computeInvoiceTotals([{ qty: 100_000, unitPriceHalalas: 9_000_000_000 }], 0, 0)
    expect(totals.subtotalHalalas).toBe(900_000_000_000_000)
    expect(Number.isSafeInteger(totals.subtotalHalalas)).toBe(true)
  })

  it('refuses a total a JS number cannot hold exactly', () => {
    expect(() =>
      computeInvoiceTotals([{ qty: 100_000, unitPriceHalalas: Number.MAX_SAFE_INTEGER }]),
    ).toThrow(RangeError)
  })

  it('values a single line half-up once', () => {
    expect(lineAmountHalalas({ qty: 0.7, unitPriceHalalas: 45 })).toBe(32) // 31.5
    expect(lineAmountHalalas({ qty: 2, unitPriceHalalas: 15_000 })).toBe(30_000)
  })

  it('refuses a unit price that is not an integer count of halalas', () => {
    expect(() => computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 10.5 }])).toThrow(RangeError)
    expect(() => lineAmountHalalas({ qty: 1, unitPriceHalalas: 10.5 })).toThrow(RangeError)
  })
})

describe('lineQuantity — the boundary refuses what the column would round', () => {
  it.each([0.01, 0.125, 1.001, 1.5, 2.675, 100_000])('accepts %s', (qty) => {
    expect(lineQuantity.safeParse(qty).success).toBe(true)
  })

  it('refuses a fourth decimal, with a message that says so', () => {
    const parsed = lineQuantity.safeParse(1.0005)
    expect(parsed.success).toBe(false)
    expect(parsed.error?.issues[0]?.message).toMatch(/at most three decimal places/)
  })

  it.each([0.005, Number.NaN, Number.POSITIVE_INFINITY, 100_000.001, 0])('refuses %s', (qty) => {
    expect(lineQuantity.safeParse(qty).success).toBe(false)
  })
})

/* ═══════════════════════════════ the database and the API ═══════════════ */

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const API = '/api/v1'

function post(url: string, bearer: string, body: unknown) {
  return harness.app.inject({
    method: 'POST',
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body as Record<string, unknown>,
  })
}

function get(url: string, bearer: string) {
  return harness.app.inject({
    method: 'GET',
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${bearer}` },
  })
}

function patch(url: string, bearer: string, body: unknown) {
  return harness.app.inject({
    method: 'PATCH',
    url: `${API}${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: body as Record<string, unknown>,
  })
}

/** The quantities as they cross the wire — parsed from the raw body text, so
 *  the check is on the JSON itself and not on anything the inject helper did. */
function wireQuantities(body: string): unknown[] {
  return (JSON.parse(body) as { rows: { qty: unknown }[] }).rows.map((row) => row.qty)
}

/** See db-invariants.test.ts: drizzle 0.45 hangs the PostgresError off
 *  `.cause`, so the SQLSTATE has to be looked for down the chain. */
function pgError(error: unknown): { code?: string; constraint_name?: string; message?: string } {
  let current: unknown = error
  for (let depth = 0; current && depth < 5; depth += 1) {
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }
  return (error ?? {}) as { code?: string; constraint_name?: string; message?: string }
}

/** Raw SQL on the platform plane — the storage refusing, not a handler. */
async function rejectedBy(statement: ReturnType<typeof sql>): Promise<string | null> {
  try {
    await withAuthPlane(harness.handle.db, async (tx) => {
      await tx.execute(statement)
    })
    return null
  } catch (error) {
    const e = pgError(error)
    if (e.code !== '23514') throw error
    return e.constraint_name ?? e.message ?? 'unknown'
  }
}

async function rows<T>(statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let n = 0
const id = () => `01TESTQTY${String(++n).padStart(17, '0')}`
const org = () => sql.raw(`'${SEED.orgId}'`)

const SEVEN_TENTHS = Array.from({ length: 3 }, (_, i) => ({
  description: `Oil top-up ${i + 1}`,
  kind: 'part',
  qty: 0.7,
  unitPriceHalalas: 45,
}))

describe('the columns are numeric(12,3)', () => {
  it.each(['estimate_lines', 'invoice_lines', 'canned_job_lines'])('%s.qty', async (table) => {
    const [column] = await rows<{ data_type: string; numeric_precision: number; numeric_scale: number }>(
      sql`select data_type, numeric_precision, numeric_scale
            from information_schema.columns
           where table_schema = 'public' and table_name = ${table} and column_name = 'qty'`,
    )
    expect(column).toEqual({ data_type: 'numeric', numeric_precision: 12, numeric_scale: 3 })
  })
})

describe('a fractional quantity round-trips through the API as a number', () => {
  it('prices an estimate exactly and returns qty 0.7 as a JSON number', async () => {
    const advisor = await harness.token('advisor')
    const created = await post('/estimates', advisor, {
      customerName: 'Quantity Test Customer',
      vehicleLabel: 'Toyota Hilux 2022',
      lines: SEVEN_TENTHS,
    })
    expect(created.statusCode, created.body).toBe(201)
    const estimate = created.json() as {
      _id: string
      subtotalHalalas: number
      taxHalalas: number
      totalHalalas: number
    }
    expect(estimate.subtotalHalalas).toBe(95)
    expect(estimate.taxHalalas).toBe(14)
    expect(estimate.totalHalalas).toBe(109)

    const lines = await get(`/estimates/${estimate._id}/lines`, advisor)
    expect(lines.statusCode, lines.body).toBe(200)
    const qtys = wireQuantities(lines.body)
    expect(qtys).toHaveLength(3)
    for (const qty of qtys) {
      expect(typeof qty).toBe('number')
      expect(qty).toBe(0.7)
    }
  })

  it('prices an invoice exactly and returns qty 0.7 as a JSON number', async () => {
    const accountant = await harness.token('accountant')
    const created = await post('/invoices', accountant, {
      customerName: 'Quantity Test Customer',
      dueDate: '2026-12-31',
      lines: SEVEN_TENTHS,
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as {
      _id: string
      subtotalHalalas: number
      taxHalalas: number
      totalHalalas: number
    }
    expect(invoice.subtotalHalalas).toBe(95)
    expect(invoice.taxHalalas).toBe(14)
    expect(invoice.totalHalalas).toBe(109)

    const lines = await get(`/invoices/${invoice._id}/lines`, accountant)
    expect(lines.statusCode, lines.body).toBe(200)
    const qtys = wireQuantities(lines.body)
    expect(qtys).toHaveLength(3)
    for (const qty of qtys) {
      expect(typeof qty).toBe('number')
      expect(qty).toBe(0.7)
    }
  })

  it('carries an exact quantity from an approved estimate onto its invoice', async () => {
    const advisor = await harness.token('advisor')
    const created = await post('/estimates', advisor, {
      customerName: 'Chain Quantity Customer',
      vehicleLabel: 'Nissan Sunny 2020',
      lines: [{ description: 'Coolant, 0.125 L', kind: 'part', qty: 0.125, unitPriceHalalas: 800 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const estimate = created.json() as { _id: string; id: string; subtotalHalalas: number }
    expect(estimate.subtotalHalalas).toBe(100)

    // Raised by the advisor, approved by the owner: two actors, so SOD holds.
    const owner = await harness.token('owner')
    /* SAL-11: the quote is sent before it can be approved. */
    const sent = await patch(`/estimates/${estimate._id}`, advisor, { status: 'sent' })
    expect(sent.statusCode, sent.body).toBe(200)
    const approved = await post(`/estimates/${estimate._id}/approve`, owner, {})
    expect(approved.statusCode, approved.body).toBe(200)

    const accountant = await harness.token('accountant')
    const raised = await post(`/estimates/${estimate.id}/invoice`, accountant, { dueDate: '2026-12-31' })
    expect(raised.statusCode, raised.body).toBe(201)
    const invoice = raised.json() as { _id: string; subtotalHalalas: number }
    expect(invoice.subtotalHalalas).toBe(100)

    const lines = await get(`/invoices/${invoice._id}/lines`, accountant)
    expect(wireQuantities(lines.body)).toEqual([0.125])
  })

  it('prices a canned job exactly and returns its quantity as a number', async () => {
    const advisor = await harness.token('advisor')
    const created = await post('/canned-jobs', advisor, {
      name: `Quarter-hour labour ${id()}`,
      lines: [
        { description: 'Labour, 1.25 h', kind: 'labour', qty: 1.25, unitPriceHalalas: 15_000 },
        { description: 'Shop fluid', kind: 'part', qty: 0.7, unitPriceHalalas: 45 },
      ],
    })
    expect(created.statusCode, created.body).toBe(201)
    const job = created.json() as { _id: string; priceHalalas: number }
    // 18,750 + 31.5 = 18,781.5 → 18,782, rounded once.
    expect(job.priceHalalas).toBe(18_782)

    const lines = await get(`/canned-jobs/${job._id}/lines`, advisor)
    expect(lines.statusCode, lines.body).toBe(200)
    const qtys = wireQuantities(lines.body)
    expect(qtys).toEqual([1.25, 0.7])
    for (const qty of qtys) expect(typeof qty).toBe('number')
  })

  it.each([
    ['/estimates', 'advisor', { customerName: 'X', vehicleLabel: 'Y' }],
    ['/invoices', 'accountant', { customerName: 'X', dueDate: '2026-12-31' }],
  ] as const)('POST %s refuses a fourth decimal at the boundary', async (url, role, rest) => {
    const bearer = await harness.token(role)
    const response = await post(url, bearer, {
      ...rest,
      lines: [{ description: 'Too precise', kind: 'part', qty: 1.0005, unitPriceHalalas: 100 }],
    })
    expect(response.statusCode, response.body).toBe(400)
    const body = response.json() as { error: { field?: string; message: string } }
    expect(body.error.field).toBe('lines.0.qty')
    expect(body.error.message).toMatch(/three decimal places/)
  })
})

describe('the 0030 conversion is lossless and loud', () => {
  async function convert(literal: string): Promise<string> {
    const [row] = await rows<{ v: string }>(
      sql`select line_qty_from_float8(${sql.raw(literal)}, 'test row') as v`,
    )
    return row!.v
  }

  async function conversionError(literal: string): Promise<{ code?: string; message?: string }> {
    try {
      await convert(literal)
    } catch (error) {
      return pgError(error)
    }
    throw new Error(`${literal} converted without complaint`)
  }

  it('converts a float that was written as 0.1 * 3 to exactly 0.3', async () => {
    expect(Number(await convert('0.1::float8 * 3'))).toBe(0.3)
    expect(await convert('0.1::float8 * 3')).toBe('0.3')
  })

  it('keeps three decimals exactly', async () => {
    expect(await convert('2.675::float8')).toBe('2.675')
    expect(await convert('0.7::float8')).toBe('0.7')
    expect(await convert('100000::float8')).toBe('100000')
  })

  it('refuses a fourth decimal rather than rounding it', async () => {
    const e = await conversionError('1.0005::float8')
    expect(e.code).toBe('22003')
    expect(e.message).toMatch(/three decimal places/)
  })

  it.each(["'NaN'::float8", "'Infinity'::float8", "'-Infinity'::float8"])('refuses %s', async (literal) => {
    const e = await conversionError(literal)
    expect(e.code).toBe('22003')
    expect(e.message).toMatch(/not a finite number/)
  })

  it('refuses a magnitude the column cannot hold', async () => {
    const e = await conversionError('1e10::float8')
    expect(e.code).toBe('22003')
    expect(e.message).toMatch(/beyond numeric\(12,3\)/)
  })
})

describe('the columns refuse what a float column let through', () => {
  /** 'NaN' sorts above every number in PostgreSQL, so 0027's `qty > 0` alone
   *  admitted it. The `*_qty_is_number` checks close that. */
  it('rejects a NaN estimate-line quantity', async () => {
    expect(
      await rejectedBy(sql`
        insert into estimate_lines (id, org_id, estimate_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'nan', 'part', 'NaN', 100)`),
    ).toBe('estimate_lines_qty_is_number')
  })

  it('rejects a NaN invoice-line quantity', async () => {
    expect(
      await rejectedBy(sql`
        insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'nan', 'part', 'NaN', 100)`),
    ).toBe('invoice_lines_qty_is_number')
  })

  it('rejects a zero or NaN canned-job-line quantity (0027 had no check there)', async () => {
    for (const qty of ['0', "'NaN'"]) {
      expect(
        await rejectedBy(sql`
          insert into canned_job_lines (id, org_id, canned_job_id, description, kind, qty, unit_price_halalas)
          values (${id()}, ${org()}, ${id()}, 'bad', 'part', ${sql.raw(qty)}, 100)`),
      ).toBe('canned_job_lines_qty_positive')
    }
  })

  it('still carries 0027 positive-quantity checks under their original names', async () => {
    expect(
      await rejectedBy(sql`
        insert into estimate_lines (id, org_id, estimate_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'zero', 'part', 0, 100)`),
    ).toBe('estimate_lines_qty_positive')
    expect(
      await rejectedBy(sql`
        insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas)
        values (${id()}, ${org()}, ${id()}, 'zero', 'part', 0, 100)`),
    ).toBe('invoice_lines_qty_positive')
  })

  /** Documents the driver: a raw read bypasses drizzle's `mode: 'number'`
   *  mapping and sees PostgreSQL's text form. Every route reads through the
   *  query builder, so none of them sees this string. */
  it('returns the numeric text form to a raw read, which Number() maps exactly', async () => {
    const lineId = id()
    const invoice = id()
    const [row] = await withAuthPlane(harness.handle.db, async (tx) => {
      /* A real invoice: `invoice_lines_invoice_fk` (0141) is a composite,
       * tenant-scoped reference, and this case needs the line to commit so it
       * can be read back. The rejecting cases above keep an invented id — a
       * CHECK is evaluated before the reference trigger, so they still report
       * the constraint they assert. */
      await tx.execute(sql`
        insert into invoices (id, org_id, code, customer_name, due_date)
        values (${invoice}, ${org()}, ${'INV-QTY-' + invoice.slice(-10)}, 'Qty fixture', '2026-12-31')`)
      await tx.execute(sql`
        insert into invoice_lines (id, org_id, invoice_id, description, kind, qty, unit_price_halalas)
        values (${lineId}, ${org()}, ${invoice}, 'raw', 'part', 0.1, 100)`)
      return (await tx.execute(sql`select qty from invoice_lines where id = ${lineId}`)) as unknown as {
        qty: string
      }[]
    })
    expect(row!.qty).toBe('0.100')
    expect(Number(row!.qty)).toBe(0.1)
  })
})
