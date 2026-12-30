import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'
import { APPOINTMENTS, JOBS } from '@/data/generated/tables'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { Calendar } from '@/screens/dashboard/Calendar'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { WorkshopCalendar } from '@/screens/workshop/WorkshopCalendar'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClientPortalServiceHistory } from '@/screens/portals/client/ClientPortalServiceHistory'
import { UserProfile } from '@/screens/settings/UserProfile'

/** What a data-backed screen shows when its read answers with nothing.
 *
 *  Each case below empties exactly the read the screen's empty state is about
 *  and asserts the state appears — and, where the screen has one, that the
 *  data-bearing path it replaces is gone, so the empty state cannot pass by
 *  sitting beside the rows it claims are absent. The collection hooks are
 *  mocked per key, so "empty" here is a real zero-row answer rather than a
 *  fixture build with no API, which several of these screens handle with a
 *  separate honest-gap notice.
 *
 *  The organization-, security-, staff- and trial-balance-backed screens read
 *  through side APIs rather than collections; their empty and loading states
 *  are covered beside each screen's other tests (`settings-*.test.tsx`,
 *  `compliance-tax-screens.test.tsx`, `finance-report-wiring.test.tsx`). */

const rows = vi.hoisted(() => ({}) as Record<string, Record<string, unknown>[]>)
/** Collections whose read is still pending. */
const pending = vi.hoisted(() => new Set<string>())
/** `user.branchId` for the signed-in account; `undefined` leaves the session
 *  exactly as the provider built it. */
const account = vi.hoisted(() => ({ branchId: undefined as string | undefined }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  const read = (key: string) => ({
    data: pending.has(key) ? undefined : (rows[key] ?? []),
    isLoading: pending.has(key),
    isSuccess: !pending.has(key),
    isError: false,
    error: null,
    refetch: () => undefined,
  })
  return {
    ...actual,
    useCollection: (key: string) => read(key),
    useWholeCollection: (key: string) => read(key),
    useRecord: (key: string) => ({ ...read(key), data: read(key).data?.[0] }),
    usePagedCollection: (key: string) => {
      const list = rows[key] ?? []
      return {
        ...read(key),
        data: pending.has(key)
          ? undefined
          : { rows: list, page: { page: 1, pageSize: 1, total: list.length, totalPages: 1 } },
      }
    },
  }
})

vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => {
      const value = actual.useSession()
      if (account.branchId === undefined) return value
      return {
        ...value,
        user: { id: 'U1', email: 'owner@example.sa', name: 'Owner', role: 'owner', orgId: 'O1', branchId: account.branchId },
      }
    },
  }
})

/** One real job card, with the server id the live stage screens key on. */
const JOB = { ...JOBS[0], _id: '01JOB0000000000000000000001' } as unknown as Record<string, unknown>
const jobRoute = (path: string) => `${path}?id=${encodeURIComponent(String(JOB.id))}`

beforeEach(() => {
  for (const key of Object.keys(rows)) delete rows[key]
  pending.clear()
  account.branchId = undefined
})

