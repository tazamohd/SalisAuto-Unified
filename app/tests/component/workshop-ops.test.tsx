import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Pack AC (BLK-013 wave 2): the fourteen workshop service-operation screens.
 *  The report screens read `workshopOps`, which is null on a fixture build —
 *  so each is pinned twice: with no API it names its endpoint instead of
 *  inventing figures, and with one it renders what the server returned (tiles
 *  included, so a screen that starts counting its own rows fails). The
 *  register screens (rota, reviews, tools) read collections that are empty on
 *  the fixtures, and show their empty states rather than invented rows. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get workshopOps() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const PERIOD = { from: '2026-09-26T00:00:00.000Z', to: '2026-09-27T00:00:00.000Z', basis: 'requested' }

describe('fixture build: every report screen names its endpoint instead of inventing figures', () => {
  it.each([
    ['ServiceBayDashboard', '@/screens/workshop-ops/ServiceBayDashboard', 'workshop/bays/board'],
    ['LiveServiceTracking', '@/screens/workshop-ops/LiveServiceTracking', 'workshop/live-tracking'],
    ['QualityControl', '@/screens/workshop-ops/QualityControl', 'workshop/qc/summary'],
    ['VehicleChecklist', '@/screens/workshop-ops/InspectionViews', 'workshop/checklists'],
    ['DigitalVehicleWalkaround', '@/screens/workshop-ops/InspectionViews', 'workshop/walkarounds'],
    ['VideoEstimates', '@/screens/workshop-ops/InspectionViews', 'workshop/video-estimates'],
    ['DiagnosticsObdHub', '@/screens/workshop-ops/DiagnosticsObdHub', 'diagnostics/hub'],
    ['AppointmentReminders', '@/screens/workshop-ops/AppointmentReminders', 'appointments/reminders'],
    ['OemSoftwareSubscriptions', '@/screens/workshop-ops/OemSoftwareSubscriptions', 'integrations/oem-tools/summary'],
    ['BarcodeScanner', '@/screens/parts/BarcodeScanner', 'scan/resolve'],
  ])('%s', async (name, path, endpoint) => {
    const mod = (await import(path)) as Record<string, () => JSX.Element>
    const Screen = mod[name]!
    renderWithProviders(<Screen />, { role: 'owner' })
    expect(await screen.findByText(endpoint)).toBeInTheDocument()
  })
})

describe('Service Bay Dashboard', () => {
  it('shows the server’s bay states and totals, marking a bay only bookings name', async () => {
    live.api = {
      bayBoard: async () => ({
        date: '2026-09-26',
        bays: [
          { code: 'Bay 1', name: 'Lift 1', registered: true, bayId: 'b1', blocked: false, notes: null, jobs: [{ id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2021', customer: 'Ahmed', stage: 'repair', technician: 'Saeed' }], bookingsOnDate: 2, firstBookingLabel: '9:00 AM', state: 'occupied' },
          { code: 'Bay 3', name: null, registered: false, bayId: null, blocked: false, notes: null, jobs: [], bookingsOnDate: 1, firstBookingLabel: '11:00 AM', state: 'free' },
          { code: 'Bay 9', name: null, registered: true, bayId: 'b9', blocked: true, notes: null, jobs: [], bookingsOnDate: 0, firstBookingLabel: null, state: 'blocked' },
        ],
        totals: { bays: 12, registered: 7, occupied: 4, free: 6, blocked: 2 },
        walkInsWithoutBay: 3,
      }),
    }
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })

    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    /* 12 and 4 come from the server; the screen holds three bays. */
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('Not registered')).toBeInTheDocument()
    expect(screen.getAllByText('Out of Service').length).toBeGreaterThan(0)
    expect(screen.getByText(/walk-in jobs on the floor have no bay recorded/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Register Bay/ })).toBeInTheDocument()
  })

  it('offers no register write to a role without appointment create', async () => {
    live.api = { bayBoard: async () => ({ date: '2026-09-26', bays: [], totals: { bays: 0, registered: 0, occupied: 0, free: 0, blocked: 0 }, walkInsWithoutBay: 0 }) }
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    expect(await screen.findByText('No bays configured')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Register Bay/ })).not.toBeInTheDocument()
  })
})

