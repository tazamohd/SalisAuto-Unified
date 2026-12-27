import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** P1-3: a valid service bay is picked from the selector instead of typed by
 *  hand, and the booking carries both the bay name and its linked bay id. */
const h = vi.hoisted(() => ({
  apptList: vi.fn(),
  apptCreate: vi.fn(),
  bayList: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.apptList, create: h.apptCreate },
      serviceBays: { ...actual.repository.serviceBays, list: h.bayList },
    },
  }
})

const LIFT = {
  _id: '01BAYAAAAAAAAAAAAAAAAAAAAA',
  id: 'BAY-01',
  code: 'BAY-01',
  name: 'Lift Bay',
  nameAr: 'خليّة الرفع',
  kind: 'lift',
  status: 'active',
}
const OIL = { ...LIFT, _id: '01BAYBBBBBBBBBBBBBBBBBBBBB', id: 'BAY-02', code: 'BAY-02', name: 'Oil Bay', nameAr: 'خليّة الزيت', kind: 'general' }
const BLOCKED = { ...LIFT, _id: '01BAYCCCCCCCCCCCCCCCCCCCCC', id: 'BAY-03', code: 'BAY-03', name: 'Blocked Bay', status: 'blocked' }

const page = (rows: unknown[]) => ({
  rows: [...rows],
  page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
})

function setField(name: string, value: string) {
  const control = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)
  if (!control) throw new Error(`no control named ${name}`)
  fireEvent.change(control, { target: { value } })
}

beforeEach(() => {
  h.apptList.mockReset().mockResolvedValue(page([]))
  h.apptCreate.mockReset().mockResolvedValue({
    _id: '01APPTNEW00000000000000000',
    time: '9:00 AM',
    startMinute: 540,
    cust: 'Customer Two',
    veh: 'Toyota Camry 2024',
    plate: 'RSC 1234',
    svc: 'Oil Change',
    status: 'awaiting',
    bay: 'Lift Bay',
    bayId: LIFT._id,
    tech: '',
    mins: 60,
    scheduledDate: '2032-03-02',
  })
  h.bayList.mockReset().mockResolvedValue(page([LIFT, OIL, BLOCKED]))
})

describe('AppointmentForm bay selector', () => {
  it('offers the active service bays as a select, hides blocked bays, and submits bay name + id', async () => {
    const { Appointments } = await import('@/screens/registry/Appointments')
    const user = userEvent.setup()
    renderScreen(Appointments, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: /New Appointment/ }))
    await screen.findByRole('group', { name: 'Services' })

    const baySelect = (await screen.findByLabelText(/^Bay/)) as HTMLSelectElement
    await waitFor(() => expect(baySelect.tagName).toBe('SELECT'))
    await waitFor(() => expect(baySelect.querySelectorAll('option').length).toBeGreaterThan(1))
    const options = Array.from(baySelect.querySelectorAll('option')).map((option) => option.textContent ?? '')
    expect(options.some((text) => text.includes('Lift Bay') && text.includes('خليّة الرفع'))).toBe(true)
    expect(options.some((text) => text.includes('Oil Bay'))).toBe(true)
    expect(options.some((text) => text.includes('Blocked Bay'))).toBe(false)

    setField('customerName', 'Customer Two')
    setField('plate', 'RSC 1234')
    setField('vehicleBrand', 'toyota')
    setField('vehicleYear', '2024')
    fireEvent.click(screen.getByRole('checkbox', { name: /^Oil Change/ }))
    setField('scheduledDate', '2032-03-02')
    setField('timeLabel', '9:00 AM')
    setField('durationMins', '60')
    fireEvent.change(baySelect, { target: { value: LIFT._id } })
    expect(baySelect).toHaveValue(LIFT._id)

    const buttons = screen.getAllByRole('button', { name: /Book Appointment/ })
    await user.click(buttons[buttons.length - 1]!)
    await waitFor(() => expect(h.apptCreate).toHaveBeenCalledTimes(1))
    expect(h.apptCreate.mock.calls[0]![0]).toMatchObject({ bay: 'Lift Bay', bayId: LIFT._id })
  })
})
