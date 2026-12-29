import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { rules } from '@contract'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** Every vehicle has an owner (audit C7), on the two forms that put a car in
 *  the register: the vehicle form asks for one, and the job card says whose the
 *  car is, or becomes. The server's half is `server/tests/vehicle-owners`. */

const AHMED = { _id: '01HQ8ZK3M4N5P6R7S8T9V0WXYA', _version: 1, name: 'Ahmed Al-Rashid', phone: '+966 55 210 4471' }
const HUDA = { _id: '01HQ8ZK3M4N5P6R7S8T9V0WXYB', _version: 1, name: 'Huda Salem', phone: '+966 50 111 2222' }

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  created: [] as { key: string; input: Record<string, unknown> }[],
  updated: [] as Record<string, unknown>[],
  searches: [] as { key: string; q: unknown }[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: { q?: string } = {}) {
      h.searches.push({ key, q: query.q })
      const rows = (h.rows[key] ?? []).filter((row) => !query.q || JSON.stringify(row).includes(query.q))
      return { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } }
    },
    async create(input: Record<string, unknown>) {
      h.created.push({ key, input })
      return { ...input, _id: '01HQ8ZK3M4N5P6R7S8T9V0WXYN', id: 'NEW-1', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      h.updated.push(patch)
      return patch
    },
  })
  return { ...actual, isLive: true, repository: new Proxy({}, { get: (_target, key: string) => collection(key) }) }
})

const { VehicleFormModal } = await import('@/screens/registry/VehicleForm')
const { JobCardForm } = await import('@/screens/workshop/JobCardForm')

const nothing = () => undefined
const REFUSAL = 'Choose who owns this vehicle. If they are new, add them as a customer first.'
const car = (id: string, plate: string, customerId: string | null, owner = '') => ({
  _id: id, _version: 1, plate, make: 'Toyota Camry', owner, mileage: '0 km', mileageKm: 0, last: null, status: 'active', customerId, vin: null,
})
const OWNED = car('01HQ8ZK3M4N5P6R7S8T9V0WXC1', 'RUH 1001', HUDA._id, HUDA.name)
const OWNERLESS = car('01HQ8ZK3M4N5P6R7S8T9V0WXC2', 'RUH 1002', null, 'Typed Name')

function control(name: string, root: ParentNode = document) {
  const found = root.querySelector<HTMLInputElement>(`[name="${name}"]`)
  if (!found) throw new Error(`no control named ${name}`)
  return found
}
const setField = (name: string, value: string, root?: ParentNode) => fireEvent.change(control(name, root), { target: { value } })
async function choose(name: string, value: string) {
  await waitFor(() => expect(control(name).querySelector(`option[value="${value}"]`)).not.toBeNull())
  setField(name, value)
}
const submit = (root: ParentNode = document) => fireEvent.submit(root.querySelector('form')!)

beforeEach(() => {
  h.rows = { customers: [AHMED, HUDA], vehicles: [OWNED, OWNERLESS] }
  h.created = []
  h.updated = []
  h.searches = []
  setViewportWidth(1280)
})

