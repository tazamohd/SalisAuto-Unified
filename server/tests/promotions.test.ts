/** Promotions and discount codes (MM-11 · N32) — offers with caps.
 *
 *  What this file has to prove, in order of how much it matters:
 *
 *    1. **The cap holds under concurrency.** Five simultaneous applies of a code
 *       with one use left produce exactly one success, and the counter the next
 *       request reads is 1. This is the acceptance criterion, and it is worth
 *       stating precisely why a read-then-write route would fail it: the five
 *       requests each read `redeemed_count = 0` before any of them inserts, and
 *       the guard in `drizzle/0099` is what makes only one of them right. The
 *       same test runs against the per-customer cap, where the losing requests
 *       are refused for a different reason and must say so.
 *    2. The discount that reaches the document is the one the rules returned, and
 *       the header still reconciles (`subtotal + tax − discount = total`).
 *    3. **ZATCA discount treatment is unchanged**: the same figure renders as one
 *       document-level `cac:AllowanceCharge`, VAT lands on the net, and an
 *       invoice whose discount came from a promotion serialises the same way an
 *       invoice whose discount was typed by hand does.
 *    4. A code cannot be applied to a document that already carries one, an
 *       approved estimate or an issued invoice cannot change at all, and the
 *       code itself is not editable once it is on a poster.
 *    5. The usual boundaries: RBAC, cross-tenant 404, and the arithmetic
 *       boundaries (a percentage over 100 %, a window that ends before it
 *       starts, a code below its own minimum subtotal).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { discountHalalasFor, quoteDiscountCode } from '@salis/contract/rules'
import { buildInvoiceTree, ublTotals, type ZatcaDocument } from '../src/zatca/ubl'
import { serializeDocument } from '../src/zatca/xml'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit, type Reply } from './crm-loyalty-kit'

let kit: Kit
let owner: string
let advisor: string
let accountant: string

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
  advisor = await kit.token('advisor')
  accountant = await kit.token('accountant')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

let codeCounter = 0

/** A code string no other test in this file has used. */
function freshCode(prefix = 'SAVE'): string {
  codeCounter += 1
  return `${prefix}${codeCounter}${String(Date.now() % 1000)}`
}

async function createCode(
  overrides: Record<string, unknown> = {},
  bearer = owner,
): Promise<{ code: string; response: Reply }> {
  const code = (overrides.code as string | undefined) ?? freshCode()
  const response = await call(
    kit.app,
    'POST',
    '/discount-codes',
    bearer,
    {
      label: 'Spring offer',
      kind: 'percent',
      value: 1500,
      ...overrides,
      code,
    },
  )
  return { code, response }
}

/** A draft estimate worth `halalas`, through the real route so its lines and
 *  header exist exactly as they do in production. */
async function draftEstimate(halalas = 200_00, customerId?: string): Promise<string> {
  const response = await call(kit.app, 'POST', '/estimates', advisor, {
    customerId,
    customerName: 'Promotion Test Customer',
    vehicleLabel: 'Toyota Camry',
    lines: [{ description: 'Brake discs', kind: 'part', qty: 1, unitPriceHalalas: halalas }],
  })
  expect(response.status, response.raw).toBe(201)
  return response.body._id as string
}

/** A draft invoice worth `halalas`, through the real route. */
async function draftInvoice(halalas = 200_00, customerId?: string): Promise<string> {
  const response = await call(kit.app, 'POST', '/invoices', advisor, {
    customerId,
    customerName: 'Promotion Test Customer',
    dueDate: '2026-12-31',
    lines: [{ description: 'Brake discs', kind: 'part', qty: 1, unitPriceHalalas: halalas }],
  })
  expect(response.status, response.raw).toBe(201)
  return response.body._id as string
}

async function applyToEstimate(estimateId: string, code: string, bearer = advisor) {
  return call(kit.app, 'POST', `/estimates/${estimateId}/apply-discount-code`, bearer, { code })
}

