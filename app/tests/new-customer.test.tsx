import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { NewCustomer } from '@/screens/registry/NewCustomer'

/** `NewCustomer` (registry/NewCustomer.tsx), the new customer & vehicle page
 *  at `/customers/new`, carved out of the customer and vehicle modals.
 *
 *  The collection hooks are mocked so the two writes can be observed. What is
 *  proved: the duplicate check matches the stored number however it was
 *  typed, a duplicate blocks saving until the vehicle is added to that
 *  profile (no second customer is created), a vehicle refused after its
 *  customer was created is retried alone, and the VIN decode is the offline
 *  one — it reads the maker, fills an empty make, and never invents a model. */

const rows = vi.hoisted(() => ({ customers: [] as Record<string, unknown>[] }))
const create = vi.hoisted(() => ({ customers: vi.fn(), vehicles: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: 'customers', _query: unknown, opts?: { enabled?: boolean }) => ({
      data: opts?.enabled === false ? undefined : rows[key],
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    useCreate: (key: 'customers' | 'vehicles') => ({ mutateAsync: create[key], isPending: false }),
  }
})

const { NewCustomer } = await import('@/screens/registry/NewCustomer')
const { nationalMobile, storedMobile } = await import('@/screens/registry/new-customer-parts')

const EXISTING = {
  _id: '01J00000000000000000000XST',
  name: 'Ahmed Al-Rashid',
  phone: '+966 55 482 1190',
  vehicles: 2,
}

function fill(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function fillMobile(value: string) {
  // The mobile has a visible +966 prefix inside its label; it is the first
  // numeric field on the page.
  const field = document.querySelector<HTMLInputElement>('input[inputmode="numeric"]')
  if (!field) throw new Error('no mobile field')
  fireEvent.change(field, { target: { value } })
}

function fillVehicle() {
  fill('Plate letters', 'ABJ')
  fill('Plate digits', '5512')
  fill(/Make & Model/, 'Hyundai Tucson')
}

const save = () => screen.getByRole('button', { name: /Save customer and vehicle|Add to profile/ })

beforeEach(() => {
  rows.customers = [EXISTING]
  create.customers.mockReset()
  create.vehicles.mockReset()
})

describe('mobile numbers', () => {
  it('reads the national number however it was typed', () => {
    expect(nationalMobile('+966 55 482 1190')).toBe('554821190')
    expect(nationalMobile('0554821190')).toBe('554821190')
    expect(nationalMobile('55 482 1190')).toBe('554821190')
  })

  it('stores a number in the spacing the registry uses', () => {
    expect(storedMobile('554821190')).toBe('+966 55 482 1190')
  })
})

describe('NewCustomer', () => {
  it('flags a customer who already has the mobile and adds the vehicle to them', async () => {
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
    fillMobile('0554821190')
    fillVehicle()

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(within(alert).getByRole('link').getAttribute('href')).toBe(
      `/customer-detail?id=${EXISTING._id}`,
    )
    expect(save()).toBeDisabled()
    expect(screen.getByText('Resolve the duplicate')).toBeInTheDocument()

    fireEvent.click(within(alert).getByRole('button', { name: /Same person/ }))
    create.vehicles.mockResolvedValue({ _id: '01HVEH', plate: 'ABJ 5512' })
    fireEvent.click(save())

    await waitFor(() => expect(create.vehicles).toHaveBeenCalledTimes(1))
    expect(create.customers).not.toHaveBeenCalled()
    expect(create.vehicles.mock.calls[0][0].input).toMatchObject({
      plate: 'ABJ 5512',
      makeModel: 'Hyundai Tucson',
      customerId: EXISTING._id,
      ownerName: 'Ahmed Al-Rashid',
    })
    expect(await screen.findByText(/Vehicle added to the profile of/)).toBeInTheDocument()
  })

  it('creates the customer, then the vehicle owned by it', async () => {
    rows.customers = []
    create.customers.mockResolvedValue({ _id: '01J00000000000000000000NEW', name: 'Sara Al-Otaibi' })
    create.vehicles.mockResolvedValue({ _id: '01HVEH', plate: 'ABJ 5512' })
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })

    fill(/Full name/, 'Sara Al-Otaibi')
    fillMobile('0501234567')
    fillVehicle()
    expect(screen.getByText('No customer has this number. A new profile will be created.')).toBeInTheDocument()
    fireEvent.click(save())

    await waitFor(() => expect(create.vehicles).toHaveBeenCalledTimes(1))
    expect(create.customers.mock.calls[0][0].input).toEqual({
      name: 'Sara Al-Otaibi',
      phone: '+966 50 123 4567',
      type: 'individual',
    })
    expect(create.vehicles.mock.calls[0][0].input).toMatchObject({
      customerId: '01J00000000000000000000NEW',
      ownerName: 'Sara Al-Otaibi',
    })
    const status = await screen.findByRole('status')
    expect(within(status).getByText('Customer created')).toBeInTheDocument()
    expect(within(status).getByRole('link', { name: 'Open profile' }).getAttribute('href')).toBe(
      '/customer-detail?id=01J00000000000000000000NEW',
    )
  })

  it('keeps the customer when the vehicle is refused, and retries the vehicle alone', async () => {
    rows.customers = []
    create.customers.mockResolvedValue({ _id: '01J00000000000000000000NEW', name: 'Sara Al-Otaibi' })
    create.vehicles.mockRejectedValueOnce(new Error('That value is already in use.'))
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })

    fill(/Full name/, 'Sara Al-Otaibi')
    fillMobile('0501234567')
    fillVehicle()
    fireEvent.click(save())

    expect(await screen.findByText('That value is already in use.')).toBeInTheDocument()
    expect(screen.getByText(/Customer saved\. Only the vehicle is left to save\./)).toBeInTheDocument()

    create.vehicles.mockResolvedValue({ _id: '01HVEH', plate: 'ABJ 5512' })
    fireEvent.click(save())
    await waitFor(() => expect(create.vehicles).toHaveBeenCalledTimes(2))
    expect(create.customers).toHaveBeenCalledTimes(1)
  })

  it('decodes the VIN offline: the maker fills an empty make, no model is invented', () => {
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
    fill(/^VIN/, '1HGCM82633A004352')
    fireEvent.click(screen.getByRole('button', { name: 'Decode' }))

    const make = screen.getByLabelText(/Make & Model/) as HTMLInputElement
    expect(make.value).toBe('Honda')
    const panel = document.querySelector('div[role="status"]')
    expect(panel?.textContent).toContain('Honda')
    expect(panel?.textContent).toContain('2003')
  })

  it('refuses a VIN whose mandatory check digit is wrong', () => {
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
    fill(/Full name/, 'Sara Al-Otaibi')
    fillMobile('0501234567')
    fillVehicle()
    // Position 9 changed from 3 to 4 on a North-American VIN.
    fill(/^VIN/, '1HGCM82643A004352')
    expect(screen.getByText('Check the VIN')).toBeInTheDocument()
    expect(save()).toBeDisabled()
  })

  it('tells a role that cannot create customers instead of offering the form', () => {
    renderScreen(NewCustomer, { role: 'technician', route: '/customers/new' })
    expect(screen.getByText('Your role cannot register customers and vehicles.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Save customer and vehicle/ })).toBeNull()
  })

  /* Tailwind's `outline-none` sets `--tw-outline-style: none`, which the
   * `focus-visible:outline` ring reads, so a field carrying both drew no ring. */
  it('gives every form field a visible keyboard focus ring', () => {
    const { container } = renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
    const fields = [...container.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="file"])')]
      .filter((el) => /(^|\s)h-12(\s|$)/.test(el.className))
    expect(fields.length).toBeGreaterThan(0)
    for (const el of fields) {
      const cls = el.className
      expect(cls).not.toMatch(/(^|\s)outline-(none|hidden)(\s|$)/)
      expect(cls).toMatch(/focus-visible:outline-\[3px\]/)
      expect(cls).toMatch(/focus-visible:outline-salis-blue/)
      expect(cls).toMatch(/dark:focus-visible:outline-salis-bright/)
    }
  })
})

