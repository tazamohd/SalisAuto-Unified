import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { renderWithProviders } from './helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. */
import { ReceptionQueue } from '@/screens/workshop-ops/ReceptionQueue'

/** P1-3: a called visitor whose ticket came from a booking is checked in
 *  from the appointment. The server copies the customer, vehicle, year,
 *  plate and assigned technician from the booking; the ticket is then served
 *  with the card linked and the app opens the card. */
const TICKET = '01TICKETARRIVED0000000000A'
const APPOINTMENT = '01APPTARRIVED000000000000'
const JOB = '01JOBARRIVED00000000000000'

const { floor, appts } = vi.hoisted(() => ({
  floor: {
    queue: async () => ({
      entries: [
        {
          id: '01TICKETARRIVED0000000000A',
          ticketNumber: 8,
          serviceDate: '2026-10-30',
          source: 'appointment',
          appointmentId: '01APPTARRIVED000000000000',
          appointmentTime: '9:00 AM',
          customerId: '01CUSTARRIVED0000000000000',
          customerName: 'Noura Al-Qahtani',
          phone: '+966 55 000 0000',
          vehicleId: '01VEHARRIVED00000000000000',
          vehicleLabel: 'Hyundai Tucson 2023',
          plate: 'RUH 3417',
          reason: 'Oil change',
          status: 'called',
          arrivedAt: '2026-10-30T07:00:00Z',
          calledAt: '2026-10-30T07:05:00Z',
          servedAt: null,
          leftAt: null,
          jobCardId: null,
          position: null,
          waitedMinutes: 5,
        },
      ],
      expected: [],
      settled: [],
      requests: [],
      generatedAt: '2026-10-30T07:10:00Z',
      figures: { booked: 0, arrived: 1, expected: 0, late: 0, noShow: 0, requests: 0 },
    }),
    displays: async () => ({ rows: [] }),
    arrive: vi.fn(),
    moveTicket: vi.fn().mockResolvedValue({}),
  },
  appts: {
    openJobCard: vi.fn().mockResolvedValue({
      _id: '01JOBARRIVED00000000000000',
      id: 'JC-26-00042',
      cust: 'Noura Al-Qahtani',
      veh: 'Hyundai Tucson 2023',
    }),
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, workshopFloorApi: floor, appointmentsApi: appts }
})

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="at">{pathname + search}</output>
}

describe('ReceptionQueue check-in from a booking', () => {
  it('opens the card from the appointment, serves the ticket with it, and opens the new card', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <ReceptionQueue />
        <Where />
      </>,
      { role: 'manager' },
    )

    await user.click(await screen.findByRole('button', { name: /Start check-in/ }))

    await waitFor(() =>
      expect(appts.openJobCard).toHaveBeenCalledWith('01APPTARRIVED000000000000', {
        service: 'oil_change',
        complaint: 'Oil change',
      }),
    )
    await waitFor(() =>
      expect(floor.moveTicket).toHaveBeenCalledWith('01TICKETARRIVED0000000000A', 'served', '01JOBARRIVED00000000000000'),
    )
    await waitFor(() => expect(screen.getByTestId('at')).toHaveTextContent('/job-card-detail?id=JC-26-00042'))
  })
})