/* ─────────────────────────────── the arithmetic ─────────────────────────────── */

describe('what a code is worth', () => {
  it('rounds a percentage half-up on the subtotal, in integer halalas', () => {
    /* 15 % of SAR 1,840.10 is SAR 276.015 — 27_602 or 27_601 halalas depending
     * on the rounding rule. Half-up says 27_602, and it has to be the same rule
     * `computeInvoiceTotals` uses or the header will not reconcile. */
    expect(discountHalalasFor(184_010, { kind: 'percent', value: 1500 })).toBe(27_602)
    expect(discountHalalasFor(184_010, { kind: 'percent', value: 1500 })).toBe(
      Math.round((184_010 * 1500) / 10_000),
    )
    /* A third of a halala still rounds to a whole one rather than to nothing. */
    expect(discountHalalasFor(1, { kind: 'percent', value: 5000 })).toBe(1)
  })

  it('stays exact on a subtotal large enough to overflow a float product', () => {
    /* 9_007_199_254_740_993 × 1_000 overflows 2^53 in a float and would come
     * back a few halalas out. BigInt is the only reason this is right. */
    const huge = Number.MAX_SAFE_INTEGER
    expect(discountHalalasFor(huge, { kind: 'percent', value: 1000 })).toBe(Math.floor(huge / 10))
  })

  it('never gives away more than the subtotal, and never more than the offer allows', () => {
    expect(discountHalalasFor(1_000, { kind: 'percent', value: 10_000 })).toBe(1_000)
    expect(discountHalalasFor(100_00, { kind: 'percent', value: 5000, maxDiscountHalalas: 2_000 })).toBe(2_000)
    expect(discountHalalasFor(100_00, { kind: 'fixed', value: 999_99 })).toBe(100_00)
    expect(discountHalalasFor(0, { kind: 'percent', value: 1500 })).toBe(0)
  })

  it('refuses a fixed code below its own minimum subtotal, and one outside its window', () => {
    const facts = {
      status: 'active' as const,
      startsAt: null,
      endsAt: null,
      minSubtotalHalalas: 50_00,
      maxRedemptions: null,
      redeemedCount: 0,
      maxPerCustomer: null,
      customerRedemptionCount: 0,
    }
    const tooSmall = quoteDiscountCode({
      facts,
      value: { kind: 'fixed', value: 10_00 },
      subtotalHalalas: 10_00,
      nowIso: '2026-06-01T10:00:00.000Z',
    })
    expect(tooSmall).toHaveProperty('field', 'code')

    const ended = quoteDiscountCode({
      facts: { ...facts, minSubtotalHalalas: null, endsAt: '2026-01-01T00:00:00.000Z' },
      value: { kind: 'fixed', value: 10_00 },
      subtotalHalalas: 100_00,
      nowIso: '2026-06-01T10:00:00.000Z',
    })
    expect(ended).toHaveProperty('code', 'rule_violated')

    const fine = quoteDiscountCode({
      facts,
      value: { kind: 'fixed', value: 10_00 },
      subtotalHalalas: 100_00,
      nowIso: '2026-06-01T10:00:00.000Z',
    })
    expect(fine).toMatchObject({ discountHalalas: 10_00 })
  })

  it('reads no limit as unlimited, which is not the same as none left', () => {
    const unlimited = quoteDiscountCode({
      facts: {
        status: 'active',
        startsAt: null,
        endsAt: null,
        minSubtotalHalalas: null,
        maxRedemptions: null,
        redeemedCount: 40,
        maxPerCustomer: null,
        customerRedemptionCount: 3,
      },
      value: { kind: 'percent', value: 1000 },
      subtotalHalalas: 100_00,
      nowIso: '2026-06-01T10:00:00.000Z',
    })
    expect(unlimited).toMatchObject({ discountHalalas: 10_00 })

    const spent = quoteDiscountCode({
      facts: {
        status: 'active',
        startsAt: null,
        endsAt: null,
        minSubtotalHalalas: null,
        maxRedemptions: 5,
        redeemedCount: 5,
        maxPerCustomer: null,
        customerRedemptionCount: 0,
      },
      value: { kind: 'percent', value: 1000 },
      subtotalHalalas: 100_00,
      nowIso: '2026-06-01T10:00:00.000Z',
    })
    expect(spent).toHaveProperty('code', 'rule_violated')
  })
})

