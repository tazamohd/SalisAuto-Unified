import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Live audit 22–23 Nov, H1: right after booking, `useCreate` shows the create
 *  *input* as an optimistic row — a shape with `timeLabel`/`customerName`/
 *  `serviceLabel` and no `status`/`time`/`cust` at all (the server assigns the
 *  status and presents the row under different names). The status badge read
 *  `[0]` of that missing status and the whole app crashed ("حدث خطأ ما") until
 *  a reload. This renders the list with exactly that partial row beside a
 *  complete one and asserts the screen stays up and dashes the gap.
 *
 *  `AppointmentForm` now also passes the presented fields as the optimistic
 *  row (`useCreate`'s `optimistic`), so in the app the moment looks complete —
 *  but the list must survive the raw shape regardless, which is what this
 *  proves. */

const rows = vi.hoisted(() => ({ appointments: [] as Record<string, unknown>[] }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: key === 'appointments' ? rows.appointments : [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
    /* The list reads one server page (`useRegistryPage`) and the chips read
     * a count per status; both come through the paged hook. */
    usePagedCollection: (key: string) => {
      const list = key === 'appointments' ? rows.appointments : []
      return {
        data: { rows: list, page: { page: 1, pageSize: 25, total: list.length, totalPages: 1 } },
        isLoading: false,
        isError: false,
        error: null,
        refetch: () => undefined,
      }
    },
  }
})

const { Appointments } = await import('@/screens/registry/Appointments')

describe('Appointments with a partial just-created row', () => {
  it('renders the list without crashing and shows a dash for the missing status', () => {
    rows.appointments = [
      {
        _id: '01APPT0001',
        time: '9:00 AM',
        cust: 'Ahmed Al-Rashid',
        veh: 'Toyota Camry 2022',
        plate: 'RUH 4821',
        svc: 'Oil Change',
        status: 'confirmed',
        bay: 'Bay 1',
        tech: 'Saeed Al-Zahrani',
        mins: 45,
      },
      /* What `useCreate` inserts before the refetch when no `optimistic`
       * mapping is given: the create body, verbatim. */
      {
        scheduledDate: '2026-11-23',
        timeLabel: '10:00 AM',
        startMinute: 600,
        durationMins: 60,
        customerName: 'Nasser Al-Dosari',
        vehicleLabel: 'Nissan Patrol 2021',
        plate: 'JED 1122',
        serviceLabel: 'Brake Inspection',
        bay: 'Bay 2',
        _optimistic: true,
      },
    ]
    renderWithProviders(<Appointments />, { role: 'advisor' })

    /* The complete booking is intact… */
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('9:00 AM')).toBeInTheDocument()
    /* …the partial row is on the board rather than crashing it… */
    expect(screen.getByText('JED 1122')).toBeInTheDocument()
    /* …and its missing status reads as a dash, not an error screen. */
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})
