/** Workshop Flow · finance — the branch's end-of-day cash-up (`drizzle/0146`,
 *  `routes/daily-close.ts`).
 *
 *  The payments are written straight into PostgreSQL on the auth plane for a
 *  business date no seeded row uses, so the expected totals are known exactly
 *  and owe nothing to the fixtures. Every claim about the stored record is
 *  read back from the table, not from the response.
 *
 *  - GET sums the day's payments per tender for the caller's branch only;
 *  - POST needs `payments:a` and an Idempotency-Key, and a replay is a replay;
 *  - closing freezes the server's expected cash and the signed variance, a
 *    non-zero variance needs a note, and a closed day is final (409);
 *  - another branch's till is invisible to a branch-scoped role, and another
 *    tenant's record is not found.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const DAY = '2026-03-14'
const OTHER_DAY = '2026-03-15'

beforeAll(async () => {
  harness = await startHarness()
  await withAuthPlane(harness.handle.db, async (tx) => {
    const pay = (branchId: string, paidOn: string, method: string, amount: number) =>
      tx.execute(sql`insert into payments (id, org_id, branch_id, paid_on, method, amount_halalas)
                     values (${ulid()}, ${SEED.orgId}, ${branchId}, ${paidOn}, ${method}, ${amount})`)
    await pay(SEED.mainBranchId, DAY, 'Cash', 150000)
    await pay(SEED.mainBranchId, DAY, 'Cash', 34050)
    await pay(SEED.mainBranchId, DAY, 'Mada', 92000)
    await pay(SEED.mainBranchId, DAY, 'Visa', 8000)
    await pay(SEED.mainBranchId, DAY, 'Bank transfer', 250000)
    await pay(SEED.mainBranchId, DAY, 'Cheque', 10000)
    // Another branch, same day: never in the main branch's till.
    await pay(SEED.secondBranchId, DAY, 'Cash', 999900)
    await pay(SEED.mainBranchId, OTHER_DAY, 'Cash', 5000)
    // A cash refund paid out of the main till the same day: 20,000 halalas
    // leave the drawer, so the expected cash is 184,050 − 20,000.
    const invoiceId = ulid()
    await tx.execute(sql`insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                                              subtotal_halalas, discount_halalas, tax_halalas, total_halalas, issued_at)
                         values (${invoiceId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'INV-CLOSE-1', 'Till test', ${DAY}, 'paid',
                                 20000, 0, 0, 20000, ${`${DAY}T08:00:00Z`}::timestamptz)`)
    const noteId = ulid()
    await tx.execute(sql`insert into credit_notes (id, org_id, branch_id, code, invoice_id, invoice_code, invoice_issued_at,
                                                  customer_name, status, reason_code, reason,
                                                  subtotal_halalas, total_halalas, refundable_halalas, refunded_halalas)
                         values (${noteId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'CN-CLOSE-1', ${invoiceId}, 'INV-CLOSE-1',
                                 ${`${DAY}T08:00:00Z`}::timestamptz, 'Till test', 'issued',
                                 'goodwill', 'Daily close refund netting', 20000, 20000, 20000, 20000)`)
    await tx.execute(sql`insert into credit_note_refunds (id, org_id, branch_id, credit_note_id, invoice_id, paid_on, method, amount_halalas)
                         values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${noteId}, ${invoiceId}, ${DAY}, 'Cash', 20000)`)
    // A refund on another day, and one at the other branch: neither touches this till.
    await tx.execute(sql`insert into credit_note_refunds (id, org_id, branch_id, credit_note_id, invoice_id, paid_on, method, amount_halalas)
                         values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${noteId}, ${invoiceId}, ${OTHER_DAY}, 'Cash', 1000)`)
    await tx.execute(sql`insert into credit_note_refunds (id, org_id, branch_id, credit_note_id, invoice_id, paid_on, method, amount_halalas)
                         values (${ulid()}, ${SEED.orgId}, ${SEED.secondBranchId}, ${noteId}, ${invoiceId}, ${DAY}, 'Cash', 1000)`)
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const freshKey = () => `close-${crypto.randomUUID()}`

async function get(url: string, bearer: string) {
  return harness.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
}

/** `key: null` sends no Idempotency-Key at all. */
async function post(bearer: string, body: unknown, key: string | null = freshKey()) {
  return harness.app.inject({
    method: 'POST',
    url: '/api/v1/daily-close',
    headers: {
      authorization: `Bearer ${bearer}`,
      'content-type': 'application/json',
      ...(key === null ? {} : { 'idempotency-key': key }),
    },
    payload: body as Record<string, unknown>,
  })
}