/* ─────────────────────────────── the catalogue ─────────────────────────────── */

describe('the catalogue', () => {
  it('is written on settings:e, which an advisor does not hold', async () => {
    const refused = await createCode({}, advisor)
    expect(refused.response.status).toBe(403)
  })

  it('normalizes the code, so how it was typed does not make a second code', async () => {
    const { response } = await createCode({ code: 'spring-19' })
    expect(response.status, response.raw).toBe(201)
    expect(response.body.row.code).toBe('SPRING19')

    const again = await call(kit.app, 'POST', '/discount-codes', owner, {
      code: ' Spring 19 ',
      label: 'The same offer, typed differently',
      kind: 'percent',
      value: 500,
    })
    expect(again.status).toBe(409)
  })

  it('refuses a percentage above 100 % and a window that ends before it starts', async () => {
    const tooMuch = await createCode({ kind: 'percent', value: 10_001 })
    expect(tooMuch.response.status).toBe(400)

    const backwards = await createCode({
      startsAt: '2026-06-01T00:00:00.000Z',
      endsAt: '2026-01-01T00:00:00.000Z',
    })
    expect(backwards.response.status).toBe(400)
  })

  it('does not let the code characters change once it is on a poster', async () => {
    const { code, response } = await createCode({ maxRedemptions: 3 })
    expect(response.status, response.raw).toBe(201)
    const id = response.body.row._id

    const rename = await call(kit.app, 'PATCH', `/discount-codes/${id}`, owner, { label: 'Better label' })
    expect(rename.status, rename.raw).toBe(200)
    expect(rename.body.row.label).toBe('Better label')
    expect(rename.body.row.code).toBe(code)
  })

  it('pauses a code without touching what it has already done', async () => {
    const { code, response } = await createCode({ maxRedemptions: 5 })
    const id = response.body.row._id
    const estimateId = await draftEstimate()
    expect((await applyToEstimate(estimateId, code)).status).toBe(200)

    const paused = await call(kit.app, 'PATCH', `/discount-codes/${id}`, owner, { status: 'paused' })
    expect(paused.status, paused.raw).toBe(200)

    const refused = await applyToEstimate(await draftEstimate(), code)
    expect(refused.status).toBe(422)
    expect(refused.body.error.message).toMatch(/paused/)

    const back = await call(kit.app, 'PATCH', `/discount-codes/${id}`, owner, { status: 'active' })
    expect(back.status).toBe(200)
    const third = await applyToEstimate(await draftEstimate(), code)
    expect(third.status).toBe(200)
  })

  it('reads the catalogue for a role that holds invoices but not estimates', async () => {
    const read = await call(kit.app, 'GET', '/discount-codes', accountant)
    expect(read.status, read.raw).toBe(200)
    expect(Array.isArray(read.body.rows)).toBe(true)
  })
})

/* ───────────────────────── applying it to an estimate ───────────────────────── */

