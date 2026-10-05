/** Regression: a bank statement line could be reconciled to a receipt that
 *  does not exist in the caller's tenant.
 *
 *  `POST /bank-statements/:id/match` stored whatever `receiptId` the body
 *  carried. `matched_receipt_id` has no foreign key, so a ULID that named no
 *  receipt at all — or another organization's receipt, invisible under RLS —
 *  was accepted, and the line read as settled against a book entry nobody
 *  could open. The reference is now resolved under the caller's RLS context
 *  first, and an unresolvable one is a 404 that leaves the line unmatched.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function unmatchedLineId(): Promise<string> {
  const rows = expectStatus(await api('accountant').get('/api/v1/bank-statements'), 200).rows as {
    _id: string
    matched: boolean
  }[]
  const line = rows.find((row) => !row.matched)
  expect(line, 'the seed carries an unmatched statement line').toBeTruthy()
  return line!._id
}

async function matched(id: string): Promise<boolean> {
  return expectStatus(await api('accountant').get('/api/v1/bank-statements/:id', { id }), 200).matched as boolean
}

describe('POST /bank-statements/:id/match with a receipt reference', () => {
  it('refuses a receipt id that names no receipt (404) and leaves the line unmatched', async () => {
    const id = await unmatchedLineId()
    const reply = await api('accountant').post(
      '/api/v1/bank-statements/:id/match',
      { id },
      { receiptId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' },
    )
    expectStatus(reply, 404)
    expect(await matched(id)).toBe(false)
  })

  it("refuses another tenant's receipt (404, not a silent cross-tenant link)", async () => {
    /* The neighbour's receipt is written directly: its seeded books carry no
     * chart of accounts, so raising one through the API (which posts to the
     * ledger) is refused there. The route under test only needs the row. */
    const theirId = '01JBBBBBBBBBBBBBBBBBBRCPT1'
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`
        insert into receipts (id, org_id, branch_id, code, receipt_date, customer_name, method, amount_halalas, status)
        values (${theirId}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'RCPT-NEIGHBOUR-1', '2026-09-01',
                'Neighbour customer', 'Cash', 1000, 'confirmed')`),
    )
    const theirReceipt = { _id: theirId }

    const id = await unmatchedLineId()
    const reply = await api('accountant').post('/api/v1/bank-statements/:id/match', { id }, { receiptId: theirReceipt._id })
    expectStatus(reply, 404)
    expect(await matched(id)).toBe(false)
  })

  it("still reconciles to one of this tenant's own receipts", async () => {
    const [mine] = expectStatus(await api('accountant').get('/api/v1/receipts'), 200).rows as { _id: string }[]
    const id = await unmatchedLineId()
    const reply = await api('accountant').post('/api/v1/bank-statements/:id/match', { id }, { receiptId: mine!._id })
    expect(expectStatus(reply, 200)).toMatchObject({ matched: true, matchedReceiptId: mine!._id })
  })
})