async function stored(businessDate: string, branchId: string = SEED.mainBranchId) {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const rows = (await tx.execute(
      sql`select status, expected_cash_halalas, counted_cash_halalas, variance_halalas,
                 card_total_halalas, transfer_total_halalas, invoice_count, note, closed_by, closed_at
            from daily_closes
           where org_id = ${SEED.orgId} and branch_id = ${branchId} and business_date = ${businessDate}`,
    )) as unknown as Array<Record<string, unknown>>
    return rows
  })
}

describe('GET /daily-close', () => {
  it("sums the day's payments per tender for the caller's own branch, net of same-day refunds", async () => {
    const res = await get(`/daily-close?date=${DAY}`, await harness.token('manager'))
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.businessDate).toBe(DAY)
    expect(body.branchId).toBe(SEED.mainBranchId)
    expect(body.expected).toEqual({
      cashHalalas: 164050,
      cardHalalas: 100000,
      transferHalalas: 250000,
      otherHalalas: 10000,
      invoiceCount: 0,
      paymentCount: 6,
    })
    expect(body.close).toBeNull()
  })

  it('refuses a date that is not a real day', async () => {
    const res = await get('/daily-close?date=2026-02-31', await harness.token('manager'))
    expect(res.statusCode).toBe(400)
    expect(res.json().error.field).toBe('date')
  })

  it('is refused to a role without payments access', async () => {
    const res = await get(`/daily-close?date=${DAY}`, await harness.token('technician'))
    expect(res.statusCode).toBe(403)
  })
})

