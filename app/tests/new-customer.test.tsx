import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { RepositoryError } from '@/data/repository'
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
 *  one — it reads the maker, fills an empty make, and never invents a model.
 *  Further down, what BOARD-048 added: a car already on file is caught before
 *  anything is saved, a company's VAT number, the number of a customer at
 *  another branch, and checking in from the success panel. */

const rows = vi.hoisted(() => ({ customers: [] as Record<string, unknown>[], vehicles: [] as Record<string, unknown>[] }))
const asked = vi.hoisted(() => ({ customers: [] as unknown[], vehicles: [] as unknown[] }))
const partner = vi.hoisted(() => vi.fn())
const profile = vi.hoisted(() => ({ visits: 11 as number | null }))
const create = vi.hoisted(() => ({ customers: vi.fn(), vehicles: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: 'customers' | 'vehicles', query: { filter?: { customerId?: string } }, opts?: { enabled?: boolean }) => {
      if (opts?.enabled !== false) asked[key]?.push(query)
      const mine = query?.filter?.customerId
      return {
      data: opts?.enabled === false ? undefined : (rows[key] ?? []).filter((row) => !mine || row.customerId === mine),
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: () => undefined,
      }
    },
    useCreate: (key: 'customers' | 'vehicles') => ({ mutateAsync: create[key], isPending: false }),
    useUpdate: () => ({ mutateAsync: partner, isPending: false }),
  }
})

vi.mock('@/screens/registry/customer-profile-parts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/registry/customer-profile-parts')>()),
  useCustomerProfile: (id?: string) => ({ data: id ? profile : undefined }),
}))

/* The form has its own suite; what matters here is what it is opened with. */
vi.mock('@/screens/workshop/JobCardForm', () => ({
  JobCardForm: ({ prefill }: { prefill: unknown }) => <pre data-testid="job-form">{JSON.stringify(prefill)}</pre>,
}))

const { NewCustomer } = await import('@/screens/registry/NewCustomer')
const { vehicleNaming } = await import('@/screens/registry/NewCustomer')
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
  rows.vehicles = []
  asked.customers = []
  profile.visits = 11
  partner.mockReset()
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

    fireEvent.click(within(alert).getByRole('radio', { name: /Same person/ }))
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
    expect(screen.getByText('No customer you can see has this number. A new profile will be created.')).toBeInTheDocument()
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

