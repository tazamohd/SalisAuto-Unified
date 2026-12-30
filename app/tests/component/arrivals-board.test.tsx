import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoleId } from '@contract'
import { ReceptionQueue } from '@/screens/workshop-ops/ReceptionQueue'
import { renderWithProviders } from '../helpers/render'

/** BOARD-066 — the day's bookings and the online requests on Today's
 *  arrivals: what each state shows, which moves it offers, and what they
 *  send. */

const booking = (over: Record<string, unknown>) => ({
  appointmentId: '01JAPPT0000000000000000001',
  timeLabel: '1:30 PM',
  customerId: '01JCUST0000000000000000001',
  customerName: 'Hind Al-Qarni',
  phone: '+966 53 207 6614',
  vehicleLabel: 'Toyota RAV4',
  plate: 'RUH 1188',
  serviceLabel: 'Brake inspection',
  status: 'confirmed',
  state: 'late',
  lateMinutes: 10,
  jobCardId: null,
  ...over,
})

const { floor, update } = vi.hoisted(() => ({
  floor: { queue: vi.fn(), displays: vi.fn(async () => ({ rows: [] })), arrive: vi.fn(async () => ({})) },
  update: vi.fn(async () => ({})),
}))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    workshopFloorApi: floor,
    repository: { ...actual.repository, appointments: { ...actual.repository.appointments, update } },
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  floor.queue.mockResolvedValue({
    serviceDate: '2026-12-25',
    generatedAt: '2026-12-25T10:40:00Z',
    entries: [],
    expected: [
      booking({}),
      booking({ appointmentId: 'due', customerName: 'Layla', timeLabel: '3:00 PM', state: 'expected', lateMinutes: null, phone: null }),
      booking({ appointmentId: 'unsure', customerName: 'Nasser', timeLabel: '4:30 PM', state: 'expected', lateMinutes: null, status: 'awaiting' }),
    ],
    settled: [
      booking({ appointmentId: 'gone', customerName: 'Badr', timeLabel: '12:30 PM', state: 'no_show', lateMinutes: null, status: 'no-show' }),
      booking({ appointmentId: 'kept', customerName: 'Ahmed', timeLabel: '9:00 AM', state: 'arrived', lateMinutes: null, status: 'completed', jobCardId: 'JC1' }),
    ],
    figures: { booked: 14, arrived: 8, expected: 4, late: 1, noShow: 1, requests: 1 },
    requests: [
      {
        appointmentId: 'asked',
        number: 'APT-26-00009',
        customerName: 'Abdulaziz',
        phone: null,
        vehicleLabel: 'Honda Accord',
        plate: 'RUH 7000',
        serviceLabel: 'Maintenance',
        scheduledDate: '2026-12-27',
        timeLabel: '9:00 AM',
        note: 'A noise over speed bumps',
        requestedAt: '2026-12-25T08:00:00Z',
      },
    ],
  })
})

const row = async (name: string) => (await screen.findByText(name)).closest('tr') as HTMLElement
const buttons = (el: HTMLElement) => within(el).queryAllByRole('button').map((b) => b.textContent)

async function mount(role: RoleId = 'frontdesk') {
  renderWithProviders(<ReceptionQueue />, { role })
  await screen.findByText('Hind Al-Qarni')
}

describe('Today’s arrivals — the day’s bookings', () => {
  it('shows the figures the server counted', async () => {
    await mount()
    const figures = screen.getByRole('region', { name: 'Key figures' })
    for (const value of ['14', '8', '4', '1 / 1']) expect(within(figures).getByText(value)).toBeInTheDocument()
  })

  it('names each state and offers only the moves it allows', async () => {
    await mount()
    const late = await row('Hind Al-Qarni')
    expect(within(late).getByText('Late · 10 min')).toBeInTheDocument()
    expect(buttons(late)).toEqual(['Mark arrived', 'Reschedule', 'No-show'])
    expect(within(late).getByRole('link', { name: 'Call Hind Al-Qarni' })).toHaveAttribute('href', 'tel:+966532076614')

    const due = await row('Layla')
    expect(within(due).getByText('Expected')).toBeInTheDocument()
    expect(buttons(due)).toEqual(['Mark arrived'])
    expect(within(due).queryByRole('link')).toBeNull()

    const unsure = await row('Nasser')
    expect(within(unsure).getByText('Unconfirmed')).toBeInTheDocument()
    expect(buttons(unsure)).toEqual(['Mark arrived', 'Remind'])

    const gone = await row('Badr')
    expect(within(gone).getByText('No-show')).toBeInTheDocument()
    expect(buttons(gone)).toEqual(['Book again'])

    expect(buttons(await row('Ahmed'))).toEqual(['Open job card'])
  })

  it('marks a no-show only after it is confirmed', async () => {
    await mount()
    fireEvent.click(within(await row('Hind Al-Qarni')).getByRole('button', { name: 'No-show' }))
    const dialog = await screen.findByRole('dialog')
    expect(update).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark no-show' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('01JAPPT0000000000000000001', { status: 'no-show' }, expect.anything()),
    )
  })

  it('offers a role that only reads bookings no way to change one', async () => {
    await mount('superadmin')
    expect(buttons(await row('Hind Al-Qarni'))).toEqual([])
    fireEvent.click(screen.getByRole('tab', { name: /Online requests/ }))
    await screen.findByText('Abdulaziz')
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  })
})

describe('Today’s arrivals — online requests', () => {
  it('confirms a request and reads the board again', async () => {
    await mount()
    fireEvent.click(screen.getByRole('tab', { name: 'Online requests (1)' }))
    expect(await screen.findByText('Abdulaziz')).toBeInTheDocument()
    expect(screen.getByText('“A noise over speed bumps”')).toBeInTheDocument()
    const reads = floor.queue.mock.calls.length
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith('asked', { status: 'confirmed' }, expect.anything()))
    await waitFor(() => expect(floor.queue.mock.calls.length).toBeGreaterThan(reads))
  })
})
