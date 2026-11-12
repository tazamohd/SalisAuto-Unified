import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'

/** `FleetBulkMaintenance` — the fleet contract's «صيانة جماعية» view.
 *
 *  Due states come from the mocked `GET /vehicles/:id/maintenance`; selection
 *  is client-side; booking is one `appointments` create per chosen vehicle,
 *  staggered a slot apart, each result reported on its own. */

const forVehicle = vi.hoisted(() => vi.fn())
const createAppointment = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, maintenanceApi: { forVehicle } }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: () => ({ data: [{ name: 'Bay 1', status: 'active' }], isLoading: false, isError: false }),
    useCreate: () => ({ mutateAsync: createAppointment, isPending: false }),
  }
})

const { FleetBulkMaintenance } = await import('@/screens/registry/FleetBulkMaintenance')

const vehicles = [
  { _id: 'V1', plate: 'RUH 4821', make: 'Toyota Hilux 2022', owner: 'Gulf Logistics', customerId: 'C1', mileage: '80,000', status: 'active' },
  { _id: 'V2', plate: 'JED 7733', make: 'Hyundai H1 2021', owner: 'Gulf Logistics', customerId: 'C1', mileage: '40,000', status: 'active' },
  { _id: 'V3', plate: 'DMM 1190', make: 'Nissan Urvan 2020', owner: 'Gulf Logistics', customerId: 'C1', mileage: '10,000', status: 'active' },
] as never

function schedule(vehicleId: string, status: string, name: string) {
  return {
    vehicleId,
    vehicleType: null,
    today: '2026-11-07',
    rows: [{ _id: `S-${vehicleId}`, vehicleId, templateName: name, status, dueKm: 90_000, dueDate: '2026-11-01' }],
  }
}

beforeEach(() => {
  forVehicle.mockImplementation(async (id: string) =>
    id === 'V1' ? schedule(id, 'overdue', 'Oil change') : id === 'V2' ? schedule(id, 'due', 'Brake service') : schedule(id, 'ok', 'Tyre rotation'),
  )
  createAppointment.mockResolvedValue({})
})

afterEach(() => {
  vi.clearAllMocks()
  setViewportWidth(1280)
})

function renderBulk(canBook = true) {
  return renderScreen(() => <FleetBulkMaintenance vehicles={vehicles} loading={false} canBook={canBook} />, { role: 'manager' })
}

describe('FleetBulkMaintenance', () => {
  it('shows each vehicle with the server’s due state', async () => {
    renderBulk()

    expect(await screen.findByText('Oil change')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText('Due')).toBeInTheDocument()
    expect(screen.getByText('On schedule')).toBeInTheDocument()
  })

  it('keeps booking off until vehicles, a date and a bay are chosen, and says which is missing', async () => {
    renderBulk()
    const book = await screen.findByRole('button', { name: /Book appointments/ })

    expect(book).toBeDisabled()
    expect(screen.getByText('Choose at least one vehicle')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select RUH 4821' }))
    expect(screen.getByText('Pick a date')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-20' } })
    expect(screen.getByText('Pick a bay')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 1' } })
    expect(book).toBeEnabled()
  })

  it('chooses due and overdue vehicles, then books one appointment each a slot apart', async () => {
    renderBulk()
    await screen.findByText('Oil change')

    fireEvent.click(screen.getByRole('button', { name: 'Choose due and overdue' }))
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-20' } })
    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 1' } })
    fireEvent.click(screen.getByRole('button', { name: /Book appointments/ }))

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Book appointments' }))

    await waitFor(() => expect(createAppointment).toHaveBeenCalledTimes(2))
    const [first, second] = createAppointment.mock.calls.map((call) => call[0].input)
    expect(first).toMatchObject({
      plate: 'RUH 4821',
      scheduledDate: '2026-11-20',
      startMinute: 540,
      timeLabel: '9:00 AM',
      serviceLabel: 'Oil change',
      bay: 'Bay 1',
      vehicleId: 'V1',
      customerId: 'C1',
    })
    expect(second).toMatchObject({ plate: 'JED 7733', startMinute: 600, timeLabel: '10:00 AM', serviceLabel: 'Brake service' })
    expect(await screen.findByText('Booking results')).toBeInTheDocument()
  })

  it('lists a vehicle that could not be booked instead of calling the batch a success', async () => {
    createAppointment.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Bay 1 is taken at that time.'))
    renderBulk()
    await screen.findByText('Oil change')

    fireEvent.click(screen.getByRole('button', { name: 'Choose due and overdue' }))
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-20' } })
    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 1' } })
    fireEvent.click(screen.getByRole('button', { name: /Book appointments/ }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Book appointments' }))

    expect(await screen.findByText('Bay 1 is taken at that time.')).toBeInTheDocument()
    expect(screen.getByText('Not booked')).toBeInTheDocument()
    expect(screen.getByText('Some appointments were not booked')).toBeInTheDocument()
  })

  it('refuses a role that cannot create appointments', async () => {
    renderBulk(false)
    expect(await screen.findByText('Your role cannot book appointments')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Book appointments/ })).toBeDisabled()
  })
})
