import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { rules } from '@contract'
import { useLocation } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** A job card is linked to a vehicle in the register (audit W11): a new card
 *  asks for one, and an old card without one says so, on the list and on the
 *  card, with the way to fix it for whoever may edit cards. The server's half
 *  is `server/tests/job-vehicle-link`. */

const h = vi.hoisted(() => ({
  jobs: [] as Record<string, unknown>[],
  vehicles: [] as Record<string, unknown>[],
  created: [] as Record<string, unknown>[],
  updated: [] as { id: string; patch: Record<string, unknown> }[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rowsOf = (key: string) => (key === 'jobs' ? h.jobs : key === 'vehicles' ? h.vehicles : [])
  const collection = (key: string) => ({
    async list() {
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((entry) => entry._id === id || entry.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'Not found')
      return row
    },
    async create(input: Record<string, unknown>) {
      h.created.push(input)
      return { ...input, _id: '01HQ8ZK3M4N5P6R7S8T9V0WXYN', id: 'JOB-NEW', _version: 1 }
    },
    async update(id: string, patch: Record<string, unknown>) {
      h.updated.push({ id, patch })
      return { ...h.jobs[0], ...patch }
    },
  })
  return { ...actual, isLive: true, repository: new Proxy({}, { get: (_target, key: string) => collection(key) }) }
})

const { JobCards } = await import('@/screens/workshop/JobCards')
const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { JobCardForm } = await import('@/screens/workshop/JobCardForm')

const nothing = () => undefined
const CAR = {
  _id: '01HQ8ZK3M4N5P6R7S8T9V0WXC1', _version: 1, plate: 'HUH 5540', make: 'Toyota Corolla', owner: 'Huda Salem',
  customerId: '01HQ8ZK3M4N5P6R7S8T9V0WXYB', mileage: '0 km', mileageKm: 0, last: null, status: 'active', vin: null,
}
const card = (extra: Record<string, unknown> = {}) => ({
  id: 'JOB-1', _id: '01JOBAAAAAAAAAAAAAAAAAAAA1', _version: 3, _createdAt: new Date().toISOString(),
  cust: 'Old Customer', customerId: null, veh: 'Toyota Corolla 2020', vehicleBrand: 'toyota', vehicleSeries: 'Corolla', vehicleModel: null, vehicleYear: 2020,
  odometerKm: 42_000, plate: null, vehicleId: null, svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'repair', assignedTechId: null, ...extra,
})
const LINKED = card({ id: 'JOB-2', _id: '01JOBAAAAAAAAAAAAAAAAAAAA2', vehicleId: CAR._id, plate: CAR.plate, cust: 'Linked Customer' })

const control = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)
const setField = (name: string, value: string) => fireEvent.change(control(name)!, { target: { value } })
const submit = () => fireEvent.submit(document.querySelector('form')!)
const Where = () => <output data-testid="at">{useLocation().search}</output>
const REFUSAL = 'Pick the vehicle from the register, or enter its plate.'

beforeEach(() => {
  h.jobs = [card()]
  h.vehicles = [CAR]
  h.created = []
  h.updated = []
  setViewportWidth(1280)
})

describe('a new job card', () => {
  it('refuses in the words the server uses, in both languages', () => {
    expect(rules.JOB_VEHICLE_REQUIRED).toBe(REFUSAL)
    expect(rules.JOB_VEHICLE_REQUIRED_AR).toBe(arabic(REFUSAL))
  })

  it.each([
    ['en', 1280],
    ['ar', 390],
  ] as const)('is refused with neither a vehicle nor a plate (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    renderWithProviders(<JobCardForm open onClose={nothing} />, { role: 'advisor', language })
    setField('customerName', 'Walk In')
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2020')
    setField('odometerKm', '1000')
    submit()
    expect(await screen.findAllByText(language === 'ar' ? arabic(REFUSAL) : REFUSAL)).not.toHaveLength(0)
    expect(h.created).toEqual([])

    await waitFor(() => expect(control('vehicleId')!.querySelector(`option[value="${CAR._id}"]`)).not.toBeNull())
    setField('vehicleId', CAR._id)
    submit()
    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toMatchObject({ vehicleId: CAR._id })
  })
})