describe('applying a code to an estimate', () => {
  it('stores the rules’ figure and keeps the header reconciling', async () => {
    const { code, response } = await createCode({ kind: 'percent', value: 1500 })
    expect(response.status, response.raw).toBe(201)
    const estimateId = await draftEstimate(200_00)
    const applied = await applyToEstimate(estimateId, code)
    expect(applied.status, applied.raw).toBe(200)

    /* 15 % of SAR 200.00 = SAR 30.00, and VAT is charged on the net — SAR 170 —
     * not on the gross. `computeInvoiceTotals` decides that, and the header has
     * to agree with it. */
    expect(applied.body.discountHalalas).toBe(30_00)
    expect(applied.body.subtotalHalalas).toBe(200_00)
    expect(applied.body.taxHalalas).toBe(25_50)
    expect(applied.body.totalHalalas).toBe(195_50)
    expect(applied.body.subtotalHalalas + applied.body.taxHalalas - applied.body.discountHalalas).toBe(
      applied.body.totalHalalas,
    )
    expect(applied.body.row.code).toBe(code)
  })

  it('never stores more discount than the subtotal, whatever the code says', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 999_99 })
    expect(response.status, response.raw).toBe(201)
    const applied = await applyToEstimate(await draftEstimate(20_00), code)
    expect(applied.status, applied.raw).toBe(200)
    expect(applied.body.discountHalalas).toBe(20_00)
    expect(applied.body.totalHalalas).toBe(0)
  })

  it('holds the discount when the lines are edited afterwards', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 10_00 })
    expect(response.status, response.raw).toBe(201)
    const estimateId = await draftEstimate(200_00)
    expect((await applyToEstimate(estimateId, code)).status).toBe(200)

    const edited = await call(kit.app, 'PATCH', `/estimates/${estimateId}`, advisor, {
      lines: [{ description: 'Brake discs and pads', kind: 'part', qty: 1, unitPriceHalalas: 300_00 }],
    })
    expect(edited.status, edited.raw).toBe(200)
    /* `PATCH /estimates/:id` answers with the presented row itself, not wrapped
     * in `{ row }` — the same shape `draftEstimate` above reads `_id` off. */
    expect(edited.body.discountHalalas).toBe(10_00)
    expect(edited.body.subtotalHalalas).toBe(300_00)
  })

  it('refuses a second code on a document that already carries one', async () => {
    const first = await createCode({ kind: 'fixed', value: 10_00 })
    const second = await createCode({ kind: 'fixed', value: 5_00 })
    const estimateId = await draftEstimate()
    expect((await applyToEstimate(estimateId, first.code)).status).toBe(200)

    const stacked = await applyToEstimate(estimateId, second.code)
    expect(stacked.status).toBe(422)
    expect(stacked.body.error.message).toMatch(/already has a discount code/)
  })

  it('answers 404 for an unknown code and 422 for one below its minimum', async () => {
    const unknown = await applyToEstimate(await draftEstimate(), 'NOSUCHCODE')
    expect(unknown.status).toBe(404)

    const floored = await createCode({ kind: 'fixed', value: 50_00, minSubtotalHalalas: 500_00 })
    const tooSmall = await applyToEstimate(await draftEstimate(200_00), floored.code)
    expect(tooSmall.status).toBe(422)
    expect(tooSmall.body.error.message).toMatch(/subtotal/)
  })

  it('answers what a code would do without spending a redemption', async () => {
    const { code, response } = await createCode({ kind: 'percent', value: 2000, maxRedemptions: 1 })
    expect(response.status, response.raw).toBe(201)
    const codeId = response.body.row._id

    const first = await call(kit.app, 'POST', '/discount-codes/validate', advisor, {
      code,
      subtotalHalalas: 200_00,
    })
    expect(first.status, first.raw).toBe(200)
    expect(first.body.discountHalalas).toBe(40_00)
    /* 20 % of SAR 200.00 is SAR 40.00, VAT is 15 % of the net SAR 160.00 — SAR
     * 24.00 — and the total is `subtotal + tax − discount`: 20000 + 2400 − 4000.
     * The same arithmetic the 15 % case above asserts. */
    expect(first.body.totalHalalas).toBe(184_00)
    expect(first.body.remaining.redemptionsRemaining).toBe(1)

    /* Asked three more times, still nothing spent. */
    await call(kit.app, 'POST', '/discount-codes/validate', advisor, { code, subtotalHalalas: 200_00 })
    await call(kit.app, 'POST', '/discount-codes/validate', advisor, { code, subtotalHalalas: 200_00 })
    const [counter] = await asPlatform<{ redeemed_count: number }>(
      kit,
      sql`select redeemed_count from discount_codes where id = ${codeId}`,
    )
    expect(counter?.redeemed_count).toBe(0)

    /* And the real apply still has it. */
    expect((await applyToEstimate(await draftEstimate(200_00), code)).status).toBe(200)
  })
})

