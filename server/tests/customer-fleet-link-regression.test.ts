/** Regression: any edit to a fleet customer detached it from its fleet.
 *
 *  The customers writer normalised `fleetId` with `fleetId ?? null` on every
 *  write. On create that is the intended default; on an update it meant a
 *  patch that did not mention `fleetId` — a rename, a new phone number, a
 *  bulk update of notes — wrote `null` over the customer's fleet link. The
 *  customer vanished from its fleet's roster and fleet-contract billing
 *  without anyone asking for that.
 *
 *  An update now writes `fleetId` only when the patch names it (naming another
 *  fleet still moves the customer).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startHarness, type Harness } from './harness'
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

let phoneSeq = 0
async function fleetCustomer() {
  const fleet = expectStatus(
    await api('manager').post('/api/v1/fleets', undefined, { name: `Regression Fleet ${(phoneSeq += 1)}` }),
    201,
  ) as { _id: string }
  const customer = expectStatus(
    await api('frontdesk').post('/api/v1/customers', undefined, {
      name: 'Fleet Driver',
      phone: `+966 55 700 ${String(1000 + phoneSeq).slice(-4)}`,
      type: 'fleet',
      fleetId: fleet._id,
    }),
    201,
  ) as { _id: string; fleetId: string | null; type: string }
  expect(customer).toMatchObject({ fleetId: fleet._id, type: 'fleet' })
  return { fleet, customer }
}

describe('editing a fleet customer', () => {
  it('keeps the fleet link through a PATCH that does not name it', async () => {
    const { fleet, customer } = await fleetCustomer()
    const patched = await api('frontdesk').patch('/api/v1/customers/:id', { id: customer._id }, { name: 'Fleet Driver Renamed' })
    expect(expectStatus(patched, 200)).toMatchObject({ name: 'Fleet Driver Renamed', fleetId: fleet._id, type: 'fleet' })
  })

  it('keeps the fleet link through a bulk update', async () => {
    const { fleet, customer } = await fleetCustomer()
    const bulk = await api('frontdesk').post('/api/v1/customers/bulk-update', undefined, {
      ids: [customer._id],
      patch: { notes: 'Invoices to fleet manager' },
    })
    expect(expectStatus(bulk, 200).rows[0]).toMatchObject({ fleetId: fleet._id })
    const read = await api('frontdesk').get('/api/v1/customers/:id', { id: customer._id })
    expect(expectStatus(read, 200).fleetId).toBe(fleet._id)
  })

  it('still moves the customer when the patch names another fleet', async () => {
    const { customer } = await fleetCustomer()
    const { fleet: other } = await fleetCustomer()
    const moved = await api('frontdesk').patch('/api/v1/customers/:id', { id: customer._id }, { fleetId: other._id })
    expect(expectStatus(moved, 200).fleetId).toBe(other._id)
  })

  it('still creates an individual customer with no fleet', async () => {
    const created = await api('frontdesk').post('/api/v1/customers', undefined, {
      name: 'Walk-in',
      phone: '+966 55 799 9999',
    })
    expect(expectStatus(created, 201)).toMatchObject({ fleetId: null, type: 'individual' })
  })
})
