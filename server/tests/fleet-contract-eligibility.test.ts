/** SALIS §12 business rules, enforced end to end against a real database.
 *
 *  §12 rule 2 — **a fleet service contract must be eligible at the moment a
 *  transaction is raised against it.** The fleet-contract lifecycle already
 *  existed (`fleets.contract_status` / `contract_start_date` /
 *  `contract_end_date`, the status machine and the renew action), but no route
 *  read it when a transaction was created: an invoice, estimate or job card
 *  could be raised against a fleet whose contract was expired or suspended,
 *  because nothing consulted the contract at creation time.
 *
 *  The gate (`@salis/contract` `canUseContract` / `checkContractUsable`,
 *  enforced by `assertFleetContractUsable` in
 *  `server/src/modules/fleets/fleets.service.ts` on the invoice, estimate and
 *  job-card create routes) closes that: a transaction for a fleet customer —
 *  linked through `customers.fleet_id` — is refused `422 rule_violated` unless
 *  the fleet's contract is `active` and today sits inside
 *  `[contract_start_date, contract_end_date]`.
 *
 *  V5-26-FOLLOWUP · FLEET-CONTRACT-ELIGIBILITY — the realised follow-up: the
 *  rule is proven for an expired contract, a suspended one, an active contract
 *  whose term has lapsed, and an active, in-term contract that is accepted.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'
import { testPlate } from './plates'

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

const DAY_MS = 86_400_000
const isoDay = (offsetDays: number): string =>
  new Date(Date.now() + offsetDays * DAY_MS).toISOString().slice(0, 10)

/** A fleet contract with every term supplied, so each case says exactly what it
 *  tests rather than leaning on a column default. */
interface Contract {
  contractStatus: 'active' | 'renewal' | 'expired' | 'suspended'
  contractStartDate: string
  contractEndDate: string
}

const ACTIVE_IN_TERM: Contract = {
  contractStatus: 'active',
  contractStartDate: isoDay(-30),
  contractEndDate: isoDay(365),
}
const EXPIRED: Contract = {
  contractStatus: 'expired',
  contractStartDate: isoDay(-400),
  contractEndDate: isoDay(-35),
}
const SUSPENDED: Contract = {
  contractStatus: 'suspended',
  contractStartDate: isoDay(-30),
  contractEndDate: isoDay(365),
}
/** Active on paper, but its term has already run out — the date half of the
 *  rule, independent of the status half. */
const ACTIVE_BUT_LAPSED: Contract = {
  contractStatus: 'active',
  contractStartDate: isoDay(-400),
  contractEndDate: isoDay(-1),
}

let seq = 0

/** Creates a fleet with the given contract and a fleet customer linked to it,
 *  and returns the customer the transaction routes will name. */
async function fleetCustomer(contract: Contract): Promise<{ id: string; name: string }> {
  seq += 1
  const fleet = expectStatus(
    await api('manager').post('/api/v1/fleets', undefined, {
      name: `§12 Fleet ${seq}`,
      ...contract,
    }),
    201,
  ) as { _id: string }

  const name = `Fleet Driver ${seq}`
  const customer = expectStatus(
    await api('frontdesk').post('/api/v1/customers', undefined, {
      name,
      phone: `+966 55 ${String(100_000 + seq).slice(-6)}`,
      type: 'fleet',
      fleetId: fleet._id,
    }),
    201,
  ) as { _id: string }
  return { id: customer._id, name }
}

