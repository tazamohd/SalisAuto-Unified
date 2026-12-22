/** The due date an invoice takes when the caller sends none (task 1.5.2).
 *
 *  Payment terms are the organization's standing answer, not a number baked
 *  into the client: the Financial Settings screen used to say "Net 30" in
 *  hardcoded text, the invoice form used to send "today + 30 days" whichever
 *  organization it was raised for, and a fleet that pays on the thirtieth
 *  and a walk-in customer who pays on the day were the same workshop.
 *
 *  So the due date is the server's: the organization names one of its own
 *  payment terms (D-002), and the server computes the date from that term's
 *  own lines. A caller that sends a date keeps it — that is a caller's own
 *  commercial decision.
 *
 *  These tests pin that, and pin the refusal when the organization has no
 *  answer: a due date nobody chose is a decision taken silently on the
 *  organization's behalf, and an invoice cannot be stored without a date.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { computeDueDate } from '@salis/contract'
import { riyadhToday } from '@salis/contract/rules'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

const LINES = [{ description: 'Diagnostic labour', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }]
const NET_30 = [{ valueType: 'balance' as const, days: 30, endOfMonth: false }]

interface Term {
  _id: string
  name: string
}

interface Invoice {
  _id: string
  id: string
  dueDate: string
  status: string
}

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** A payment term the organization keeps: net 30, one balance line. */
async function paymentTerm(name: string): Promise<Term> {
  const created = await api('accountant').post('/api/v1/accounting/payment-terms', undefined, { name, lines: NET_30 })
  return expectStatus(created, 201) as Term
}

/** Sets the organization's default payment term (D-002). */
async function setDefaultTerm(termId: string): Promise<void> {
  const res = await api('owner').put('/api/v1/org-decisions/finance.defaultPaymentTermsDays', undefined, {
    value: termId,
  })
  expect([200, 201]).toContain(res.status)
}

async function createInvoice(body: Record<string, unknown>): Promise<{ status: number; text: string; body: unknown }> {
  const res = await api('accountant').post(
    '/api/v1/invoices',
    undefined,
    { customerName: 'Terms Customer', lines: LINES, ...body },
    { headers: { 'idempotency-key': idemKey('term') } },
  )
  return { status: res.status, text: res.text, body: res.body }
}

describe('the due date an invoice takes when the caller sends none (1.5.2)', () => {
  it('dates the invoice from the organization\'s own payment term', async () => {
    const term = await paymentTerm('Net 30 for the terms test')
    await setDefaultTerm(term._id)

    const created = await createInvoice({})
    expect(created.status, created.text).toBe(201)
    const invoice = created.body as Invoice
    expect(invoice.dueDate).toBe(computeDueDate(riyadhToday(), { lines: NET_30 }))
  })

  it('keeps a due date the caller sent of its own', async () => {
    const term = await paymentTerm('Net 45 for the terms test')
    await setDefaultTerm(term._id)

    const created = await createInvoice({ dueDate: '2027-03-15' })
    expect(created.status, created.text).toBe(201)
    expect((created.body as Invoice).dueDate).toBe('2027-03-15')
  })

  it('refuses an invoice it cannot date, rather than dating it by a number nobody chose', async () => {
    /* The organization with no term set. The decision key is cleared, and the
     * invoice that follows says what is missing. */
    const cleared = await api('owner').delete('/api/v1/org-decisions/finance.defaultPaymentTermsDays')
    expect([200, 204]).toContain(cleared.status)

    const created = await createInvoice({})
    expect(created.status, created.text).not.toBe(201)
    expect(created.text).toMatch(/payment term/i)
  })

  it('does not take the neighbouring tenant\'s term', async () => {
    const term = await paymentTerm('Net 60 for the terms test')
    await setDefaultTerm(term._id)

    const other = await api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }).post(
      '/api/v1/invoices',
      undefined,
      { customerName: 'Other Tenant Customer', lines: LINES },
      { headers: { 'idempotency-key': idemKey('term-other') } },
    )
    /* The other organization has no term of its own, so it cannot date an
     * invoice either — and it certainly does not borrow this one. */
    expect(other.status, other.text).not.toBe(201)
  })
})
