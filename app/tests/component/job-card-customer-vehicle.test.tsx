import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen module is evaluated. */
import { JobCardForm } from '@/screens/workshop/JobCardForm'

/** Audit H5: the New Job Card form's customer is a lookup and the vehicle
 *  picker follows it.
 *
 *  Before the fix the customer was free text, the registered-vehicle dropdown
 *  listed every vehicle in the register, and choosing one filled nothing. Now
 *  the customer combobox searches the customer register server-side; a picked
 *  customer narrows the vehicle picker to their vehicles (`filter[customerId]`,
 *  the server's own predicate); and picking a vehicle fills brand, series,
 *  model, year and the odometer from its record. The saved card carries
 *  `customerId` and `vehicleId` — the `job_cards` FKs — not just two strings.
 *
 *  The repository is mocked as the server behaves (the fixture collections
 *  neither filter identically nor accept writes): `list` honours `q` and
 *  `filter`, and `create` records what the form sent. */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  listCalls: [] as { key: string; query: Record<string, unknown> }[],
  created: [] as { key: string; input: Record<string, unknown> }[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.listCalls.push({ key, query })
      let rows = (h.rows[key] ?? []).slice()
      if (typeof query.q === 'string' && query.q) {
        const needle = (query.q as string).toLowerCase()
        rows = rows.filter((row) =>
          Object.entries(row).some(
            ([k, v]) =>
              !k.startsWith('_') &&
              (typeof v === 'string' || typeof v === 'number') &&
              String(v).toLowerCase().includes(needle),
          ),
        )
      }
      for (const [field, value] of Object.entries((query.filter ?? {}) as Record<string, unknown>)) {
        rows = rows.filter((row) => row[field] === value)
      }
      const total = rows.length
      return { rows, page: { page: 1, pageSize: rows.length || 1, total, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', `No ${key} "${id}".`)
      return row
    },
    async create(input: Record<string, unknown>) {
      h.created.push({ key, input })
      return { ...input, id: 'JC-1001', _id: 'NEWJOB', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      return patch
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    /* The form disables saving on a fixture build; this suite is about what a
     * save sends, so the mocked repository presents itself as live. */
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const AHMED = { _id: '01JCUST0000000000000000001', _version: 1, name: 'Ahmed Al-Rashid', phone: '+966 50 123 4567' }
const FATIMA = { _id: '01JCUST0000000000000000002', _version: 1, name: 'Fatima Al-Zahra', phone: '+966 55 987 6543' }

const CAMRY = {
  _id: '01JVEH00000000000000000001',
  _version: 1,
  plate: 'RUH 4821',
  make: 'Toyota Camry 2.5 GLE 2022',
  owner: AHMED.name,
  customerId: AHMED._id,
  vehicleBrand: 'Toyota',
  vehicleSeries: 'Camry',
  vehicleModel: '2.5 GLE',
  vehicleYear: 2022,
  mileageKm: 45200,
  status: 'active',
}
const ACCORD = {
  _id: '01JVEH00000000000000000002',
  _version: 1,
  plate: 'JED 1234',
  make: 'Honda Accord 2021',
  owner: FATIMA.name,
  customerId: FATIMA._id,
  vehicleBrand: 'Honda',
  vehicleSeries: 'Accord',
  vehicleModel: null,
  vehicleYear: 2021,
  mileageKm: 60100,
  status: 'active',
}

beforeEach(() => {
  h.listCalls = []
  h.created = []
  h.rows = { customers: [AHMED, FATIMA], vehicles: [CAMRY, ACCORD], services: [], jobs: [] }
})

async function openForm() {
  const user = userEvent.setup()
  renderWithProviders(<JobCardForm open onClose={() => {}} />, { role: 'owner' })
  const dialog = await screen.findByRole('dialog')
  return { user, dialog }
}

/** Type into the customer combobox and pick the suggested record. */
async function pickCustomer(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, name: string) {
  const box = within(dialog).getByRole('combobox', { name: /Customer/ })
  await user.clear(box)
  await user.type(box, name.split(' ')[0])
  await user.click(await screen.findByRole('option', { name: new RegExp(name) }))
  expect(box).toHaveValue(name)
}

/** Open the registered-vehicle picker and return its visual listbox. */
async function openVehicleList(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, closedLabel: RegExp) {
  await user.click(within(dialog).getByRole('button', { name: closedLabel }))
  return within(dialog).getByRole('listbox')
}

describe('JobCardForm — customer lookup, filtered vehicles, autofill (audit H5)', () => {
  it('narrows the vehicle picker to the picked customer and fills the card from the chosen vehicle', async () => {
    const { user, dialog } = await openForm()
    await pickCustomer(user, dialog, AHMED.name)

    /* The vehicle list is the server's answer for this customer, not the
     * whole register. */
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    expect(await within(list).findByRole('option', { name: /RUH 4821/ })).toBeInTheDocument()
    expect(within(list).queryByRole('option', { name: /JED 1234/ })).toBeNull()
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'vehicles',
        query: expect.objectContaining({ filter: { customerId: AHMED._id } }),
      }),
    )

    await user.click(within(list).getByRole('option', { name: /RUH 4821/ }))

    /* The vehicle fields and the odometer fill from the record (they used to
     * stay blank). The odometer starts from the latest known reading. */
    await waitFor(() => expect(within(dialog).getByLabelText(/^Brand/)).toHaveValue('toyota'))
    expect(within(dialog).getByLabelText(/^Series/)).toHaveValue('Camry')
    expect(within(dialog).getByLabelText('Model')).toHaveValue('2.5 GLE')
    expect(within(dialog).getByLabelText(/^Model Year/)).toHaveValue('2022')
    expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(45200)

    await user.click(within(dialog).getAllByRole('button', { name: 'New Job Card' })[0])
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].key).toBe('jobs')
    expect(h.created[0].input).toEqual(
      expect.objectContaining({
        customerId: AHMED._id,
        customerName: AHMED.name,
        vehicleId: CAMRY._id,
        vehicleBrand: 'Toyota',
        vehicleSeries: 'Camry',
        vehicleModel: '2.5 GLE',
        vehicleYear: 2022,
        vehicleLabel: 'Toyota Camry 2.5 GLE 2022',
        odometerKm: 45200,
      }),
    )
  })

  it('vehicle-first: shows the owner as a hint but sends NO customerId, leaving payer resolution to the server', async () => {
    /* Why no customerId: `server/src/writers.ts` calls `resolvePayerForBilling`
     * only when the create carries no customerId, and the responsible payer of
     * a vehicle (fleet, insurance) can differ from its owner. Sending the
     * owner's id as if the advisor had explicitly chosen them would open the
     * card against the wrong account — so the owner's name fills the box as a
     * hint, and the id is only ever sent on an explicit combobox pick. */
    const { user, dialog } = await openForm()
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))

    /* The owner's name is shown, and the hint says who is actually billed. */
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: /Customer/ })).toHaveValue(AHMED.name),
    )
    expect(within(dialog).getByText(/responsible payer/)).toBeInTheDocument()

    await user.click(within(dialog).getAllByRole('button', { name: 'New Job Card' })[0])
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].input).toEqual(
      expect.objectContaining({ customerName: AHMED.name, vehicleId: CAMRY._id }),
    )
    expect(h.created[0].input, 'an auto-derived owner must not ride as an explicit pick').not.toHaveProperty(
      'customerId',
    )
  })

  it('vehicle-first then an explicit confirm of the customer sends the customerId again', async () => {
    const { user, dialog } = await openForm()
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: /Customer/ })).toHaveValue(AHMED.name),
    )

    /* The advisor confirms the customer in the combobox — now it IS an
     * explicit choice, and the id goes with the card as before. */
    await pickCustomer(user, dialog, AHMED.name)

    await user.click(within(dialog).getAllByRole('button', { name: 'New Job Card' })[0])
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].input).toEqual(
      expect.objectContaining({ customerId: AHMED._id, customerName: AHMED.name, vehicleId: CAMRY._id }),
    )
  })

  it('drops a chosen vehicle when the customer changes to somebody it does not belong to', async () => {
    const { user, dialog } = await openForm()
    await pickCustomer(user, dialog, AHMED.name)
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    expect(within(dialog).getByRole('button', { name: /RUH 4821/ })).toBeInTheDocument()

    await pickCustomer(user, dialog, FATIMA.name)

    /* Ahmed's Camry is no longer the card's vehicle, and the picker now
     * offers Fatima's vehicles. */
    const reopened = await openVehicleList(user, dialog, /Not in the vehicle register/)
    expect(await within(reopened).findByRole('option', { name: /JED 1234/ })).toBeInTheDocument()
    expect(within(reopened).queryByRole('option', { name: /RUH 4821/ })).toBeNull()
  })

  it('still opens a card for a walk-in typed free, with no customerId and the whole register searchable', async () => {
    const { user, dialog } = await openForm()
    await user.type(within(dialog).getByRole('combobox', { name: /Customer/ }), 'Nobody On Record')

    /* No pick, so the vehicle picker searches every vehicle. */
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    expect(await within(list).findByRole('option', { name: /RUH 4821/ })).toBeInTheDocument()
    expect(within(list).getByRole('option', { name: /JED 1234/ })).toBeInTheDocument()
    await user.click(within(list).getByRole('option', { name: /JED 1234/ }))

    /* The walk-in's typed name is never overwritten by the vehicle's owner. */
    expect(within(dialog).getByRole('combobox', { name: /Customer/ })).toHaveValue('Nobody On Record')

    await user.click(within(dialog).getAllByRole('button', { name: 'New Job Card' })[0])
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].input).toEqual(
      expect.objectContaining({ customerName: 'Nobody On Record', vehicleId: ACCORD._id }),
    )
    expect(h.created[0].input).not.toHaveProperty('customerId')
  })
})

