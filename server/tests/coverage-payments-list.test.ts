/** MVP-10 coverage — `GET /payments`, the organisation-wide payment list.
 *
 *  The MVP journey manifest names this call in GP-MVP-02 step CYC-13 ("the
 *  garage reads what has been taken"), and the instrumented sweep over every
 *  suite the manifest cites found it reached by none of them: the money-in
 *  tests all read payments back through `GET /invoices/:id/payments`, one
 *  invoice at a time, so the cross-invoice list — the one an accountant
 *  actually opens — had never answered a request in the suite.
 *
 *  What is pinned here is what a list of money rows must not get wrong:
 *
 *  - **It is the ledger's own figures.** The row is read back in halalas and
 *    must equal the payment that was taken, through the real payment route
 *    rather than an insert — a list that rounds or re-derives money is a
 *    reconciliation bug that no per-invoice read would catch.
 *  - **It stops at the tenant boundary.** A neighbouring organisation's
 *    payment is absent from the list, and `withTenant` — not the filter — is
 *    what keeps it out, so the assertion is made with no filter at all.
 *  - **The filter narrows, it does not widen.** `filter[invoiceId]` returns
 *    that invoice's payment and excludes the other one taken in the same
 *    organisation.
 *  - **`payments:v` is the grant.** The matrix in `packages/contract/src/rbac.ts`
 *    gives owner, accountant and manager the read and gives technician, qc,
 *    parts, hr and callcenter nothing; a role without it is refused 403 rather
 *    than served an empty list, which would read like "no money taken".
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<ReturnType<typeof client>>

interface Row {
  _id: string
  amountHalalas: number
  invoiceId: string
}

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

/** An issued invoice with one payment on it, through the routes that own
 *  both, so the row under test is the one the money path really wrote. */
async function paidInvoice(
  caller: ReturnType<ReturnType<typeof client>>,
  amountHalalas: number,
): Promise<{ invoiceId: string; paymentId: string }> {
  const draft = expectStatus(
    await caller.post('/api/v1/invoices', undefined, {
      customerName: 'Payments List Customer',
      dueDate: '2026-12-31',
      lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: amountHalalas }],
    }),
    201,
  ) as { _id: string }
  expectStatus(await caller.post('/api/v1/invoices/:id/issue', { id: draft._id }, {}), 200)
  /* The settle route answers with the payment *and* the invoice it moved, so
   * the row id is under `payment`. */
  const settled = expectStatus(
    await caller.post(
      '/api/v1/invoices/:id/payments',
      { id: draft._id },
      { amountHalalas, method: 'Cash', paidOn: '2026-07-01' },
      { headers: { 'idempotency-key': idemKey('m10-pay') } },
    ),
    201,
  ) as { payment: { _id: string } }
  return { invoiceId: draft._id, paymentId: settled.payment._id }
}

let first: { invoiceId: string; paymentId: string }
let second: { invoiceId: string; paymentId: string }
let neighbour: { invoiceId: string; paymentId: string }

/** The neighbour's payment, written directly.
 *
 *  The seeded neighbour is deliberately minimal — no VAT registration and no
 *  chart of accounts — so the money route refuses to issue or post there, and
 *  rightly: those refusals are other suites' subjects. The row this file needs
 *  from the neighbour is only something that must *not* appear in our list, so
 *  it is inserted against the neighbour invoice the seed already creates. The
 *  payments asserted for amount and filter below are the route-written ones. */
async function neighbourPaymentRow(): Promise<{ invoiceId: string; paymentId: string }> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const found = (await tx.execute(
      sql`select id, branch_id from invoices where org_id = ${SEED.otherOrgId} and code = 'INV-NEIGHBOUR-0001' limit 1`,
    )) as unknown as { id: string; branch_id: string | null }[]
    const invoice = found[0]
    if (!invoice) throw new Error('the seed no longer creates INV-NEIGHBOUR-0001')
    const paymentId = ulid()
    await tx.execute(sql`
      insert into payments (id, org_id, branch_id, invoice_id, paid_on, method, amount_halalas)
      values (${paymentId}, ${SEED.otherOrgId}, ${invoice.branch_id}, ${invoice.id}, '2026-07-01', 'Cash', ${99_00})`)
    return { invoiceId: invoice.id, paymentId }
  })
}

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)('accountant')
  first = await paidInvoice(api, 120_00)
  second = await paidInvoice(api, 35_50)
  neighbour = await neighbourPaymentRow()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('GET /payments (MVP journey CYC-13)', () => {
  it('lists the organisation’s payments with the halalas the money path wrote', async () => {
    const body = expectStatus(await api.get('/api/v1/payments'), 200) as { rows: Row[] }
    const mine = body.rows.filter((row) => row._id === first.paymentId || row._id === second.paymentId)
    expect(mine.map((row) => row._id).sort()).toEqual([first.paymentId, second.paymentId].sort())
    const amounts = new Map(mine.map((row) => [row._id, row.amountHalalas]))
    /* Integer money, read back exactly: 35.50 SAR is 3 550 halalas and must
     * not arrive as 35.5 of anything. */
    expect(amounts.get(first.paymentId)).toBe(120_00)
    expect(amounts.get(second.paymentId)).toBe(35_50)
  })

  it('never shows a neighbouring organisation’s payment, with no filter to hide behind', async () => {
    const body = expectStatus(await api.get('/api/v1/payments'), 200) as { rows: Row[] }
    expect(body.rows.some((row) => row._id === neighbour.paymentId)).toBe(false)

    /* And the neighbour's own accountant sees theirs and not ours: the
     * boundary holds from both sides, which one-sided checks miss. */
    const theirs = expectStatus(await client(harness)('accountant', OTHER).get('/api/v1/payments'), 200) as {
      rows: Row[]
    }
    expect(theirs.rows.some((row) => row._id === neighbour.paymentId)).toBe(true)
    expect(theirs.rows.some((row) => row._id === first.paymentId)).toBe(false)
  })

  it('narrows to one invoice when asked, and excludes the other', async () => {
    const body = expectStatus(
      await api.get('/api/v1/payments', undefined, { query: { 'filter[invoiceId]': first.invoiceId } }),
      200,
    ) as { rows: Row[] }
    expect(body.rows.map((row) => row._id)).toEqual([first.paymentId])
    expect(body.rows[0]!.invoiceId).toBe(first.invoiceId)
  })

  it('answers every role the way the payments grant says, and refuses rather than emptying', async () => {
    for (const role of ['owner', 'accountant', 'manager'] as RoleId[]) {
      const reply = await client(harness)(role).get('/api/v1/payments')
      expect(reply.status, `${role}: ${reply.text}`).toBe(200)
    }
    for (const role of ['technician', 'qc', 'parts', 'hr', 'callcenter'] as RoleId[]) {
      const reply = await client(harness)(role).get('/api/v1/payments')
      /* 403, not 200 with an empty list: "you may not look" and "nothing was
       * taken today" are different answers and must not look alike. */
      expect(reply.status, `${role}: ${reply.text}`).toBe(403)
    }
  })
})