describe('calendars on an empty appointments read', () => {
  it('AppointmentCalendar says nothing is booked and keeps the booking link', async () => {
    const { AppointmentCalendar } = await import('@/screens/workshop/AppointmentCalendar')
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    expect(await screen.findByText('No appointments booked yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Book appointment/ })).toBeInTheDocument()
  })

  it('AppointmentCalendar shows the grid, not the empty state, once there is a booking', async () => {
    rows.appointments = [APPOINTMENTS[0] as unknown as Record<string, unknown>]
    const { AppointmentCalendar } = await import('@/screens/workshop/AppointmentCalendar')
    renderWithProviders(<AppointmentCalendar />, { role: 'owner' })
    await screen.findByRole('heading', { name: 'Appointment Schedule' })
    expect(screen.queryByText('No appointments booked yet')).toBeNull()
  })

  it('Calendar replaces "click a day" with the empty state', async () => {
    const { Calendar } = await import('@/screens/dashboard/Calendar')
    renderWithProviders(<Calendar />, { role: 'owner' })
    expect(await screen.findByText('No appointments booked yet')).toBeInTheDocument()
    expect(screen.queryByText('Click a day to see appointments')).toBeNull()
  })
})

describe('job-backed screens on an empty jobs read', () => {
  it('WorkshopCalendar says there is nothing to schedule and drops the static bay board', async () => {
    const { WorkshopCalendar } = await import('@/screens/workshop/WorkshopCalendar')
    renderWithProviders(<WorkshopCalendar />, { role: 'owner' })
    // The grid is the `appointments` and `serviceBays` collections; with
    // neither it says so (tests/component/workshop-calendar-honesty.test.tsx
    // covers each case) and puts nothing on the board.
    expect(await screen.findByText(/No service bays yet|No appointments scheduled/)).toBeInTheDocument()
    expect(screen.queryByText('JC-2026-0481')).toBeNull()
  })

  it('ClientPortalServiceHistory explains the empty history', async () => {
    const { ClientPortalServiceHistory } = await import('@/screens/portals/client/ClientPortalServiceHistory')
    renderWithProviders(<ClientPortalServiceHistory />, { role: 'customer' })
    expect(await screen.findByText('No completed service yet')).toBeInTheDocument()
    expect(screen.getByText('Completed and delivered job cards will appear here.')).toBeInTheDocument()
  })
})

describe('WelcomePage', () => {
  it('says nothing is on the books when all three reads are empty', async () => {
    const { WelcomePage } = await import('@/screens/dashboard/WelcomePage')
    renderWithProviders(<WelcomePage />, { role: 'manager' })
    expect(await screen.findByText('Nothing on the books yet')).toBeInTheDocument()
    expect(screen.getByText('Quick Actions')).toBeInTheDocument()
  })

  it('does not claim an empty workshop when any one read has rows', async () => {
    rows.invoices = [{ _id: 'I1', id: 'INV-2026-0001', status: 'unpaid' }]
    const { WelcomePage } = await import('@/screens/dashboard/WelcomePage')
    renderWithProviders(<WelcomePage />, { role: 'manager' })
    await screen.findByText('Pending Invoices')
    expect(screen.queryByText('Nothing on the books yet')).toBeNull()
  })
})

describe('HRPayroll', () => {
  it('says no employees are on file instead of four zero tiles', async () => {
    const { HRPayroll } = await import('@/screens/hr/HRPayroll')
    renderWithProviders(<HRPayroll />, { role: 'hr' })
    expect(await screen.findByText('No employees on file yet')).toBeInTheDocument()
    expect(screen.queryByText('Headcount')).toBeNull()
    // The screens that do the work still open.
    expect(screen.getByRole('link', { name: /Staff Directory/ })).toHaveAttribute('href', '/staff-directory')
  })
})

describe('InvoiceCreate', () => {
  it('says the customer register is empty, and the form stays usable', async () => {
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderWithProviders(<InvoiceCreate />, { role: 'owner' })
    expect(await screen.findByText('No customers yet')).toBeInTheDocument()
    expect(screen.getByText(/This invoice will save without a customer link/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Customer/)).not.toBeDisabled()
  })
})

describe('workshop stage screens with a job card but empty side reads', () => {
  it('WorkshopCheckIn names the missing customer and vehicle records', async () => {
    rows.jobs = [JOB]
    const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: jobRoute('/workshop-check-in') })
    expect(await screen.findByText('Customer not in the register')).toBeInTheDocument()
    expect(screen.getByText('Vehicle not in the register')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Complete Check-In/ })).toBeInTheDocument()
  })

  it('WorkshopCheckIn shows neither notice when the registers hold the job’s records', async () => {
    rows.jobs = [JOB]
    rows.customers = [{ _id: 'C1', name: JOB.cust, phone: '0500000000', email: 'a@example.sa', vehicles: 2 }]
    rows.vehicles = [{ _id: 'V1', make: JOB.veh, owner: JOB.cust, plate: 'RUH 1234', status: 'Active', vin: 'VIN0001' }]
    const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: jobRoute('/workshop-check-in') })
    expect(await screen.findByText('RUH 1234')).toBeInTheDocument()
    expect(screen.queryByText('Customer not in the register')).toBeNull()
    expect(screen.queryByText('Vehicle not in the register')).toBeNull()
  })

  it('WorkshopInspection says no findings are recorded yet', async () => {
    rows.jobs = [JOB]
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'owner', route: jobRoute('/workshop-inspection') })
    expect(await screen.findByText('No findings recorded yet')).toBeInTheDocument()
  })

  it('WorkshopInspection shows no empty state while the findings read is pending', async () => {
    rows.jobs = [JOB]
    pending.add('inspectionFindings')
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, { role: 'owner', route: jobRoute('/workshop-inspection') })
    expect(await screen.findByText('Loading saved findings...')).toBeInTheDocument()
    expect(screen.queryByText('No findings recorded yet')).toBeNull()
  })

  it('WorkshopInspection takes no verdict on a chosen card until its saved findings have loaded', async () => {
    /* A click before the read answered would save against nothing, or create
     * a second finding for a check already recorded — so the checklist waits. */
    rows.jobs = [JOB]
    pending.add('inspectionFindings')
    const { WorkshopInspection } = await import('@/screens/workshop/WorkshopInspection')
    renderWithProviders(<WorkshopInspection />, {
      role: 'owner',
      route: jobRoute('/workshop-inspection'),
    })
    expect(await screen.findByText('Loading saved findings...')).toBeInTheDocument()
    const [firstPass] = screen.getAllByRole('radio', { name: 'OK' })
    expect(firstPass).toBeDisabled()
  })

  it('WorkshopSignature says no invoice is raised for the job', async () => {
    rows.jobs = [JOB]
    const { WorkshopSignature } = await import('@/screens/workshop/WorkshopSignature')
    renderWithProviders(<WorkshopSignature />, { role: 'owner', route: jobRoute('/workshop-signature') })
    expect(await screen.findByText('No invoice raised for this job yet')).toBeInTheDocument()
  })
})