describe('the vehicle form', () => {
  it('refuses in the words the server uses, in both languages', () => {
    expect(rules.VEHICLE_OWNER_REQUIRED).toBe(REFUSAL)
    expect(rules.VEHICLE_OWNER_REQUIRED_AR).toBe(arabic(REFUSAL))
  })

  it.each([
    ['en', 1280],
    ['ar', 390],
  ] as const)('refuses a new vehicle with no owner, and says why (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    renderWithProviders(<VehicleFormModal open onClose={nothing} />, { role: 'advisor', language })
    setField('plate', 'ABJ 1234')
    setField('makeModel', 'Toyota Camry')
    submit()
    expect(await screen.findAllByText(language === 'ar' ? arabic(REFUSAL) : REFUSAL)).not.toHaveLength(0)
    expect(h.created).toEqual([])
    await choose('ownerRef', AHMED._id)
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ key: 'vehicles', input: { customerId: AHMED._id, ownerName: AHMED.name } })
  })

  it('adds a customer who is not on file, and makes them the owner', async () => {
    const user = userEvent.setup()
    renderWithProviders(<VehicleFormModal open onClose={nothing} />, { role: 'advisor' })
    setField('plate', 'ABJ 1234')
    setField('makeModel', 'Toyota Camry')
    await user.click(screen.getByRole('button', { name: 'Add New Customer' }))
    const dialogs = await screen.findAllByRole('dialog')
    const second = dialogs.at(-1)!
    setField('name', 'Nora New', second)
    setField('phone', '0501234567', second)
    submit(second)
    await waitFor(() => expect(h.created.map((entry) => entry.key)).toEqual(['customers']))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1))
    expect(control('plate')).toHaveValue('ABJ 1234')
    submit()
    await waitFor(() => expect(h.created).toHaveLength(2))
    expect(h.created[1]).toMatchObject({ key: 'vehicles', input: { customerId: '01HQ8ZK3M4N5P6R7S8T9V0WXYN', ownerName: 'Nora New' } })
  })

  it('opens an old vehicle with no owner, asks for one, and never takes the typed name for it', async () => {
    renderWithProviders(<VehicleFormModal open onClose={nothing} vehicle={OWNERLESS as never} />, { role: 'advisor' })
    expect(control('ownerRef')).toHaveValue('')
    expect(screen.getByText(/Name typed on this vehicle: Typed Name/)).toBeInTheDocument()
    submit()
    expect(await screen.findAllByText(REFUSAL)).not.toHaveLength(0)
    expect(h.updated).toEqual([])
    await choose('ownerRef', AHMED._id)
    submit()
    await waitFor(() => expect(h.updated).toHaveLength(1))
    expect(h.updated[0]).toMatchObject({ customerId: AHMED._id, ownerName: AHMED.name })
  })

  it('does not let the owner be emptied', async () => {
    renderWithProviders(<VehicleFormModal open onClose={nothing} vehicle={OWNED as never} />, { role: 'advisor' })
    expect(control('ownerRef')).toHaveValue(HUDA._id)
    setField('ownerRef', '')
    submit()
    expect(await screen.findAllByText(REFUSAL)).not.toHaveLength(0)
    expect(h.updated).toEqual([])
  })
})

describe('the customer on a new job card', () => {
  const open = (language: 'en' | 'ar' = 'en') => renderWithProviders(<JobCardForm open onClose={nothing} />, { role: 'advisor', language })
  const describeCar = () => {
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2024')
    setField('odometerKm', '1000')
  }
  const note = () => screen.queryByRole('status', { name: '' })

  it('is searched for on the server, and sent by id with their name', async () => {
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: /Not on file: type the name/ }))
    await user.type(screen.getAllByRole('textbox', { name: 'Search...' })[0]!, 'Huda')
    await waitFor(() => expect(h.searches).toContainEqual({ key: 'customers', q: 'Huda' }))
    await user.click(await within(screen.getByRole('listbox')).findByRole('option', { name: /Huda Salem/ }))
    expect(control('customerName')).toHaveValue(HUDA.name)
    describeCar()
    setField('vehiclePlate', 'ABJ 1234')
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]!.input).toMatchObject({ customerId: HUDA._id, customerName: HUDA.name, vehiclePlate: 'ABJ 1234' })
  })

  it('is only a name once another name is typed over the pick', async () => {
    open()
    await choose('customerId', HUDA._id)
    await waitFor(() => expect(control('customerName')).toHaveValue(HUDA.name))
    setField('customerName', 'Somebody Else')
    await waitFor(() => expect(control('customerId')).toHaveValue(''))
    describeCar()
    setField('vehiclePlate', 'ABJ 1234')
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]!.input).toMatchObject({ customerName: 'Somebody Else' })
    expect(h.created[0]!.input).not.toHaveProperty('customerId')
  })

  it.each([
    ['en', 1280],
    ['ar', 390],
  ] as const)('says the car still needs an owner when only a name is typed (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    open(language)
    const say = (text: string) => (language === 'ar' ? arabic(text) : text)
    setField('customerName', AHMED.name)
    setField('vehiclePlate', 'ABJ 1234')
    expect(screen.getByText(say('If this plate is new, the vehicle will still need an owner. Pick the customer from the register to make them its owner.'))).toBeInTheDocument()
    await choose('vehicleId', OWNERLESS._id)
    expect(screen.getByText(say('This vehicle still needs an owner. Pick the customer from the register to make them its owner.'))).toBeInTheDocument()
    await choose('customerId', AHMED._id)
    await waitFor(() => expect(document.body).toHaveTextContent(say('This vehicle has no owner. It will be registered to {name}.').split('{name}')[0]!.trim()))
  })

  it('names the owner of a car that belongs to somebody else, and changes nothing', async () => {
    open()
    await choose('customerId', AHMED._id)
    await choose('vehicleId', OWNED._id)
    expect(document.body).toHaveTextContent(/This vehicle belongs to .Huda Salem.\. Its owner does not change\./)
    setField('customerId', HUDA._id)
    await waitFor(() => expect(document.body).not.toHaveTextContent('This vehicle belongs to'))
    expect(note()).toBeNull()
    expect(h.updated).toEqual([])
  })
})
