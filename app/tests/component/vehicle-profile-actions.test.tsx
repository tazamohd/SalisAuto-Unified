import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VehicleDetail } from '@/screens/registry/VehicleDetail'
import { renderWithProviders } from '../helpers/render'

/** What the vehicle profile lets staff do (BOARD-014): hand the car to a new
 *  owner, set a reminder for declined work, and read the mileage suggestion. */

const VEHICLE_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXY1'
const OWNER_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXYZ'
const NEXT_ID = '01HQ8ZK3M4N5P6R7S8T9V0NEXT'
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  reminders: [] as Record<string, unknown>[],
  remindersFail: false,
  reminded: [] as Record<string, unknown>[],
  moved: [] as unknown[],
  refuse: null as null | (() => Error),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
  })
  return {
    ...actual,
    isLive: true,
    maintenanceApi: { forVehicle: async () => ({ vehicleId: '', vehicleType: null, today: '', rows: [] }) },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

vi.mock('@/data/vehicle-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/vehicle-profile')>()),
  fetchVehicleReminders: async () => {
    if (h.remindersFail) throw new Error('unreachable')
    return h.reminders
  },
  remindOfDeclinedWork: async (input: Record<string, unknown>) => {
    h.reminded.push(input)
    h.reminders = [{ ...input, id: 'R1', status: 'pending', createdFrom: 'declined_job' }]
  },
  transferVehicleOwner: async (id: string, input: object) => {
    if (h.refuse) throw h.refuse()
    h.moved.push({ id, ...input })
  },
}))

beforeEach(() => {
  h.reminders = []
  h.remindersFail = false
  h.reminded = []
  h.moved = []
  h.refuse = null
  h.rows = {
    vehicles: [
      {
        _id: VEHICLE_ID, id: 'V1', plate: 'RUH 4821', make: 'Toyota Camry 2022', owner: 'Ahmed Al-Rashid', customerId: OWNER_ID,
        mileage: '48,200 km', mileageKm: 48_200, status: 'active', engine: '2.5L 4-cyl', tyreSize: '235/45R18',
      },
    ],
    customers: [
      { _id: OWNER_ID, name: 'Ahmed Al-Rashid', phone: '+966 55 210 4471' },
      { _id: NEXT_ID, name: 'Sara Nasser', phone: '+966 55 000 1122' },
    ],
    declinedJobs: [
      { _id: 'D1', estimateId: 'E1', vehicle: 'Toyota Camry 2022', customer: 'Ahmed Al-Rashid', description: 'Rear brake pads '.repeat(8), valueHalalas: 46000, status: 'declined', declinedAt: ago(9), followUpDate: null },
    ],
  }
})

const open = (role: 'owner' | 'hr' = 'owner', language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<VehicleDetail />, { route: `/vehicle-detail?id=${VEHICLE_ID}`, role, language })