describe('Live Service Tracking', () => {
  it('names D-051 and shows no behind-schedule figure while the time zone is unset', async () => {
    live.api = {
      liveTracking: async () => ({
        timeZone: { configured: false, value: null, decision: 'D-051' },
        totals: { open: 9, behindSchedule: null, byStage: { repair: 3, qc: 2 } },
        truncated: false,
        jobs: [
          { id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2021', customer: 'Ahmed', stage: 'repair', priority: 'high', openedAt: null, stageSince: null, minutesInStage: 125, minutesOpen: 300, booking: null, behindSchedule: null },
        ],
        viewersTracked: false,
        updatesSentTracked: false,
      }),
    }
    const { LiveServiceTracking } = await import('@/screens/workshop-ops/LiveServiceTracking')
    renderWithProviders(<LiveServiceTracking />, { role: 'advisor' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
    expect(screen.getByText('D-051')).toBeInTheDocument()
    expect(screen.getByText('Time zone not configured')).toBeInTheDocument()
    expect(screen.getByText('2h 05m')).toBeInTheDocument()
    expect(screen.getByText('Walk-in')).toBeInTheDocument()
  })
})

describe('Quality Control', () => {
  it('shows the server’s rates and no rate when nothing was checked first time', async () => {
    live.api = {
      qcSummary: async () => ({
        period: PERIOD,
        checks: 14,
        passes: 11,
        reworks: 3,
        firstTimePassPct: null,
        firstTimeJobs: 0,
        averageRepairToSignOffMinutes: 95,
        awaitingQc: 2,
        recent: [{ jobId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2021', technician: null, inspector: 'Noura', inspectorRole: 'qc', result: 'rework', at: '2026-09-26T10:00:00.000Z' }],
      }),
    }
    const { QualityControl } = await import('@/screens/workshop-ops/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'qc' })
    expect(await screen.findByText('14')).toBeInTheDocument()
    expect(screen.getByText('No first checks this month')).toBeInTheDocument()
    expect(screen.getByText('1h 35m')).toBeInTheDocument()
    expect(screen.getAllByText('Returned to repair').length).toBeGreaterThan(0)
    expect(screen.getByText('Not assigned')).toBeInTheDocument()
  })
})

describe('Inspection views', () => {
  it('Vehicle Checklist shows each job’s points and result', async () => {
    live.api = {
      checklists: async () => ({
        period: PERIOD,
        totals: { checklists: 5, inProgress: 1, completedInPeriod: 3, passedInPeriod: 2, withFailedItemsInPeriod: 1 },
        truncated: false,
        rows: [{ jobId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2021', stage: 'repair', items: 12, ok: 10, monitor: 0, failed: 2, checkedBy: 'Saeed', firstAt: null, lastAt: null, state: 'complete', result: 'needs_work' }],
      }),
    }
    const { VehicleChecklist } = await import('@/screens/workshop-ops/InspectionViews')
    renderWithProviders(<VehicleChecklist />, { role: 'technician' })
    expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
    expect(screen.getByText('10/12')).toBeInTheDocument()
    expect(screen.getByText('need work')).toBeInTheDocument()
  })

  it('Walkaround and Video Estimates say what is not recorded', async () => {
    live.api = {
      walkarounds: async () => ({ period: PERIOD, totals: { walkarounds: 0, inPeriod: 0, withDamage: 0 }, truncated: false, rows: [], sharedTracked: false, reviewTracked: false }),
      videoEstimates: async () => ({ totals: { estimates: 0, draft: 0, awaitingResponse: 0, approved: 0, rejected: 0, expired: 0 }, truncated: false, rows: [], viewedTracked: false }),
    }
    const { DigitalVehicleWalkaround, VideoEstimates } = await import('@/screens/workshop-ops/InspectionViews')
    renderWithProviders(<DigitalVehicleWalkaround />, { role: 'advisor' })
    expect(await screen.findByText('No walkarounds recorded yet')).toBeInTheDocument()
    expect(screen.getByText(/shared with the customer, or reviewed, is not recorded/)).toBeInTheDocument()
    renderWithProviders(<VideoEstimates />, { role: 'advisor' })
    expect(await screen.findByText('No video estimates sent yet')).toBeInTheDocument()
    expect(screen.getByText(/views are not shown/)).toBeInTheDocument()
  })
})

describe('Diagnostics & OBD Hub', () => {
  it('shows the bridge as not configured and never offers a scan', async () => {
    live.api = {
      diagnosticsHub: async () => ({
        period: PERIOD,
        bridge: { id: 'obd', configured: false, requires: ['OBD_BRIDGE_URL'], state: 'unconfigured', dependency: 'OBD bridge' },
        totals: { devices: 6, byStatus: { live: 4 }, devicesWithOpenCodes: 2, openCodes: 5, readingsInPeriod: 0, mockReadingsInPeriod: 0 },
        devices: [{ id: 'd1', code: 'OBD-014', bay: 'Bay 3', vehicle: 'Toyota Camry 2021', plate: 'RUH 4821', status: 'live', openCodes: 2, lastReadAt: null, updatedAt: null }],
        sessionsTracked: false,
      }),
    }
    const { DiagnosticsObdHub } = await import('@/screens/workshop-ops/DiagnosticsObdHub')
    renderWithProviders(<DiagnosticsObdHub />, { role: 'technician' })
    expect(await screen.findByText('OBD-014')).toBeInTheDocument()
    expect(screen.getByText('OBD bridge not configured')).toBeInTheDocument()
    expect(screen.getByText('OBD_BRIDGE_URL')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /scan/i })).not.toBeInTheDocument()
  })
})

describe('Appointment Reminders', () => {
  const reminders = {
    today: '2026-09-26',
    period: PERIOD,
    leadDays: { configured: false, value: null, decision: 'D-100' },
    messaging: { id: 'messaging', configured: false, requires: ['MESSAGING_PROVIDER_URL', 'MESSAGING_PROVIDER_TOKEN'], state: 'unconfigured', dependency: 'SMS' },
    totals: { upcoming: 8, dueUnsent: null, reminded: 0, sentInPeriod: 0, mockInPeriod: 0 },
    truncated: false,
    rows: [{ appointmentId: 'a1', date: '2026-09-27', timeLabel: '9:00 AM', customer: 'Ahmed Al-Rashid', vehicle: 'Toyota Camry', plate: 'RUH 4821', bay: 'Bay 1', service: 'Oil change', status: 'confirmed', hasPhone: true, dueOn: null, due: false, reminders: 0, lastReminder: null }],
    failuresTracked: false,
    noShowAfterReminderTracked: false,
  }

  it('names D-100 and refuses to claim a send the provider refused', async () => {
    const { RepositoryError } = await import('@/data/repository')
    const sendReminder = vi.fn(async () => {
      throw new RepositoryError('unavailable' as never, 'The messaging provider is not configured.', { status: 503 })
    })
    live.api = { reminders: async () => reminders, sendReminder }
    const { AppointmentReminders } = await import('@/screens/workshop-ops/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'frontdesk' })

    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('D-100')).toBeInTheDocument()
    expect(screen.getByText('Lead time not configured')).toBeInTheDocument()
    expect(screen.getByText(/sending is refused and nothing is recorded as sent/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Send SMS: Ahmed Al-Rashid' }))
    await waitFor(() => expect(sendReminder).toHaveBeenCalledWith('a1', 'sms'))
    expect(await screen.findByText('Not sent: no messaging provider is configured')).toBeInTheDocument()
    expect(screen.queryByText('Reminder sent')).not.toBeInTheDocument()
  })

  it('offers no send button to a role without appointment create', async () => {
    live.api = { reminders: async () => reminders }
    const { AppointmentReminders } = await import('@/screens/workshop-ops/AppointmentReminders')
    renderWithProviders(<AppointmentReminders />, { role: 'technician' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Send SMS/ })).not.toBeInTheDocument()
  })
})

describe('OEM Software Subscriptions', () => {
  it('shows recorded licence facts and says what is not recorded', async () => {
    live.api = {
      oemSummary: async () => ({
        today: '2026-09-26',
        noticeDays: { configured: false, value: null, decision: 'D-101' },
        totals: { subscriptions: 4, active: 3, expiringSoon: null, expired: 0, noExpiryRecorded: 1, seats: 5, seatsInUse: 4, subscriptionsWithSeats: 2, annualCostHalalas: 1_250_000, subscriptionsWithCost: 1 },
        rows: [
          { id: 'o1', brand: 'Toyota / Lexus', tool: 'Techstream', status: 'connected', licence: 'Active', expiresOn: '2027-03-14', seats: 3, seatsInUse: 2, annualCostHalalas: 1_250_000, state: 'active' },
          { id: 'o2', brand: 'Mercedes-Benz', tool: 'XENTRY', status: 'pending', licence: 'Awaiting', expiresOn: null, seats: null, seatsInUse: null, annualCostHalalas: null, state: 'no_expiry_recorded' },
        ],
      }),
    }
    const { OemSoftwareSubscriptions } = await import('@/screens/workshop-ops/OemSoftwareSubscriptions')
    renderWithProviders(<OemSoftwareSubscriptions />, { role: 'owner' })
    expect(await screen.findByText('XENTRY')).toBeInTheDocument()
    expect(screen.getByText('D-101')).toBeInTheDocument()
    expect(screen.getByText('SAR 12,500')).toBeInTheDocument()
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('No Expiry Recorded')).toBeInTheDocument()
  })
})

describe('Barcode Scanner', () => {
  it('resolves a typed code through the server and shows only what matched', async () => {
    const scanResolve = vi.fn(async (code: unknown) => ({
      code,
      searched: { parts: true, vehicles: true, jobCards: true, equipment: false },
      matches: code === 'OF-5W30' ? [{ kind: 'part', id: 'p1', code: 'OF-5W30', label: 'Oil Filter', detail: null, onHand: 7 }] : [],
    }))
    live.api = { scanResolve }
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'parts' })

    fireEvent.change(await screen.findByLabelText('Code to look up'), { target: { value: 'OF-5W30' } })
    fireEvent.click(screen.getByRole('button', { name: /Look Up/ }))
    expect(await screen.findByText('Oil Filter')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Code to look up'), { target: { value: 'UNKNOWN-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Look Up/ }))
    expect(await screen.findByText('No match for this code')).toBeInTheDocument()
    expect(screen.getByText(/moves no stock and is not logged/)).toBeInTheDocument()
  })
})

describe('Register screens on the fixture build', () => {
  it('Staff Scheduling shows an empty rota and lets hr add a shift', async () => {
    const { StaffScheduling } = await import('@/screens/workshop-ops/StaffScheduling')
    renderWithProviders(<StaffScheduling />, { role: 'hr' })
    expect(await screen.findByText('No shifts on this date')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add Shift/ })).toBeInTheDocument()
  })

  it('Staff Scheduling is read-only for a manager (hr view only)', async () => {
    const { StaffScheduling } = await import('@/screens/workshop-ops/StaffScheduling')
    renderWithProviders(<StaffScheduling />, { role: 'manager' })
    expect(await screen.findByText('No shifts on this date')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add Shift/ })).not.toBeInTheDocument()
  })

  it('Staff Performance Review shows no reviews and invents no rating', async () => {
    const { StaffPerformanceReview } = await import('@/screens/workshop-ops/StaffPerformanceReview')
    renderWithProviders(<StaffPerformanceReview />, { role: 'hr' })
    expect(await screen.findByText('No performance reviews yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New Review/ })).toBeInTheDocument()
  })

  it('Tools shows the equipment register filtered by type, empty on the fixtures', async () => {
    const { Tools } = await import('@/screens/admin/Tools')
    renderWithProviders(<Tools />, { role: 'owner' })
    expect(await screen.findByText('No tools found')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Tool type' })).toBeInTheDocument()
    expect(screen.getByText(/check-outs are not recorded/)).toBeInTheDocument()
  })
})