describe('JobCardForm — switching vehicles and the autofilled odometer (Vercel review, PR 316)', () => {
  /* The guard used to be "fill only an empty field", which is wrong across a
   * switch: vehicle A's autofilled reading is not empty, so vehicle B kept A's
   * mileage and the save recorded it against B — permanently, via the CC-04
   * odometer history. A value still equal to what the previous pick wrote is
   * replaced; a hand-edited one is kept. */
  it('replaces an untouched autofilled odometer with the newly picked vehicle’s reading', async () => {
    const { user, dialog } = await openForm()
    let list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(45200))

    list = await openVehicleList(user, dialog, /RUH 4821/)
    await user.click(within(list).getByRole('option', { name: /JED 1234/ }))
    // The Accord's own reading — never the Camry's 45,200 carried over.
    await waitFor(() => expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(60100))
  })

  it('keeps a hand-typed odometer across a switch, and clears a stale autofill when the new vehicle has no reading', async () => {
    h.rows.vehicles = [...h.rows.vehicles, {
      _id: '01JVEH00000000000000000003',
      _version: 1,
      plate: 'DMM 7777',
      make: 'GMC Sierra 2020',
      owner: null,
      customerId: null,
      vehicleBrand: 'GMC',
      vehicleSeries: 'Sierra',
      vehicleModel: null,
      vehicleYear: 2020,
      mileageKm: null,
      status: 'active',
    }]
    const { user, dialog } = await openForm()
    let list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    const odometer = within(dialog).getByLabelText(/Odometer/)
    await waitFor(() => expect(odometer).toHaveValue(45200))

    /* The advisor reads the dash and corrects the figure by hand. */
    await user.clear(odometer)
    await user.type(odometer, '99999')
    list = await openVehicleList(user, dialog, /RUH 4821/)
    await user.click(within(list).getByRole('option', { name: /JED 1234/ }))
    // Their figure is theirs — the switch never overwrites a hand edit.
    await waitFor(() => expect(within(dialog).getByLabelText(/^Brand/)).toHaveValue('honda'))
    expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(99999)

    /* A fresh form: autofill from the Camry, then switch to the Sierra, which
     * has no reading on record — the Camry's figure must not ride along. */
    await user.clear(odometer)
    list = await openVehicleList(user, dialog, /JED 1234/)
    await user.click(within(list).getByRole('option', { name: /RUH 4821/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(45200))
    list = await openVehicleList(user, dialog, /RUH 4821/)
    await user.click(within(list).getByRole('option', { name: /DMM 7777/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/Odometer/)).toHaveValue(null))
  })
})
