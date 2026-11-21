import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { WorkshopCalendar } from '@/screens/workshop/WorkshopCalendar'

/** DEF-090: Workshop-Calendar must not render an invented bay schedule.
 *
 *  The old `useSlots()` returned eight hardcoded rows (`JC-2026-0481..0484`)
 *  in every build. This file pins the live path: collections are mocked to
 *  carry real appointment rows, and the literal job codes must never appear.
 *  With empty collections the screen shows an honest gap state, not a floor
 *  plan. */

const rows = vi.hoisted(
  () =>
    ({
      appointments: [] as Record<string, unknown>[],
      serviceBays: [] as Record<string, unknown>[],
      jobs: [] as Record<string, unknown>[],
    }) as Record<string, Record<string, unknown>[]>,
)

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
  }
})

const FORBIDDEN = ['JC-2026-0481', 'JC-2026-0482', 'JC-2026-0483', 'JC-2026-0484'] as const

function openAppointment(over: Record<string, unknown> = {}) {
  return {
    _id: '01APPTLIVE01',
    time: '9:00 AM',
    cust: 'Live Customer',
    veh: 'Live Vehicle Plate',
    plate: 'RUH 1001',
    svc: 'Maintenance',
    status: 'confirmed',
    bay: 'Lift Bay A',
    tech: 'Saeed Al-Zahrani',
    mins: 60,
    scheduledDate: '2026-10-01',
    startMinute: 9 * 60,
    ...over,
  }
}

beforeEach(() => {
  rows.appointments = []
  rows.serviceBays = []
  rows.jobs = []
})

describe('WorkshopCalendar — live schedule honesty (DEF-090)', () => {
  it('renders a real appointment on the bay grid without the invented job codes', async () => {
    rows.serviceBays = [
      {
        _id: '01BAYLIVE01',
        code: 'BAY-A',
        name: 'Lift Bay A',
        nameAr: null,
        kind: 'lift',
        status: 'active',
        blockedReason: null,
        blockedSince: null,
        notes: null,
      },
    ]
    rows.appointments = [openAppointment()]
    rows.jobs = [{ _id: '01JOBLIVE01', id: 'JOB-1', cust: 'Live Customer', veh: 'Live Vehicle Plate', stage: 'repair', st: 'open' }]

    renderScreen((await import('@/screens/workshop/WorkshopCalendar')).WorkshopCalendar, { role: 'owner' })

    expect(await screen.findByText('Live Vehicle Plate')).toBeInTheDocument()
    expect(screen.getByText(/Live Customer/)).toBeInTheDocument()
    expect(screen.getByText(/9:00 AM/)).toBeInTheDocument()
    for (const code of FORBIDDEN) {
      expect(screen.queryByText(code)).toBeNull()
    }
  })

  it('shows an honest gap when no bays and no appointments exist', async () => {
    const { WorkshopCalendar } = await import('@/screens/workshop/WorkshopCalendar')
    renderScreen(WorkshopCalendar, { role: 'owner' })

    expect(await screen.findByText('No service bays yet')).toBeInTheDocument()
    for (const code of FORBIDDEN) {
      expect(screen.queryByText(code)).toBeNull()
    }
  })

  it('shows an honest gap when bays exist but nothing is booked', async () => {
    rows.serviceBays = [
      {
        _id: '01BAYLIVE02',
        code: 'BAY-B',
        name: 'General Bay B',
        nameAr: null,
        kind: 'general',
        status: 'active',
        blockedReason: null,
        blockedSince: null,
        notes: null,
      },
    ]
    const { WorkshopCalendar } = await import('@/screens/workshop/WorkshopCalendar')
    renderScreen(WorkshopCalendar, { role: 'owner' })

    expect(await screen.findByText('No appointments scheduled')).toBeInTheDocument()
    for (const code of FORBIDDEN) {
      expect(screen.queryByText(code)).toBeNull()
    }
  })

  it('does not place cancelled bookings on the grid', async () => {
    rows.serviceBays = [
      {
        _id: '01BAYLIVE03',
        code: 'BAY-C',
        name: 'Lift Bay C',
        nameAr: null,
        kind: 'lift',
        status: 'active',
        blockedReason: null,
        blockedSince: null,
        notes: null,
      },
    ]
    rows.appointments = [
      openAppointment({ status: 'cancelled', _id: '01APPTCANC01', veh: 'Cancelled Vehicle', bay: 'Lift Bay C' }),
    ]
    const { WorkshopCalendar } = await import('@/screens/workshop/WorkshopCalendar')
    renderScreen(WorkshopCalendar, { role: 'owner' })

    expect(await screen.findByText('No appointments scheduled')).toBeInTheDocument()
    expect(screen.queryByText('Cancelled Vehicle')).toBeNull()
    for (const code of FORBIDDEN) {
      expect(screen.queryByText(code)).toBeNull()
    }
  })

  it('derives Occupied Slots from the appointment data, not a literal', async () => {
    rows.serviceBays = [
      {
        _id: '01BAYLIVE04',
        code: 'BAY-D',
        name: 'Lift Bay D',
        nameAr: null,
        kind: 'lift',
        status: 'active',
        blockedReason: null,
        blockedSince: null,
        notes: null,
      },
    ]
    rows.appointments = [
      openAppointment({ mins: 60, bay: 'Lift Bay D', startMinute: 9 * 60, time: '9:00 AM' }),
      openAppointment({ _id: '01APPTLIVE02', mins: 60, bay: 'Lift Bay D', startMinute: 10 * 60, time: '10:00 AM', veh: 'Second Vehicle' }),
    ]
    const { WorkshopCalendar } = await import('@/screens/workshop/WorkshopCalendar')
    renderScreen(WorkshopCalendar, { role: 'owner' })

    expect(await screen.findByText('Live Vehicle Plate')).toBeInTheDocument()
    expect(screen.getByText('Second Vehicle')).toBeInTheDocument()
    expect(screen.getByText('Occupied Slots')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    for (const code of FORBIDDEN) {
      expect(screen.queryByText(code)).toBeNull()
    }
  })
})
