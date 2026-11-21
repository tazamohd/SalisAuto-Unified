import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { AppointmentReminders } from '@/screens/crm/AppointmentReminders'

/** Appointment Reminders (BLK-013 wave 2, pack AG). Graduated from a FeatureDef
 *  whose tiles included "Sent Today · Delivered" and a "No-Show Rate" — neither
 *  measurable here. Now reminders against real appointments from
 *  `GET /appointment-reminders`; statuses are what the transport answered. */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get remindersApi() {
      return live.api
    },
  }
})

const REMINDER = {
  id: '01ARZ3NDEKTSV4RRFFQ69G5FQ1',
  appointmentId: '01ARZ3NDEKTSV4RRFFQ69G5FA1',
  customerId: '01ARZ3NDEKTSV4RRFFQ69G5FC1',
  customerName: 'Sami Nasser',
  channel: 'whatsapp',
  offsetMinutes: 1440,
  sendAt: '2026-10-01T07:00:00.000Z',
  due: true,
  status: 'queued',
  attempts: 0,
  lastAttemptAt: null,
  mock: null,
  detail: null,
  createdAt: '2026-09-25T07:00:00.000Z',
  appointment: { date: '2026-10-02', time: '10:00 AM', service: 'Brake inspection', plate: 'RUH 4821', startsAt: '2026-10-02T07:00:00.000Z' },
}

const OVERVIEW = {
  messaging: { transport: 'unconfigured', configured: false, mock: false, requires: ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN'] },
  scheduler: false,
  summary: { total: 29, queued: 17, due: 5, sentMock: 9, accepted: 0, refusedUnconfigured: 2, failed: 1, deliveryTracked: false, noShowTracked: false },
  limit: 200,
  rows: [REMINDER],
}

beforeEach(() => {
  live.api = null
})

describe('AppointmentReminders', () => {
  it('fixture: names the missing API instead of inventing reminders', async () => {
    const { AppointmentReminders } = await import('@/screens/crm/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })
    expect(await screen.findByText('Appointment reminders need the live API')).toBeInTheDocument()
  })

  it('live: shows the server’s counts and never a delivery or no-show figure', async () => {
    live.api = { list: vi.fn().mockResolvedValue(OVERVIEW) }
    const { AppointmentReminders } = await import('@/screens/crm/AppointmentReminders')
    const { container } = renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })
    expect(await screen.findByText('17')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getAllByText('Sami Nasser').length).toBeGreaterThan(0)
    expect(container.textContent).not.toMatch(/Delivered|No-Show Rate/)
    expect(container.textContent).toMatch(/Delivery and no-shows are not observable/)
    expect(screen.getByText('SMS and WhatsApp are not configured')).toBeInTheDocument()
  })

  it('live: Send Now calls the send endpoint for that reminder', async () => {
    live.api = { list: vi.fn().mockResolvedValue(OVERVIEW), send: vi.fn().mockResolvedValue({}) }
    const user = userEvent.setup()
    const { AppointmentReminders } = await import('@/screens/crm/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })
    await user.click((await screen.findAllByRole('button', { name: /Send Now/ }))[0]!)
    await waitFor(() => expect(live.api!.send).toHaveBeenCalledWith(REMINDER.id))
  })

  it('live: no reminders is an empty state', async () => {
    live.api = { list: vi.fn().mockResolvedValue({ ...OVERVIEW, rows: [] }) }
    const { AppointmentReminders } = await import('@/screens/crm/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })
    expect(await screen.findByText('No reminders queued')).toBeInTheDocument()
  })

  it('live: a failed read is an error state', async () => {
    live.api = { list: vi.fn().mockRejectedValue(new Error('boom')) }
    const { AppointmentReminders } = await import('@/screens/crm/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })
    expect(await screen.findByText('Could not read reminders')).toBeInTheDocument()
  })
})