const INVOICE_LINES = [
  { description: 'Fleet service labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 },
]

/** The three transaction create routes the gate protects, each naming the
 *  fleet customer the way its own form does. Each returns the raw reply so a
 *  test can assert the status and, on a refusal, the rule envelope. */
const transactions = {
  invoice: (customer: { id: string; name: string }) =>
    api('accountant').post(
      '/api/v1/invoices',
      undefined,
      { customerName: customer.name, customerId: customer.id, dueDate: isoDay(30), lines: INVOICE_LINES },
      { headers: { 'idempotency-key': idemKey('inv') } },
    ),
  estimate: (customer: { id: string; name: string }) =>
    api('advisor').post('/api/v1/estimates', undefined, {
      customerName: customer.name,
      customerId: customer.id,
      vehicleLabel: 'Toyota Hiace 2023',
      lines: INVOICE_LINES,
    }),
  jobCard: (customer: { id: string; name: string }) =>
    api('advisor').post('/api/v1/jobs', undefined, {
      customerName: customer.name,
      customerId: customer.id,
      vehiclePlate: testPlate(), vehicleLabel: 'Toyota Hiace 2023',
      service: 'maintenance',
    }),
} as const

type TxKind = keyof typeof transactions

describe('Business rules — SALIS §12', () => {
  describe('Rule 2 — a fleet service contract must be eligible when a transaction is raised (checkContractUsable)', () => {
    /* V5-26-FOLLOWUP · FLEET-CONTRACT-ELIGIBILITY */
    it('refuses an invoice against an expired fleet contract and accepts one against an active, in-term contract', async () => {
      const expired = await fleetCustomer(EXPIRED)
      const refused = await transactions.invoice(expired)
      expect(refused.status, refused.text).toBe(422)
      expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'customerName' })
      expect(refused.body.error.message).toMatch(/expired/)

      const active = await fleetCustomer(ACTIVE_IN_TERM)
      const accepted = await transactions.invoice(active)
      expect(expectStatus(accepted, 201)).toMatchObject({ status: 'draft' })
    })

    it('refuses a suspended fleet contract at transaction time', async () => {
      const suspended = await fleetCustomer(SUSPENDED)
      const refused = await transactions.invoice(suspended)
      expect(refused.status, refused.text).toBe(422)
      expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'customerName' })
      expect(refused.body.error.message).toMatch(/suspended/)
    })

    it('refuses an active contract whose term has already lapsed (the date half of the rule)', async () => {
      const lapsed = await fleetCustomer(ACTIVE_BUT_LAPSED)
      const refused = await transactions.invoice(lapsed)
      expect(refused.status, refused.text).toBe(422)
      expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'customerName' })
      expect(refused.body.error.message).toMatch(/not in its term/)
    })

    it.each<TxKind>(['invoice', 'estimate', 'jobCard'])(
      'gates %s creation the same way — expired refused, active accepted',
      async (kind) => {
        const expired = await fleetCustomer(EXPIRED)
        const refused = await transactions[kind](expired)
        expect(refused.status, refused.text).toBe(422)
        expect(refused.body.error).toMatchObject({ code: 'rule_violated', field: 'customerName' })

        const active = await fleetCustomer(ACTIVE_IN_TERM)
        const accepted = await transactions[kind](active)
        expect(accepted.status, accepted.text).toBe(201)
      },
    )

    it('holds a fleet billed only through its vehicle to the same rule (job card and invoice)', async () => {
      /* The card and the invoice name only the vehicle; the payer is the
       * vehicle's owner of record, found by the server. It is checked like a
       * named customer, so an expired fleet cannot be billed around the gate. */
      const expired = await fleetCustomer(EXPIRED)
      const vehicle = expectStatus(
        await api('manager').post('/api/v1/vehicles', undefined, {
          plate: `KLT ${String(1000 + seq).slice(-4)}`,
          makeModel: 'Toyota Hiace 2023',
          customerId: expired.id,
        }),
        201,
      ) as { _id: string }

      const job = await api('advisor').post('/api/v1/jobs', undefined, {
        customerName: 'Walk-in',
        vehicleId: vehicle._id,
        vehicleLabel: 'Toyota Hiace 2023',
        service: 'maintenance',
      })
      expect(job.status, job.text).toBe(422)
      expect(job.body.error).toMatchObject({ code: 'rule_violated' })

      const invoice = await api('accountant').post(
        '/api/v1/invoices',
        undefined,
        { customerName: 'Walk-in', vehicleId: vehicle._id, dueDate: isoDay(30), lines: INVOICE_LINES },
        { headers: { 'idempotency-key': idemKey('inv') } },
      )
      expect(invoice.status, invoice.text).toBe(422)
      expect(invoice.body.error).toMatchObject({ code: 'rule_violated' })
    })

    it('leaves a walk-in (no fleet) and an active fleet untouched', async () => {
      /* The gate governs fleet contracts only: an individual customer with no
       * fleet is never consulted, so the rule can never refuse an ordinary
       * sale. */
      const walkIn = expectStatus(
        await api('frontdesk').post('/api/v1/customers', undefined, {
          name: 'Walk-in Wael',
          phone: '+966 55 909 0909',
        }),
        201,
      ) as { _id: string }
      const invoice = await transactions.invoice({ id: walkIn._id, name: 'Walk-in Wael' })
      expect(invoice.status, invoice.text).toBe(201)
    })
  })
})