describe('UserProfile', () => {
  it('says the assigned branch is missing rather than printing "—"', async () => {
    account.branchId = '01BRANCHGONE'
    rows.branches = [{ _id: '01BRANCHOTHER', name: 'Jeddah' }]
    const { UserProfile } = await import('@/screens/settings/UserProfile')
    renderWithProviders(<UserProfile />, { role: 'owner' })
    expect(await screen.findByText('Your branch is not in the branch list')).toBeInTheDocument()
  })

  it('names the branch when the read has it', async () => {
    account.branchId = '01BRANCHMAIN'
    rows.branches = [{ _id: '01BRANCHMAIN', name: 'Riyadh Main' }]
    const { UserProfile } = await import('@/screens/settings/UserProfile')
    renderWithProviders(<UserProfile />, { role: 'owner' })
    expect(await screen.findByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.queryByText('Your branch is not in the branch list')).toBeNull()
  })
})

describe('DashboardWidgets', () => {
  it('says no changes are saved yet, and still lists the widgets at their defaults', async () => {
    const { DashboardWidgets } = await import('@/screens/admin/DashboardWidgets')
    renderWithProviders(<DashboardWidgets />, { role: 'owner' })
    expect(await screen.findByText('No widget changes saved yet')).toBeInTheDocument()
    expect(screen.getByText('Revenue Overview')).toBeInTheDocument()
  })

  it('shows a loading state, not a blank grid, while the read is pending', async () => {
    pending.add('dashboardWidgets')
    const { DashboardWidgets } = await import('@/screens/admin/DashboardWidgets')
    renderWithProviders(<DashboardWidgets />, { role: 'owner' })
    expect(await screen.findByText('Loading widget settings...')).toBeInTheDocument()
    expect(screen.queryByText('Revenue Overview')).toBeNull()
    expect(screen.queryByText('No widget changes saved yet')).toBeNull()
  })
})

describe('in Arabic', () => {
  it('renders the empty state’s title and description translated, with no English left', async () => {
    rows.jobs = [JOB]
    const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: jobRoute('/workshop-check-in'), language: 'ar' })
    const title = 'Customer not in the register'
    const description =
      'No customer record matches this job card, so contact details cannot be shown. Check-in can still go ahead.'
    expect(arabic(title)).not.toBe(title)
    expect(await screen.findByText(arabic(title))).toBeInTheDocument()
    expect(screen.getByText(arabic(description))).toBeInTheDocument()
    expect(screen.queryByText(title)).toBeNull()
  })

  it('translates the WelcomePage empty state the same way', async () => {
    const { WelcomePage } = await import('@/screens/dashboard/WelcomePage')
    renderWithProviders(<WelcomePage />, { role: 'manager', language: 'ar' })
    expect(await screen.findByText(arabic('Nothing on the books yet'))).toBeInTheDocument()
    expect(screen.queryByText('Nothing on the books yet')).toBeNull()
  })
})
