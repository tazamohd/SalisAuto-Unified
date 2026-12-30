import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The Saudi plate format on the four forms that ask for a plate (audit C6):
 *  the vehicle form, the new job card, the booking form and the customer's own
 *  "add my car". The rule itself is pinned in `packages/contract/test/plates`;
 *  here, that each form shows the format, says why a plate is refused, offers
 *  "Other plate" and sends that choice, in both languages and on a phone. */

const h = vi.hoisted(() => ({
  created: [] as { key: string; input: Record<string, unknown> }[],
  updated: [] as Record<string, unknown>[],
  owner: { _id: '01HQ8ZK3M4N5P6R7S8T9V0WXYZ', _version: 1, name: 'Ahmed Al-Rashid', phone: '+966 55 210 4471' },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = key === 'customers' ? [h.owner] : []
      return { rows, page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 } }
    },
    async create(input: Record<string, unknown>) {
      h.created.push({ key, input })
      return { ...input, _id: '01NEW', id: 'NEW-1', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      h.updated.push(patch)
      return patch
    },
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { VehicleFormModal } = await import('@/screens/registry/VehicleForm')
const { JobCardForm } = await import('@/screens/workshop/JobCardForm')
const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
const { CustomerPortalVehicles } = await import('@/screens/portals/CustomerPortalVehicles')

const nothing = () => undefined
const inTwoDays = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)

function setField(name: string, value: string) {
  const control = document.querySelector<HTMLInputElement>(`[name="${name}"]`)
  if (!control) throw new Error(`no control named ${name}`)
  fireEvent.change(control, { target: { value } })
}

const submit = () => fireEvent.submit(document.querySelector('form')!)
const vehicle = () => {
  setField('vehicleBrand', 'toyota')
  setField('vehicleYear', '2024')
}

const FORMS = [
  {
    name: 'the vehicle form',
    box: 'plate',
    key: 'vehicles',
    role: 'owner',
    node: <VehicleFormModal open onClose={nothing} />,
    open: () => undefined,
    fill: async () => {
      setField('makeModel', 'Toyota Camry')
      await waitFor(() => expect(document.querySelector(`[name="ownerRef"] option[value="${h.owner._id}"]`)).not.toBeNull())
      setField('ownerRef', h.owner._id)
    },
  },
  {
    name: 'the new job card',
    box: 'vehiclePlate',
    key: 'jobs',
    role: 'owner',
    node: <JobCardForm open onClose={nothing} />,
    open: () => undefined,
    fill: () => {
      setField('customerName', 'Walk In')
      vehicle()
      setField('odometerKm', '1000')
    },
  },
  {
    name: 'the booking form',
    box: 'plate',
    key: 'appointments',
    role: 'owner',
    node: <AppointmentForm open onClose={nothing} defaultDate={inTwoDays} />,
    open: () => undefined,
    fill: async () => {
      await waitFor(() => expect(document.querySelector('[name="serviceLabel"]')).not.toBeNull())
      setField('customerName', 'Walk In')
      vehicle()
      setField('serviceLabel', 'Oil Change')
      setField('timeLabel', '9:00 AM')
      setField('bay', 'Bay 1')
    },
  },
  {
    name: 'the customer’s own car',
    box: 'plate',
    key: 'vehicles',
    role: 'customer',
    node: <CustomerPortalVehicles />,
    open: async (language: 'en' | 'ar') => {
      const add = await screen.findAllByRole('button', {
        name: new RegExp(language === 'ar' ? arabic('Add Vehicle') : 'Add Vehicle'),
      })
      fireEvent.click(add[0]!)
      await screen.findByRole('dialog')
    },
    fill: vehicle,
  },
] as const

const REFUSAL =
  'This is not a Saudi plate. It needs 3 of the letters A B D E G H J K L N R S T U V X Z, or their Arabic forms, and 1 to 4 digits, like ABJ 1234. If the car has another kind of plate, choose Other plate.'
const HINT = 'Saudi plate: 3 letters and 1 to 4 digits, for example ABJ 1234.'

beforeEach(() => {
  h.created = []
  h.updated = []
  setViewportWidth(1280)
})

describe.each(FORMS)('$name', (form) => {
  const other = () => screen.getByRole('checkbox', { name: /Other plate|لوحة أخرى/ })
  const box = () => document.querySelector<HTMLInputElement>(`[name="${form.box}"]`)!

  it.each([
    ['en', 1280],
    ['ar', 390],
  ] as const)('shows the format and says why a plate is refused (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    const say = (source: string) => (language === 'ar' ? arabic(source) : source)
    renderWithProviders(form.node, { role: form.role, language })
    await form.open(language)
    expect(screen.getByText(new RegExp(say(HINT)))).toBeInTheDocument()

    setField(form.box, 'AUDITTEST 99999')
    submit()
    /* The plate is judged even while the rest of the form is empty. */
    await waitFor(() => expect(box()).toHaveAttribute('aria-invalid', 'true'))
    const message = document.getElementById(box().getAttribute('aria-describedby')!)!
    expect(within(message).getByText(say(REFUSAL))).toBeInTheDocument()
    expect(h.created).toEqual([])

    fireEvent.click(other())
    expect(box()).not.toHaveAttribute('aria-invalid')
    submit()
    await waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull())
    expect(box()).not.toHaveAttribute('aria-invalid')
  })

  it('sends an ordinary plate alone, in Latin or Arabic letters', async () => {
    renderWithProviders(form.node, { role: form.role })
    await form.open('en')
    await form.fill()
    setField(form.box, 'ابح ١٢٣٤')
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]!.key).toBe(form.key)
    expect(h.created[0]!.input[form.box]).toBe('ابح ١٢٣٤')
    expect(h.created[0]!.input).not.toHaveProperty('plateOther')
  })

  it('sends "Other plate" with a plate that is not a Saudi one', async () => {
    renderWithProviders(form.node, { role: form.role })
    await form.open('en')
    await form.fill()
    setField(form.box, 'DXB A 54321')
    fireEvent.click(other())
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]!.input).toMatchObject({ [form.box]: 'DXB A 54321', plateOther: true })
  })
})

describe('a plate that is already saved', () => {
  const saved = {
    _id: '01HQ8ZK3M4N5P6R7S8T9V0WXY1', _version: 1, plate: 'AUDIT 0001', make: 'Toyota Camry', owner: h.owner.name,
    mileage: '0 km', mileageKm: 0, last: null, status: 'active', customerId: h.owner._id, vin: null,
  } as never

  it('does not stop another field of the car being changed', async () => {
    renderWithProviders(<VehicleFormModal open onClose={nothing} vehicle={saved} />, { role: 'owner' })
    setField('mileage', '1200')
    submit()
    await waitFor(() => expect(h.updated).toHaveLength(1))
    expect(h.updated[0]).toMatchObject({ plate: 'AUDIT 0001', mileageKm: 1200 })
  })

  it('is judged once it is changed', async () => {
    renderWithProviders(<VehicleFormModal open onClose={nothing} vehicle={saved} />, { role: 'owner' })
    setField('plate', 'AUDIT 0002')
    submit()
    expect(await screen.findAllByText(REFUSAL)).not.toHaveLength(0)
    expect(h.updated).toEqual([])
  })

  it('books in as it is when the booking was opened from that car', async () => {
    renderWithProviders(
      <AppointmentForm open onClose={nothing} defaultDate={inTwoDays} prefill={{ plate: 'AUDIT 0001' }} />,
      { role: 'owner' },
    )
    await FORMS[2].fill()
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]!.input).toMatchObject({ plate: 'AUDIT 0001' })
  })
})