describe('the vehicle profile', () => {
  it('shows the specs staff recorded and leaves out the ones nobody did', async () => {
    open()
    expect(await screen.findByText('2.5L 4-cyl')).toBeInTheDocument()
    expect(screen.getByText('235/45R18')).toBeInTheDocument()
    expect(screen.queryByText('Gearbox')).toBeNull()
  })

  it('moves the car to the customer picked, from the day picked', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: 'Transfer owner' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Current owner: Ahmed Al-Rashid')
    await user.click(within(dialog).getByRole('button', { name: 'Transfer owner' }))
    expect(await within(dialog).findAllByText(/Choose the new owner/)).not.toHaveLength(0)
    expect(h.moved).toEqual([])

    const picker = within(dialog).getByLabelText(/New owner/)
    expect(within(picker).queryByRole('option', { name: /Ahmed/ }), 'the owner it has now').toBeNull()
    await user.selectOptions(picker, NEXT_ID)
    await user.click(within(dialog).getByRole('button', { name: 'Transfer owner' }))
    expect(await screen.findByText('Owner changed')).toBeInTheDocument()
    expect(h.moved).toEqual([{ id: VEHICLE_ID, customerId: NEXT_ID, date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) }])
  })

  it('puts the server’s refusal on the date, in the reader’s language', async () => {
    const { RepositoryError } = await import('@/data/repository')
    h.refuse = () => new RepositoryError('validation', 'Too early.', { field: 'date', messages: { en: 'Too early.', ar: 'التاريخ مبكر.' } })
    const user = userEvent.setup()
    open('owner', 'ar')
    await user.click(await screen.findByRole('button', { name: 'نقل الملكية' }))
    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText(/المالك الجديد/), NEXT_ID)
    await user.click(within(dialog).getByRole('button', { name: 'نقل الملكية' }))
    expect((await within(dialog).findAllByText(/التاريخ مبكر/)).length).toBeGreaterThan(0)
  })

  it('sets a reminder for declined work, filled in at 1,000 km and 30 days, and then shows it', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: /^Set reminder/ }))
    const dialog = await screen.findByRole('dialog')
    const km = within(dialog).getByLabelText(/At mileage/)
    expect(km).toHaveValue(49_200)
    const date = (within(dialog).getByLabelText(/On date/) as HTMLInputElement).value
    expect([day(29), day(30), day(31)]).toContain(date)
    await user.click(within(dialog).getByRole('button', { name: 'Set reminder' }))
    await waitFor(() => expect(h.reminded).toHaveLength(1))
    expect(h.reminded[0]).toMatchObject({ vehicleId: VEHICLE_ID, sourceId: 'D1', dueKm: 49_200, dueDate: date })
    expect(String(h.reminded[0]!.serviceType).length).toBeLessThanOrEqual(80)
    expect(await screen.findByText(/^Reminder at 49,200 km or on /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Set reminder/ })).toBeNull()
  })

  it('needs a mileage or a date', async () => {
    const user = userEvent.setup()
    open()
    await user.click(await screen.findByRole('button', { name: /^Set reminder/ }))
    const dialog = await screen.findByRole('dialog')
    await user.clear(within(dialog).getByLabelText(/At mileage/))
    await user.clear(within(dialog).getByLabelText(/On date/))
    await user.click(within(dialog).getByRole('button', { name: 'Set reminder' }))
    expect((await within(dialog).findAllByText(/Enter a mileage, a date, or both/)).length).toBeGreaterThan(0)
    expect(h.reminded).toEqual([])
  })

  it('does not offer a second reminder when the first could not be read', async () => {
    h.remindersFail = true
    open()
    expect(await screen.findByText('The reminders could not be read.', {}, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Set reminder/ })).toBeNull()
  }, 12_000)

  it('suggests when the next service falls, from the car’s readings, and not from declined work', async () => {
    h.rows.odometerReadings = [
      { _id: 'O1', vehicleId: VEHICLE_ID, source: 'checkin', km: 45_200, recordedAt: ago(90), flagged: false },
      { _id: 'O2', vehicleId: VEHICLE_ID, source: 'delivery', km: 48_200, recordedAt: ago(0), flagged: false },
    ]
    const reminder = { vehicleId: VEHICLE_ID, serviceType: 'Oil change', dueDate: null, status: 'pending' }
    h.reminders = [
      { ...reminder, id: 'R1', dueKm: 55_000, createdFrom: 'manual', sourceId: null },
      { ...reminder, id: 'R2', dueKm: 49_200, createdFrom: 'declined_job', sourceId: 'D9' },
    ]
    open()
    expect(await screen.findByText(/At about 1,000 km a month, the next service \(55,000 km\)/)).toBeInTheDocument()
    expect(screen.getByText('Suggestion only')).toBeInTheDocument()
  })

  it('gives a role that may not change vehicles neither button', async () => {
    open('hr')
    await screen.findByRole('heading', { level: 1, name: 'Toyota Camry 2022' })
    expect(screen.queryByRole('button', { name: 'Transfer owner' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Set reminder/ })).toBeNull()
  })
})