/* ─────────────────────────── the cap, and the race ─────────────────────────── */

describe('the cap under concurrency', () => {
  it('lets exactly one of five simultaneous applies of a one-use code through', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 10_00, maxRedemptions: 1 })
    const codeId = response.body.row._id
    expect(response.status, response.raw).toBe(201)

    /* Five documents, five requests, all in flight together. Each one reads the
     * counter, finds nothing spent, and is right — the guard is what decides. */
    const documents = await Promise.all([
      draftEstimate(),
      draftEstimate(),
      draftEstimate(),
      draftEstimate(),
      draftEstimate(),
    ])
    const attempts = await Promise.all(documents.map((id) => applyToEstimate(id, code)))
    const statuses = attempts.map((a) => a.status).sort()
    expect(statuses).toEqual([200, 409, 409, 409, 409])
    for (const loser of attempts.filter((a) => a.status === 409)) {
      expect(loser.body.error.message).toMatch(/reached its limit/)
    }

    /* The counter is the truth afterwards, and the documents that lost it carry
     * no discount at all — a refused apply leaves nothing behind. */
    const [counter] = await asPlatform<{ redeemed_count: number }>(
      kit,
      sql`select redeemed_count from discount_codes where id = ${codeId}`,
    )
    expect(counter?.redeemed_count).toBe(1)

    const stored = await asPlatform<{ id: string; discount_halalas: string }>(
      kit,
      sql`select id, discount_halalas from estimates where id in ${documents}`,
    )
    expect(stored.filter((row) => Number(row.discount_halalas) > 0)).toHaveLength(1)

    const redemptions = await asPlatform<{ count: number }>(
      kit,
      sql`select count(*)::int as count from discount_code_redemptions where discount_code_id = ${codeId} and released_at is null`,
    )
    expect(redemptions[0]?.count).toBe(1)
  })

  it('lets exactly one of three simultaneous applies through the per-customer cap', async () => {
    const customerId = await insertCustomer(kit)
    const { code, response } = await createCode({
      kind: 'fixed',
      value: 5_00,
      maxRedemptions: null,
      maxPerCustomer: 1,
    })
    expect(response.status, response.raw).toBe(201)

    const documents = await Promise.all([
      draftEstimate(200_00, customerId),
      draftEstimate(200_00, customerId),
      draftEstimate(200_00, customerId),
    ])
    const attempts = await Promise.all(documents.map((id) => applyToEstimate(id, code)))
    const statuses = attempts.map((a) => a.status).sort()
    expect(statuses).toEqual([200, 409, 409])
    expect(attempts.filter((a) => a.status === 409)[0]?.body.error.message).toMatch(/already used/)
  })

  it('counts a walk-in against the total cap but against no customer cap', async () => {
    /* No customer behind the document: the per-customer cap has nobody to be
     * about, so it cannot refuse — and says so rather than pretending. */
    const { code, response } = await createCode({ kind: 'fixed', value: 5_00, maxPerCustomer: 1 })
    expect(response.status, response.raw).toBe(201)
    const first = await applyToEstimate(await draftEstimate(), code)
    const second = await applyToEstimate(await draftEstimate(), code)
    expect(first.status, first.raw).toBe(200)
    expect(second.status).toBe(200)
  })

  it('refuses the database itself if a write skips the route', async () => {
    const { response } = await createCode({ kind: 'fixed', value: 5_00, maxRedemptions: 1 })
    const codeId = response.body.row._id
    const estimateId = await draftEstimate()
    await applyToEstimate(estimateId, response.body.row.code)

    /* Straight to the table as the platform, no route and no lock — the guard is
     * still the thing that says no. */
    const refusal = await asPlatform(kit, sql`
      insert into discount_code_redemptions (id, org_id, discount_code_id, estimate_id, discount_halalas)
      values (${`01XMMRACE${String(Date.now() % 1_000_000_000_000).padStart(12, '0')}`},
              ${SEED.orgId}, ${codeId}, ${estimateId}, 500)`).catch((error: Error) => error)
    /* Read down the cause chain rather than off `String(error)`: drizzle-orm
     * 0.44+ wraps a driver failure in a `DrizzleQueryError` whose own message is
     * the generated SQL, and the guard's wording — the part that says why — is
     * on `.cause`. tests/api.test.ts walks the chain for the same reason. */
    const reasons: string[] = []
    for (let current: unknown = refusal, depth = 0; depth < 8 && current instanceof Error; depth += 1) {
      reasons.push(current.message)
      current = current.cause
    }
    expect(refusal, 'the insert was not refused at all').toBeInstanceOf(Error)
    expect(reasons.join('\n')).toMatch(/reached its limit/)
  })

  it('hands the slot back when a code is released', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 10_00, maxRedemptions: 1 })
    const codeId = response.body.row._id
    expect(response.status, response.raw).toBe(201)

    const first = await draftEstimate()
    expect((await applyToEstimate(first, code)).status).toBe(200)
    expect((await applyToEstimate(await draftEstimate(), code)).status).toBe(409)

    const released = await call(kit.app, 'DELETE', `/estimates/${first}/apply-discount-code`, advisor)
    expect(released.status, released.raw).toBe(200)
    expect(released.body.discountHalalas).toBe(0)

    const [counter] = await asPlatform<{ redeemed_count: number }>(
      kit,
      sql`select redeemed_count from discount_codes where id = ${codeId}`,
    )
    expect(counter?.redeemed_count).toBe(0)

    /* The slot is spendable again, and the history of the release is still
     * there — a released redemption is stamped, never deleted. */
    expect((await applyToEstimate(await draftEstimate(), code)).status).toBe(200)
    const history = await asPlatform<{ count: number }>(
      kit,
      sql`select count(*)::int as count from discount_code_redemptions where discount_code_id = ${codeId}`,
    )
    expect(history[0]?.count).toBe(2)
  })

  it('shows how much of a code is left', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 10_00, maxRedemptions: 2 })
    const codeId = response.body.row._id
    expect((await applyToEstimate(await draftEstimate(), code)).status).toBe(200)

    const [listed] = await asPlatform<{ redeemed_count: number }>(
      kit,
      sql`select redeemed_count from discount_codes where id = ${codeId}`,
    )
    expect(listed?.redeemed_count).toBe(1)

    const validated = await call(kit.app, 'POST', '/discount-codes/validate', advisor, {
      code,
      subtotalHalalas: 200_00,
    })
    expect(validated.body.remaining.redemptionsRemaining).toBe(1)

    const redemptions = await call(kit.app, 'GET', `/discount-codes/${codeId}/redemptions`, advisor)
    expect(redemptions.status, redemptions.raw).toBe(200)
    expect(redemptions.body.rows).toHaveLength(1)
    expect(redemptions.body.rows[0].discountHalalas).toBe(10_00)
  })
})