describe('editing an old card', () => {
  const edit = (job: Record<string, unknown>) =>
    renderWithProviders(<JobCardForm open onClose={nothing} job={job as never} />, { role: 'advisor' })

  it('links it to a car picked from the register', async () => {
    edit(card())
    await waitFor(() => expect(control('vehicleId')!.querySelector(`option[value="${CAR._id}"]`)).not.toBeNull())
    setField('vehicleId', CAR._id)
    expect(document.body).toHaveTextContent(/This vehicle belongs to .Huda Salem.\. Its owner does not change\./)
    submit()
    await waitFor(() => expect(h.updated).toHaveLength(1))
    expect(h.updated[0]!.patch).toMatchObject({ vehicleId: CAR._id })
  })

  it('links it by a typed plate', async () => {
    edit(card())
    setField('vehiclePlate', 'HUH 5540')
    submit()
    await waitFor(() => expect(h.updated).toHaveLength(1))
    expect(h.updated[0]!.patch).toMatchObject({ vehiclePlate: 'HUH 5540' })
    expect(h.updated[0]!.patch).not.toHaveProperty('vehicleId')
  })

  it('still saves another field while the car is not known', async () => {
    edit(card())
    setField('odometerKm', '43000')
    submit()
    await waitFor(() => expect(h.updated).toHaveLength(1))
    expect(h.updated[0]!.patch).not.toHaveProperty('vehiclePlate')
  })

  it('does not offer another vehicle on a card that has one', () => {
    edit(LINKED)
    expect(control('vehicleId')).toBeNull()
    expect(control('vehiclePlate')).toBeNull()
  })
})

describe('the mark on the list', () => {
  it.each([
    ['en', 1280],
    ['ar', 390],
  ] as const)('stands on a card with no vehicle only, with a link to fix it (%s, %i px)', async (language, width) => {
    setViewportWidth(width)
    const say = (text: string) => (language === 'ar' ? arabic(text) : text)
    h.jobs = [card(), LINKED, card({ id: 'JOB-3', _id: '01JOBAAAAAAAAAAAAAAAAAAAA3', st: 'cancelled' })]
    renderWithProviders(<JobCards />, { role: 'advisor', language, route: '/job-cards' })
    expect(await screen.findAllByText(say('No vehicle linked'))).toHaveLength(1)
    const link = screen.getByRole('link', { name: `${say('Link vehicle')} JOB-1` })
    expect(link).toHaveAttribute('href', '/job-card-detail?id=JOB-1&edit=1')
    expect(screen.getByRole('link', { name: 'JOB-1' })).toHaveAttribute('href', '/job-card-detail?id=JOB-1')
  })

  it.each(['technician', 'frontdesk'] as const)('has no link for %s, who may not edit cards', async (role) => {
    renderWithProviders(<JobCards />, { role, route: '/job-cards' })
    expect(await screen.findByText('No vehicle linked')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Link vehicle/ })).toBeNull()
  })
})

describe('the job card', () => {
  const show = (route: string, role: 'advisor' | 'frontdesk' = 'advisor', language: 'en' | 'ar' = 'en') =>
    renderWithProviders(<><JobCardDetail /><Where /></>, { role, route, language })

  it('opens on its edit form from the list’s link, and forgets the link once it is closed', async () => {
    show('/job-card-detail?id=JOB-1&edit=1')
    const dialog = await screen.findByRole('dialog', { name: /Edit Job Card/ })
    expect(control('vehiclePlate')).not.toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(screen.getByTestId('at')).toHaveTextContent(/^\?id=JOB-1$/))
  })

  it('does not open the form for a role that may not edit cards', async () => {
    show('/job-card-detail?id=JOB-1&edit=1', 'frontdesk')
    expect(await screen.findByText('No vehicle linked')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Link vehicle' })).toBeNull()
  })

  it('says it on the phone in Arabic, and opens the form', async () => {
    setViewportWidth(390)
    show('/job-card-detail?id=JOB-1', 'advisor', 'ar')
    await userEvent.click(await screen.findByRole('button', { name: arabic('Link vehicle') }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(control('vehicleId')).not.toBeNull()
  })

  it('says nothing on a linked card', async () => {
    h.jobs = [LINKED]
    show('/job-card-detail?id=JOB-2')
    await screen.findByRole('heading', { level: 1, name: 'JOB-2' })
    expect(screen.queryByText('No vehicle linked')).toBeNull()
  })
})
