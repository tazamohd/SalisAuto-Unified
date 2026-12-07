import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — `vi.mock` is hoisted above imports, so the repository seam below is
 * installed before the screen module is evaluated. */
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'

/** B3 remainder (live-platform audit): the booking form stops re-capturing a
 *  registered car by hand.
 *
 *  Before the fix the appointment form looked the customer up but still asked
 *  for the plate, brand and year as free text, and the saved booking carried
 *  no `vehicleId`. Now it has the job-card form's registered-vehicle picker
 *  (the shared `useRegisteredVehiclePicker`): a picked customer narrows the
 *  picker to their vehicles (`filter[customerId]`, the server's own
 *  predicate); picking a vehicle fills the plate, the VIN on record and the
 *  brand / series / model / year; and the saved booking carries `customerId`
 *  and `vehicleId` — the `appointments` columns — not just two strings. A
 *  walk-in with an unregistered car is still typed free, exactly as before.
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
      return { ...input, id: 'APT-1001', _id: 'NEWAPT', _version: 1 }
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
    /* The repeat section and the job-card hand-off ask whether the build is
     * live; this suite is about what a save sends, so it presents as live. */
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
  /* A VIN whose check digit is right, so the autofilled value passes the
   * form's own refinement. */
  vin: '1HGCM82633A004352',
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
  vin: null,
  mileageKm: 60100,
  status: 'active',
}

beforeEach(() => {
  h.listCalls = []
  h.created = []
  h.rows = {
    customers: [AHMED, FATIMA],
    vehicles: [CAMRY, ACCORD],
    services: [],
    technicians: [],
    serviceBays: [],
    appointments: [],
  }
})