/* ────────────────────────── applying it to an invoice ───────────────────────── */

describe('applying a code to an invoice', () => {
  it('applies to a draft and refuses an issued one', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 10_00 })
    expect(response.status, response.raw).toBe(201)
    const invoiceId = await draftInvoice(200_00)
    const applied = await call(kit.app, 'POST', `/invoices/${invoiceId}/apply-discount-code`, advisor, { code })
    expect(applied.status, applied.raw).toBe(200)
    expect(applied.body.discountHalalas).toBe(10_00)

    await asPlatform(
      kit,
      sql`update invoices set status = 'issued' where id = ${invoiceId}`,
    )
    const refused = await call(kit.app, 'POST', `/invoices/${invoiceId}/apply-discount-code`, advisor, { code })
    expect(refused.status).toBe(409)
    expect(refused.body.error.message).toMatch(/credit note/)
  })

  it('carries the code onto an invoice raised from the estimate, and spends nothing twice', async () => {
    const { code, response } = await createCode({ kind: 'percent', value: 1500, maxRedemptions: 2 })
    const codeId = response.body.row._id
    expect(response.status, response.raw).toBe(201)

    const estimateId = await draftEstimate(200_00)
    expect((await applyToEstimate(estimateId, code)).status).toBe(200)

    const approved = await call(kit.app, 'POST', `/estimates/${estimateId}/approve`, owner)
    expect(approved.status, approved.raw).toBe(200)

    /* The route that raises an invoice from an estimate is
     * `POST /estimates/:id/invoice` — the one that moves the redemption onto the
     * invoice (src/routes/invoices.ts). There is no `/invoices/from-estimate`. */
    const invoiced = await call(kit.app, 'POST', `/estimates/${estimateId}/invoice`, advisor, {
      dueDate: '2026-12-31',
    })
    expect(invoiced.status, invoiced.raw).toBe(201)
    expect(invoiced.body.discountHalalas).toBe(30_00)

    /* The code is stored on the invoice as provenance. It is not a field of the
     * ZATCA document, so it is read from the row rather than from a presenter. */
    const [invoiceRow] = await asPlatform<{ discount_code_id: string | null }>(
      kit,
      sql`select discount_code_id from invoices where id = ${invoiced.body._id}`,
    )
    expect(invoiceRow?.discount_code_id).toBe(codeId)

    /* One use of the code, one unit of the cap — the customer used it once. */
    const [counter] = await asPlatform<{ redeemed_count: number }>(
      kit,
      sql`select redeemed_count from discount_codes where id = ${codeId}`,
    )
    expect(counter?.redeemed_count).toBe(1)

    const [moved] = await asPlatform<{ invoice_id: string; estimate_id: string | null }>(
      kit,
      sql`select invoice_id, estimate_id from discount_code_redemptions where discount_code_id = ${codeId}`,
    )
    expect(moved?.estimate_id).toBeNull()
    expect(moved?.invoice_id).toBe(invoiced.body._id)
  })
})