describe('POST /daily-close', () => {
  it('lets reception read the day but neither open nor close it', async () => {
    const token = await harness.token('frontdesk')
    expect((await get(`/daily-close?date=${DAY}`, token)).statusCode).toBe(200)
    for (const action of ['open', 'close'] as const) {
      const res = await post(token, { action, businessDate: DAY, countedCashHalalas: 0 })
      expect(res.statusCode).toBe(403)
    }
    expect(await stored(DAY)).toHaveLength(0)
  })

  it('needs payments approval, not only payments create', async () => {
    const res = await post(await harness.token('advisor'), { action: 'open', businessDate: DAY })
    expect(res.statusCode).toBe(403)
    expect(await stored(DAY)).toHaveLength(0)
  })

  it('refuses a write without an Idempotency-Key', async () => {
    const res = await post(await harness.token('manager'), { action: 'open', businessDate: DAY }, null)
    expect(res.statusCode).toBe(400)
    expect(res.json().error.field).toBe('Idempotency-Key')
    expect(await stored(DAY)).toHaveLength(0)
  })

  it('opens the day with a provisional count and the server-computed expected cash', async () => {
    const res = await post(await harness.token('manager'), { action: 'open', businessDate: DAY, countedCashHalalas: 180000 })
    expect(res.statusCode).toBe(200)
    const [row] = await stored(DAY)
    expect(row).toMatchObject({ status: 'open', note: null, closed_by: null, closed_at: null })
    expect(Number(row?.expected_cash_halalas)).toBe(164050)
    expect(Number(row?.counted_cash_halalas)).toBe(180000)
    expect(Number(row?.variance_halalas)).toBe(15950)
    expect(Number(row?.card_total_halalas)).toBe(100000)
    expect(Number(row?.transfer_total_halalas)).toBe(250000)
  })

  it('refuses to close with an unexplained variance', async () => {
    const res = await post(await harness.token('manager'), { action: 'close', businessDate: DAY, countedCashHalalas: 180000 })
    expect(res.statusCode).toBe(422)
    expect(res.json().error.field).toBe('note')
    const [row] = await stored(DAY)
    expect(row?.status).toBe('open')
  })

  it('closes once; a replay returns the same answer and a second close is a conflict', async () => {
    const manager = await harness.token('manager')
    const key = freshKey()
    const body = { action: 'close', businessDate: DAY, countedCashHalalas: 180000, note: 'Change float over' }
    const first = await post(manager, body, key)
    expect(first.statusCode).toBe(200)
    expect(first.json().close).toMatchObject({ status: 'closed', varianceHalalas: 15950, note: 'Change float over' })

    const replay = await post(manager, body, key)
    expect(replay.statusCode).toBe(200)
    expect(replay.json()).toEqual(first.json())

    const again = await post(manager, { ...body, countedCashHalalas: 164050 })
    expect(again.statusCode).toBe(409)

    const rows = await stored(DAY)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'closed' })
    expect(rows[0]?.closed_by).not.toBeNull()
    expect(rows[0]?.closed_at).not.toBeNull()
    expect(Number(rows[0]?.counted_cash_halalas)).toBe(180000)

    const read = await get(`/daily-close?date=${DAY}`, manager)
    expect(read.json().close).toMatchObject({ status: 'closed', expectedCashHalalas: 164050 })
  })

  it('closes a balanced day without a note', async () => {
    const res = await post(await harness.token('manager'), {
      action: 'close',
      businessDate: OTHER_DAY,
      // 5,000 collected, 1,000 refunded in cash the same day.
      countedCashHalalas: 4000,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().close).toMatchObject({ status: 'closed', varianceHalalas: 0, note: null })
  })

  it('refuses a business date in the future', async () => {
    const res = await post(await harness.token('manager'), { action: 'open', businessDate: '2999-01-01' })
    expect(res.statusCode).toBe(422)
    expect(res.json().error.field).toBe('businessDate')
  })
})

describe('isolation', () => {
  it("does not let a branch-scoped role read or write another branch's till", async () => {
    const manager = await harness.token('manager')
    const read = await get(`/daily-close?date=${DAY}&branchId=${SEED.secondBranchId}`, manager)
    // The branchId is ignored for a branch-scoped role: it gets its own till.
    expect(read.json().branchId).toBe(SEED.mainBranchId)

    await post(manager, { action: 'open', businessDate: '2026-03-10', branchId: SEED.secondBranchId })
    expect(await stored('2026-03-10', SEED.secondBranchId)).toHaveLength(0)
  })

  it("lets an org-wide role name a branch, and sums only that branch's payments", async () => {
    const res = await get(`/daily-close?date=${DAY}&branchId=${SEED.secondBranchId}`, await harness.token('owner'))
    expect(res.statusCode).toBe(200)
    expect(res.json().expected.cashHalalas).toBe(998900)
    expect(res.json().close).toBeNull()
  })

  it('refuses a branch that is not one of the organization\'s, as not found', async () => {
    const owner = await harness.token('owner')
    const read = await get(`/daily-close?date=${DAY}&branchId=${SEED.otherBranchId}`, owner)
    expect(read.statusCode).toBe(404)
    const write = await post(owner, { action: 'open', businessDate: '2026-03-11', branchId: '01JAAAAAAAAAAAAAAAAAAANOPE' })
    expect(write.statusCode).toBe(404)
  })

  it("never shows one tenant another tenant's close", async () => {
    const res = await get(`/daily-close?date=${DAY}`, await harness.token('manager', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    }))
    expect(res.statusCode).toBe(200)
    expect(res.json().close).toBeNull()
    expect(res.json().expected.cashHalalas).toBe(0)
  })
})