async function openForm() {
  const user = userEvent.setup()
  renderWithProviders(<AppointmentForm open onClose={() => {}} defaultDate="2032-03-02" />, { role: 'owner' })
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

/** Sets a form control by its field name — the booking details this suite is
 *  not about (the garage has no service or bay lists here, so both are typed). */
function setField(name: string, value: string) {
  const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
  if (!control) throw new Error(`no control named ${name}`)
  fireEvent.change(control, { target: { value } })
}

/** Clicks the modal's own submit button — the footer's, not the form's
 *  screen-reader-only twin, which carries the same name. */
async function submit(user: ReturnType<typeof userEvent.setup>) {
  const buttons = await screen.findAllByRole('button', { name: /Book Appointment/ })
  await user.click(buttons[buttons.length - 1]!)
}

describe('AppointmentForm — customer lookup, filtered vehicles, autofill (audit B3)', () => {
  it('narrows the vehicle picker to the picked customer and fills the booking from the chosen vehicle', async () => {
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

    /* The plate, the VIN on record and the vehicle fields fill from the
     * record (they used to be retyped by hand). */
    await waitFor(() => expect(within(dialog).getByLabelText(/^Plate/)).toHaveValue('RUH 4821'))
    expect(within(dialog).getByLabelText(/VIN/)).toHaveValue(CAMRY.vin)
    expect(within(dialog).getByLabelText(/^Brand/)).toHaveValue('toyota')
    expect(within(dialog).getByLabelText(/^Series/)).toHaveValue('Camry')
    expect(within(dialog).getByLabelText('Model')).toHaveValue('2.5 GLE')
    expect(within(dialog).getByLabelText(/^Model Year/)).toHaveValue('2022')

    setField('serviceLabel', 'Oil Change')
    setField('timeLabel', '9:00 AM')
    setField('bay', 'Bay 1')
    await submit(user)

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].key).toBe('appointments')
    expect(h.created[0].input).toEqual(
      expect.objectContaining({
        customerId: AHMED._id,
        customerName: AHMED.name,
        vehicleId: CAMRY._id,
        plate: 'RUH 4821',
        vin: CAMRY.vin,
        vehicleBrand: 'Toyota',
        vehicleSeries: 'Camry',
        vehicleModel: '2.5 GLE',
        vehicleYear: 2022,
        vehicleLabel: 'Toyota Camry 2.5 GLE 2022',
        scheduledDate: '2032-03-02',
        bay: 'Bay 1',
      }),
    )
  })

  it('drops a chosen vehicle when the customer changes to somebody it does not belong to', async () => {
    const { user, dialog } = await openForm()
    await pickCustomer(user, dialog, AHMED.name)
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    expect(within(dialog).getByRole('button', { name: /RUH 4821/ })).toBeInTheDocument()

    await pickCustomer(user, dialog, FATIMA.name)

    /* Ahmed's Camry is no longer the booking's vehicle, and the picker now
     * offers Fatima's vehicles. */
    const reopened = await openVehicleList(user, dialog, /Not in the vehicle register/)
    expect(await within(reopened).findByRole('option', { name: /JED 1234/ })).toBeInTheDocument()
    expect(within(reopened).queryByRole('option', { name: /RUH 4821/ })).toBeNull()
  })

  it('a second pick with no VIN on record clears the VIN the first pick filled (Vercel review, PR 316)', async () => {
    const { user, dialog } = await openForm()
    await pickCustomer(user, dialog, AHMED.name)
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /RUH 4821/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/VIN/)).toHaveValue(CAMRY.vin))

    /* Fatima's Accord has no VIN on record: the Camry's must not ride along
     * onto her booking. */
    await pickCustomer(user, dialog, FATIMA.name)
    const reopened = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(reopened).findByRole('option', { name: /JED 1234/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/^Plate/)).toHaveValue('JED 1234'))
    expect(within(dialog).getByLabelText(/VIN/)).toHaveValue('')
  })

  it('a VIN the advisor typed stays when the picked vehicle has none on record', async () => {
    const { user, dialog } = await openForm()
    await pickCustomer(user, dialog, FATIMA.name)
    await user.type(within(dialog).getByLabelText(/VIN/), CAMRY.vin)
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    await user.click(await within(list).findByRole('option', { name: /JED 1234/ }))
    await waitFor(() => expect(within(dialog).getByLabelText(/^Plate/)).toHaveValue('JED 1234'))
    expect(within(dialog).getByLabelText(/VIN/)).toHaveValue(CAMRY.vin)
  })

  it('still books a walk-in typed free, with no ids and the car entered by hand', async () => {
    const { user, dialog } = await openForm()
    await user.type(within(dialog).getByRole('combobox', { name: /Customer/ }), 'Nobody On Record')

    /* No pick, so the vehicle picker searches every vehicle — and is simply
     * left alone for a car that is not in the register. */
    const list = await openVehicleList(user, dialog, /Not in the vehicle register/)
    expect(await within(list).findByRole('option', { name: /RUH 4821/ })).toBeInTheDocument()
    expect(within(list).getByRole('option', { name: /JED 1234/ })).toBeInTheDocument()
    await user.click(within(list).getByRole('option', { name: /Not in the vehicle register/ }))

    setField('plate', 'XYZ 999')
    setField('vehicleBrand', 'nissan')
    setField('vehicleYear', '2024')
    setField('serviceLabel', 'Diagnostics')
    setField('timeLabel', '9:00 AM')
    setField('bay', 'Bay 2')
    await submit(user)

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].input).toEqual(
      expect.objectContaining({
        customerId: null,
        customerName: 'Nobody On Record',
        plate: 'XYZ 999',
        vehicleBrand: 'Nissan',
        vehicleYear: 2024,
      }),
    )
    expect(h.created[0].input, 'a walk-in booking links no register row').not.toHaveProperty('vehicleId')
  })

  it('books with the vehicle FK when opened from a vehicle profile (prefill.vehicleId)', async () => {
    /* VehicleDetail's "Book Appointment" hands over the row it is already
     * showing: the booking must carry the register's `vehicleId`, not just the
     * plate string it used to pass. */
    const user = userEvent.setup()
    renderWithProviders(
      <AppointmentForm
        open
        onClose={() => {}}
        defaultDate="2032-03-02"
        prefill={{
          customerName: CAMRY.owner,
          customerId: CAMRY.customerId,
          plate: CAMRY.plate,
          vehicleId: CAMRY._id,
        }}
      />,
      { role: 'owner' },
    )
    const dialog = await screen.findByRole('dialog')

    /* The picker names the prefilled vehicle (fetched by id, not searched). */
    expect(await within(dialog).findByRole('button', { name: /RUH 4821/ })).toBeInTheDocument()
    await waitFor(() => expect(within(dialog).getByLabelText(/^Plate/)).toHaveValue('RUH 4821'))

    setField('serviceLabel', 'Oil Change')
    setField('timeLabel', '9:00 AM')
    setField('bay', 'Bay 1')
    await submit(user)

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0].input).toEqual(
      expect.objectContaining({
        customerId: AHMED._id,
        vehicleId: CAMRY._id,
        plate: 'RUH 4821',
      }),
    )
  })
})