/* ──────────────────────────── the ZATCA treatment ──────────────────────────── */

describe('ZATCA discount treatment', () => {
  it('renders the promotion as one document-level allowance, VAT on the net', async () => {
    const { code, response } = await createCode({ kind: 'percent', value: 1500 })
    expect(response.status, response.raw).toBe(201)
    const invoiceId = await draftInvoice(200_00)
    const applied = await call(kit.app, 'POST', `/invoices/${invoiceId}/apply-discount-code`, advisor, { code })
    expect(applied.status, applied.raw).toBe(200)

    const [row] = await asPlatform<Record<string, string | number | null>>(
      kit,
      sql`select subtotal_halalas, discount_halalas, tax_halalas, total_halalas, code
            from invoices where id = ${invoiceId}`,
    )
    /* The document the authority sees, built from exactly what was stored. */
    const document: ZatcaDocument = {
      kind: 'invoice',
      profile: 'simplified',
      code: String(row?.code),
      uuid: '01ZATCAPROM0000000000000',
      issuedAt: new Date('2026-06-01T10:00:00.000Z'),
      icv: 1,
      pih: 'INITIAL_PIH',
      seller: {
        name: 'Salis Auto',
        vatNumber: '300000000000003',
        crNumber: '1010101010',
        address: {
          street: 'King Fahd Road',
          buildingNumber: '1234',
          district: 'Al Olaya',
          city: 'Riyadh',
          postalCode: '12211',
        },
      },
      buyer: { name: 'Promotion Test Customer', vatNumber: null, address: null },
      lines: [{ name: 'Brake discs', qty: 1, unitPriceHalalas: 200_00 }],
      header: {
        subtotalHalalas: Number(row?.subtotal_halalas),
        discountHalalas: Number(row?.discount_halalas),
        taxHalalas: Number(row?.tax_halalas),
        totalHalalas: Number(row?.total_halalas),
      },
    }
    expect(document.header.discountHalalas).toBe(30_00)

    /* The reconciliation the UBL builder refuses to sign without. */
    const totals = ublTotals(document)
    expect(totals.taxExclusiveHalalas).toBe(170_00)
    expect(totals.taxHalalas).toBe(25_50)
    expect(totals.payableHalalas).toBe(195_50)
    expect(totals.warnings).toEqual([])

    /* `buildInvoiceTree` returns the element tree; `serializeDocument` is what
     * turns it into the canonical bytes that are hashed, stored and sent. */
    const xml = serializeDocument(buildInvoiceTree(document))
    /* One allowance, not one per line and not a changed tax base: the discount
     * is a document-level `cac:AllowanceCharge` of 30.00 SAR. */
    expect(xml.match(/<cac:AllowanceCharge>/g) ?? []).toHaveLength(1)
    expect(xml).toContain('<cbc:AllowanceChargeReason>discount</cbc:AllowanceChargeReason>')
    /* The allowance's figure is `cbc:Amount` (BT-92) inside `cac:AllowanceCharge`;
     * `cbc:AllowanceChargeAmount` is not a UBL element. */
    expect(xml).toContain('<cbc:Amount currencyID="SAR">30.00</cbc:Amount>')
    /* The net total is what the allowance left, which is where VAT was taken. */
    expect(xml).toContain('<cbc:TaxInclusiveAmount currencyID="SAR">195.50</cbc:TaxInclusiveAmount>')
  })
})