describe('what the board asks of the new customer page', () => {
  const NEW = '01J00000000000000000000NEW'
  const open = () => renderScreen(NewCustomer, { role: 'frontdesk', route: '/customers/new' })
  const person = () => {
    rows.customers = []
    create.customers.mockResolvedValue({ _id: NEW, name: 'Sara Al-Otaibi', partnerId: '01PARTNER' })
    create.vehicles.mockResolvedValue({ _id: '01HVEH', plate: 'ABJ 5512' })
    open()
    fill(/Full name/, 'Sara Al-Otaibi')
    fillMobile('0501234567')
    fillVehicle()
  }

  it('asks the server for the whole number, typed in either set of digits', () => {
    open()
    fillMobile('٠٥٥٤٨٢١١٩٠')
    expect(asked.customers).toContainEqual(expect.objectContaining({ q: '+966 55 482 1190' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ahmed Al-Rashid')
  })

  it('names the cars and the visits of the customer found, and leaves out what it was not told', () => {
    rows.vehicles = [
      { _id: '01A', plate: 'RUH 4821', make: 'Toyota Camry', customerId: EXISTING._id },
      { _id: '01B', plate: 'RUH 7782', make: 'Hyundai Elantra', customerId: 'someone else' },
    ]
    const { unmount } = open()
    fillMobile('0554821190')
    const link = within(screen.getByRole('alert')).getByRole('link')
    expect(link).toHaveTextContent('Toyota Camry RUH 4821')
    expect(link).not.toHaveTextContent('RUH 7782')
    expect(link).toHaveTextContent('Visits: 11')
    unmount()
    profile.visits = null
    open()
    fillMobile('0554821190')
    expect(within(screen.getByRole('alert')).getByRole('link')).not.toHaveTextContent('Visits')
  })

  it('asks a different person for a number of their own', () => {
    open()
    fill(/Full name/, 'Somebody Else')
    fillMobile('0554821190')
    fillVehicle()
    fireEvent.click(screen.getByRole('radio', { name: 'Different person' }))
    expect(screen.getByText(/Two customers cannot share a mobile number/)).toBeInTheDocument()
    expect(document.activeElement).toHaveAttribute('inputmode', 'numeric')
    expect(save()).toBeDisabled()
    rows.customers = []
    fillMobile('0501234567')
    expect(save()).toBeEnabled()
  })

  it('stops before saving anything when the car is already on file, by plate or by VIN', () => {
    rows.vehicles = [
      { _id: '01A', plate: 'ABJ5512', make: 'Hyundai Tucson', owner: 'Old Owner', vin: null },
      { _id: '01B', plate: 'RUH 1', make: 'Honda Accord', owner: 'Third', vin: '1HGCM82633A004352' },
    ]
    person()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('A vehicle with this plate is already registered')
    expect(within(alert).getByRole('link', { name: 'Open vehicle' })).toHaveAttribute('href', '/vehicle-detail?id=01A')
    expect(save()).toBeDisabled()
    fill('Plate digits', '5513')
    expect(save()).toBeEnabled()
    fill(/^VIN/, '1hgcm82633a004352')
    expect(screen.getByRole('alert')).toHaveTextContent('A vehicle with this VIN is already registered')
    expect(save()).toBeDisabled()
    expect(create.customers).not.toHaveBeenCalled()
  })

  it('files the car under its brand, series and year, the year read from the VIN', async () => {
    person()
    fill(/^VIN/, '1HGCM82633A004352')
    fill(/Make & Model/, 'honda accord')
    fireEvent.click(screen.getByRole('button', { name: 'Decode' }))
    expect(screen.getByLabelText(/^Model year/)).toHaveValue('2003')
    fill(/^Model year/, '1900')
    expect(save()).toBeDisabled()
    fill(/^Model year/, '٢٠٠٤')
    fireEvent.click(save())
    await waitFor(() => expect(create.vehicles).toHaveBeenCalled())
    expect(create.vehicles.mock.calls[0]![0].input).toMatchObject({
      makeModel: 'Honda Accord 2004',
      vehicleBrand: 'Honda',
      vehicleSeries: 'Accord',
      vehicleYear: 2004,
    })
  })

  it('leaves the parts out for a maker the catalogue does not know', () => {
    expect(vehicleNaming('Something Old', '1988')).toEqual({ makeModel: 'Something Old 1988', vehicleYear: 1988 })
    expect(vehicleNaming('هيونداي توسان', '')).toEqual({ makeModel: 'هيونداي توسان' })
  })

  it('keeps a model whose name is a number', () => {
    const peugeot = { vehicleBrand: 'Peugeot', vehicleSeries: '2008', vehicleModel: null }
    expect(vehicleNaming('Peugeot 2008', '2024')).toEqual({ ...peugeot, makeModel: 'Peugeot 2008 2024', vehicleYear: 2024 })
    expect(vehicleNaming('Peugeot 2008 2024', '')).toEqual({ ...peugeot, makeModel: 'Peugeot 2008 2024', vehicleYear: 2024 })
    expect(vehicleNaming('Peugeot 2008', '')).toEqual({ ...peugeot, makeModel: 'Peugeot 2008' })
    expect(vehicleNaming('BMW 2002', '1974')).toMatchObject({ makeModel: 'BMW 2002 1974', vehicleModel: '2002', vehicleYear: 1974 })
  })

  it('keeps a company’s VAT number on its accounting record', async () => {
    person()
    expect(screen.queryByLabelText(/Company VAT number/)).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Company' }))
    fill(/Company VAT number/, '12')
    expect(save()).toBeDisabled()
    fill(/Company VAT number/, '300000000000003')
    fireEvent.click(save())
    await waitFor(() => expect(create.vehicles).toHaveBeenCalled())
    expect(create.customers.mock.calls[0]![0].input).toMatchObject({ type: 'fleet' })
    expect(partner).toHaveBeenCalledWith({ id: '01PARTNER', patch: { vatNumber: '300000000000003' } })
    expect(await screen.findByText('Customer created')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('saves the car all the same when the VAT number is refused, and says so', async () => {
    partner.mockRejectedValue(new RepositoryError('forbidden', 'Not allowed'))
    person()
    fireEvent.click(screen.getByRole('radio', { name: 'Company' }))
    fill(/Company VAT number/, '300000000000003')
    fireEvent.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent(/The VAT number was not saved.*Not allowed/)
    expect(create.vehicles).toHaveBeenCalledTimes(1)
  })

  it('says a number the server refuses belongs to a customer elsewhere', async () => {
    person()
    create.customers.mockRejectedValue(new RepositoryError('conflict', 'That phone is already in use.', { field: 'phone' }))
    fireEvent.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent('A customer you cannot see already has this mobile number')
    expect(create.vehicles).not.toHaveBeenCalled()
  })

  it('checks the car in with the customer and vehicle just saved', async () => {
    person()
    fireEvent.click(save())
    fireEvent.click(await screen.findByRole('button', { name: 'Check in now' }))
    expect(JSON.parse((await screen.findByTestId('job-form')).textContent!)).toEqual({
      customerName: 'Sara Al-Otaibi',
      customerId: NEW,
      vehicleId: '01HVEH',
      vehicleLabel: 'Hyundai Tucson',
    })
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
