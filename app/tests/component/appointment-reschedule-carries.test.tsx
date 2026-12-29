import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** P1-3: rescheduling keeps the booking's arrival state and its assigned
 *  technician/customer/vehicle details — the patch carries the new date and
 *  time and never a status. */
const h = vi.hoisted(() => ({
  apptList: vi.fn(),
  apptUpdate: vi.fn(),
  apptCreate: vi.fn(),
  apptRemove: vi.fn(),
  bayList: vi.fn(),
  techList: vi.fn(),
  serviceList: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: {
        ...actual.repository.appointments,
        list: h.apptList,
        update: h.apptUpdate,
        create: h.apptCreate,
        remove: h.apptRemove,
      },
      serviceBays: { ...actual.repository.serviceBays, list: h.bayList },
      technicians: { ...actual.repository.technicians, list: h.techList },
      serviceCatalog: { ...actual.repository.serviceCatalog, list: h.serviceList },
    },
  }
})

const BAY = {
  _id: '01BAYAAAAAAAAAAAAAAAAAAAAA',
  id: 'BAY-01',
  code: 'BAY-01',
  name: 'Lift Bay',
  nameAr: 'خليّة الرفع',
  kind: 'lift',
  status: 'active',
}
const TECH = { _id: '01TECHAAAAAAAAAAAAAAAAAAAA', id: 'TECH-01', name: 'Nawaf', specialty: 'General Service', active: true }

const EXISTING = {
  _id: '01APPTEXISTING000000000000',
  _version: 1,
  time: '9:00 AM',
  startMinute: 540,
  mins: 60,
  cust: 'Sultan Al-Harbi',
  veh: 'Hyundai Tucson 2021',
  plate: 'RUH 3417',
  svc: 'Oil Change',
  status: 'arrived',
  bay: 'Lift Bay',
  bayId: BAY._id,
  tech: 'Nawaf',
  technicianId: TECH._id,
  technicianName: 'Nawaf',
  scheduledDate: '2032-03-01',
  customerId: null,
  vehicleId: null,
  vehicleBrand: 'Hyundai',
  vehicleSeries: 'Tucson',
  vehicleModel: 'Tucson',
  vehicleYear: 2021,
  vin: '',
  notes: '',
  services: [],
  number: 'APT-26-00050',
  durationMins: 60,
}

const page = (rows: unknown[]) => ({
  rows: [...rows],
  page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
})

beforeEach(() => {
  h.apptList.mockReset().mockResolvedValue(page([]))
  h.apptUpdate.mockReset().mockImplementation(async (_id: string, patch: Record<string, unknown>) => ({ ...EXISTING, ...patch }))
  h.apptCreate.mockReset()
  h.apptRemove.mockReset()
  h.bayList.mockReset().mockResolvedValue(page([BAY]))
  h.techList.mockReset().mockResolvedValue(page([TECH]))
  h.serviceList.mockReset().mockResolvedValue(page([]))
})

describe('AppointmentForm rescheduling', () => {
  it('sends the new date and time without a status, keeping the assigned technician and booking details', async () => {
    const { AppointmentForm } = await import('@/screens/workshop/AppointmentForm')
    const user = userEvent.setup()
    renderWithProviders(<AppointmentForm open onClose={() => {}} existingRecord={EXISTING as never} />, {
      role: 'owner',
    })
    await screen.findByLabelText(/^Customer/)
    await screen.findByLabelText(/^Bay/)

    const date = document.querySelector<HTMLInputElement>('[name="scheduledDate"]')!
    const time = document.querySelector<HTMLSelectElement>('[name="timeLabel"]')!
    fireEvent.change(date, { target: { value: '2032-03-04' } })
    fireEvent.change(time, { target: { value: '2:00 PM' } })

    const buttons = screen.getAllByRole('button', { name: /Save Changes/ })
    await user.click(buttons[0]!)
    await waitFor(() => expect(h.apptUpdate).toHaveBeenCalledTimes(1))

    const [id, patch] = h.apptUpdate.mock.calls[0] as [string, Record<string, unknown>]
    expect(id).toBe('01APPTEXISTING000000000000')
    expect(patch).toMatchObject({
      scheduledDate: '2032-03-04',
      timeLabel: '2:00 PM',
      startMinute: 840,
      customerName: 'Sultan Al-Harbi',
      serviceLabel: 'Oil Change',
      plate: 'RUH 3417',
      technicianId: TECH._id,
      technicianName: 'Nawaf',
    })
    expect(patch).not.toHaveProperty('status')
  })
})
