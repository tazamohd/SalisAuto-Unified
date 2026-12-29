import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { ReceptionQueue } from '@/screens/workshop-ops/ReceptionQueue'

/** Reception queue → check-in (Phase 1 of the workshop flow).
 *
 *  A called visitor is checked in from the queue: the job card form opens with
 *  what the ticket already holds. A served ticket that has a card opens it.
 *  The queue is live-only (ticket numbers come from the database), so the
 *  floor API is stubbed here.
 */
const { floor } = vi.hoisted(() => {
  const ticket = (over: Record<string, unknown>) => ({
    id: '01TICKET00000000000000000A',
    ticketNumber: 7,
    serviceDate: '2026-10-30',
    source: 'walk_in',
    appointmentId: null,
    appointmentTime: null,
    customerId: null,
    customerName: 'Saad Al-Harbi',
    phone: null,
    vehicleId: null,
    vehicleLabel: 'Toyota Camry 2021',
    plate: 'RST 4821',
    reason: 'Brake noise at low speed',
    status: 'called',
    arrivedAt: '2026-10-30T07:00:00Z',
    calledAt: '2026-10-30T07:05:00Z',
    servedAt: null,
    leftAt: null,
    jobCardId: null,
    position: null,
    waitedMinutes: 5,
    ...over,
  })
  return {
    floor: {
      queue: async () => ({
        entries: [
          ticket({}),
          ticket({ id: '01TICKET00000000000000000B', ticketNumber: 6, customerName: 'Noura Al-Qahtani', status: 'served', jobCardId: 'JC-26-01913', reason: null }),
        ],
        expected: [],
        settled: [],
        requests: [],
        generatedAt: '2026-10-30T07:10:00Z',
        figures: { booked: 0, arrived: 0, expected: 0, late: 0, noShow: 0, requests: 0 },
      }),
      displays: async () => ({ rows: [] }),
      moveTicket: vi.fn(),
    },
  }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, workshopFloorApi: floor }
})


describe('ReceptionQueue check-in', () => {
  it('opens the job card form for a called visitor with the ticket already filled in', async () => {
    renderScreen(ReceptionQueue, { role: 'manager' })

    await userEvent.click(await screen.findByRole('button', { name: /Start check-in/ }))
    expect(await screen.findByDisplayValue('Saad Al-Harbi')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Brake noise at low speed')).toBeInTheDocument()
    /* The plate and the car as the desk wrote them down (WF2). */
    const form = screen.getByRole('dialog')
    expect(within(form).getByDisplayValue('RST 4821')).toBeInTheDocument()
    expect(within(form).getByDisplayValue('Camry')).toBeInTheDocument()
    expect(within(form).getByDisplayValue('2021')).toBeInTheDocument()
  })

  it('offers the job card of a served visitor, and no check-in for them', async () => {
    renderScreen(ReceptionQueue, { role: 'manager' })

    expect(await screen.findByRole('button', { name: /Open job card/ })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Start check-in/ })).toHaveLength(1)
  })

  it('does not offer check-in to a role that cannot open a job card', async () => {
    renderScreen(ReceptionQueue, { role: 'technician' })

    await screen.findByText('Saad Al-Harbi')
    expect(screen.queryByRole('button', { name: /Start check-in/ })).toBeNull()
  })
})