describe('the plate on the new customer page', () => {
  const start = () => {
    renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
    fillMobile('0551112233')
    fill(/Full name/, 'New Person')
    fillVehicle()
  }

  it('says why a plate with a letter no plate carries is refused', () => {
    start()
    fill('Plate letters', 'ABC')
    expect(save()).toBeDisabled()
    expect(screen.getByText(/This is not a Saudi plate/)).toBeInTheDocument()
    fill('Plate letters', 'ا ب ح')
    fill('Plate digits', '١٢٣٤')
    expect(save()).toBeEnabled()
  })

  it('takes a foreign plate whole as Other plate, and sends the choice', async () => {
    create.customers.mockResolvedValue({ _id: '01J00000000000000000000NEW', name: 'New Person' })
    create.vehicles.mockResolvedValue({ _id: '01HVEH' })
    start()
    fireEvent.click(screen.getByRole('checkbox', { name: /Other plate/ }))
    expect(save()).toBeDisabled()
    fill('Plate', 'DXB A 54321')
    fireEvent.click(save())
    await waitFor(() => expect(create.vehicles).toHaveBeenCalledTimes(1))
    expect(create.vehicles.mock.calls[0]![0].input).toMatchObject({ plate: 'DXB A 54321', plateOther: true })
  })
})