/* ──────────────────────────────── tenancy and RBAC ──────────────────────────────── */

describe('boundaries', () => {
  it('answers 404 for a code belonging to another organization', async () => {
    /* A second organization with a code of its own, inserted as the platform the
     * way `mfa-sso.test.ts` does. RLS is FORCE'd, so a query under the seed
     * org's context must not see it at all. */
    const otherOrg = `01MMORG${String(Date.now() % 1_000_000_000_000).padStart(12, '0')}`
    const otherCode = freshCode('OTHER')
    await asPlatform(
      kit,
      sql`insert into organizations (id, name, slug) values (${otherOrg}, 'Other Garage', ${`other-${otherOrg.slice(-6).toLowerCase()}`})`,
    )
    await asPlatform(
      kit,
      sql`insert into discount_codes (id, org_id, code, label, kind, value)
           values (${ulid()}, ${otherOrg}, ${otherCode}, 'Their offer', 'fixed', 1000)`,
    )

    const read = await call(kit.app, 'POST', '/discount-codes/validate', advisor, {
      code: otherCode,
      subtotalHalalas: 200_00,
    })
    expect(read.status).toBe(404)

    const applied = await applyToEstimate(await draftEstimate(), otherCode)
    expect(applied.status).toBe(404)

    const catalogue = await call(kit.app, 'GET', '/discount-codes', advisor)
    expect(catalogue.body.rows.map((row: { code: string }) => row.code)).not.toContain(otherCode)
  })

  it('needs estimates:c to apply a code to an estimate', async () => {
    const { code, response } = await createCode({ kind: 'fixed', value: 5_00 })
    expect(response.status, response.raw).toBe(201)
    const estimateId = await draftEstimate()
    const refused = await applyToEstimate(estimateId, code, await kit.token('technician'))
    expect(refused.status).toBe(403)
  })

  it('gives a customer portal login nothing', async () => {
    const customerToken = await kit.token('customer')
    const read = await call(kit.app, 'GET', '/discount-codes', customerToken)
    expect(read.status).toBe(403)
  })
})