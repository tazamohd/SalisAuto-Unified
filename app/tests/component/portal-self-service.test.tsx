import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { RepositoryError } from '@/data/repository'

/** The fourteen self-service portal screens wired in BLK-013 wave 2, pack AE:
 *  the customer's Profile, Reminders, Reviews & Chat, Portal Dashboard and
 *  Communications; the Vendor Portal; and the technician's Time Clock, App
 *  Clock, Attendance, both Profiles, Parts, Documentation and Software.
 *
 *  Each reads `portalApi` — the HTTP client or nothing. These pin: the fixture
 *  build names the endpoint rather than inventing a person; a 403 (staff
 *  opening a portal) explains itself; figures come from the server as sent;
 *  unconfigured `[D]` values say so; and writes send only the caller's own
 *  fields. */

const live = vi.hoisted(() => ({ api: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get portalApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const prefs = { recorded: true, phone: null, preferredLanguage: 'ar', notifySms: true, notifyEmail: false, notifyWhatsapp: false }

const timesheets = (over: Record<string, unknown> = {}) => ({
  employeeLinked: true,
  timeZone: 'Asia/Riyadh',
  timeZoneDecision: 'D-051',
  today: '2026-09-26',
  standardDailyMinutes: null,
  standardDailyMinutesDecision: 'D-052',
  open: null,
  totals: { todayMinutes: 150, last7DaysMinutes: 1530, last7DaysDays: 3, overtimeMinutesLast7Days: null },
  rows: [
    { id: 't1', workDate: '2026-09-24', clockIn: '08:00', clockOut: '16:30', clockInAt: null, clockOutAt: null, minutes: 510, status: 'approved' },
  ],
  billableTracked: false,
  ...over,
})

const techProfile = {
  technician: { name: 'Saeed Al-Zahrani', specialty: 'General Service', rating: null },
  employee: { employeeNumber: 'EMP-0005', title: 'Technician', department: 'Workshop Operations', hireDate: '2023-09-10', status: 'active' },
  stats: { openJobs: 2, finishedJobs: 7, reviews: 3, averageRatingTenths: 43 },
  prefs,
}

describe('fixture build', () => {
  it('names the endpoint each screen reads instead of showing anyone', async () => {
    const cases: Array<[string, string, string]> = [
      ['@/screens/portals/client/ClientPortalProfile', 'ClientPortalProfile', 'portal/customer/profile'],
      ['@/screens/portals/client/ClientPortalReminders', 'ClientPortalReminders', 'portal/customer/reminders'],
      ['@/screens/portals/client/ClientPortalReviewChat', 'ClientPortalReviewChat', 'portal/customer/reviews'],
      ['@/screens/portals/misc/PortalDashboard', 'PortalDashboard', 'portal/customer/summary'],
      ['@/screens/portals/misc/PortalCommunications', 'PortalCommunications', 'portal/customer/messages'],
      ['@/screens/portals/vendor/VendorSupplierPortal', 'VendorSupplierPortal', 'portal/supplier/overview'],
      ['@/screens/portals/technician/TechnicianPortalTimeClock', 'TechnicianPortalTimeClock', 'portal/technician/timesheets'],
      ['@/screens/portals/technician/TechnicianAppClock', 'TechnicianAppClock', 'portal/technician/timesheets'],
      ['@/screens/portals/technician/TechnicianPortalAttendance', 'TechnicianPortalAttendance', 'portal/technician/timesheets'],
      ['@/screens/portals/technician/TechnicianPortalProfile', 'TechnicianPortalProfile', 'portal/technician/profile'],
      ['@/screens/portals/technician/TechnicianAppProfile', 'TechnicianAppProfile', 'portal/technician/profile'],
      ['@/screens/portals/technician/TechnicianPortalParts', 'TechnicianPortalParts', 'portal/technician/parts'],
      ['@/screens/portals/technician/TechnicianPortalDocumentation', 'TechnicianPortalDocumentation', 'portal/technician/documentation'],
      ['@/screens/portals/technician/TechnicianPortalSoftware', 'TechnicianPortalSoftware', 'portal/technician/software'],
    ]
    for (const [path, name, endpoint] of cases) {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { unmount } = renderWithProviders(<Screen />, { role: 'owner' })
      expect(screen.getByText('This portal reads live records only'), name).toBeInTheDocument()
      expect(screen.getByText(endpoint), name).toBeInTheDocument()
      unmount()
    }
  })
})

describe('a refusal', () => {
  it('explains that staff have no records of their own in a portal, rather than offering a retry', async () => {
    live.api = {
      customerSummary: async () => {
        throw new RepositoryError('forbidden', 'This is the customer’s own portal.', { status: 403 })
      },
    }
    const { PortalDashboard } = await import('@/screens/portals/misc/PortalDashboard')
    renderWithProviders(<PortalDashboard />, { role: 'manager' })
    expect(await screen.findByText('This portal shows its owner’s own records')).toBeInTheDocument()
    expect(screen.queryByText('Retry')).not.toBeInTheDocument()
  })
})

describe('customer screens', () => {
  it('Profile: shows the linked record and saves only the caller’s own fields', async () => {
    const update = vi.fn(async (patch: unknown) => ({
      customer: { id: 'c1', name: 'Ahmed Al-Rashid', phone: '+966 50 111 2233', email: 'ahmed@example.sa' },
      prefs: { ...prefs, ...(patch as object) },
    }))
    live.api = {
      customerProfile: async () => ({
        customer: { id: 'c1', name: 'Ahmed Al-Rashid', phone: '+966 50 000 0000', email: 'ahmed@example.sa' },
        prefs,
      }),
      updateCustomerProfile: update,
    }
    const { ClientPortalProfile } = await import('@/screens/portals/client/ClientPortalProfile')
    renderWithProviders(<ClientPortalProfile />, { role: 'customer' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+966 50 111 2233' } })
    fireEvent.click(screen.getByText('Save changes'))
    await waitFor(() => expect(update).toHaveBeenCalled())
    const patch = update.mock.calls[0]![0] as Record<string, unknown>
    expect(patch).toMatchObject({ phone: '+966 50 111 2233', preferredLanguage: 'ar', notifySms: true })
    expect(Object.keys(patch)).not.toContain('customerId')
    expect(await screen.findByText('Your preferences were saved.')).toBeInTheDocument()
  })

  it('Profile: an unlinked account says so rather than showing an empty form', async () => {
    live.api = { customerProfile: async () => ({ customer: null, prefs: { ...prefs, recorded: false } }) }
    const { ClientPortalProfile } = await import('@/screens/portals/client/ClientPortalProfile')
    renderWithProviders(<ClientPortalProfile />, { role: 'customer' })
    expect(await screen.findByText('This account is not linked to a customer record')).toBeInTheDocument()
  })

  it('Reminders: names D-050 while the interval is unset, and shows no due date', async () => {
    live.api = {
      customerReminders: async () => ({
        intervalDays: null,
        decision: 'D-050',
        mileageTracked: false,
        appointments: [],
        vehicles: [{ id: 'v1', plate: 'ABC 1234', makeModel: 'Toyota Camry', lastServiceOn: '2026-03-01', dueOn: null, state: 'not_configured' }],
      }),
    }
    const { ClientPortalReminders } = await import('@/screens/portals/client/ClientPortalReminders')
    renderWithProviders(<ClientPortalReminders />, { role: 'customer' })
    expect(await screen.findByText('Service intervals are not configured')).toBeInTheDocument()
    expect(screen.getByText('D-050')).toBeInTheDocument()
    expect(screen.getByText(/Reminders by mileage are not shown/)).toBeInTheDocument()
  })

  it('Reminders: shows the server’s due date once configured', async () => {
    live.api = {
      customerReminders: async () => ({
        intervalDays: 90,
        decision: 'D-050',
        mileageTracked: false,
        appointments: [{ id: 'a1', date: '2099-01-15', time: '10:00 AM', service: 'Oil Change', vehicle: 'Toyota Camry', plate: 'ABC 1234', status: 'confirmed' }],
        vehicles: [{ id: 'v1', plate: 'ABC 1234', makeModel: 'Toyota Camry', lastServiceOn: '2026-03-01', dueOn: '2026-05-30', state: 'overdue' }],
      }),
    }
    const { ClientPortalReminders } = await import('@/screens/portals/client/ClientPortalReminders')
    renderWithProviders(<ClientPortalReminders />, { role: 'customer' })
    expect(await screen.findByText('2026-05-30')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText('Oil Change')).toBeInTheDocument()
  })

  it('Reviews & Chat: rates a finished job and shows the service desk’s reply in the thread', async () => {
    const create = vi.fn(async () => ({ id: 'f2' }))
    live.api = {
      customerReviews: async () => ({
        reviews: [{ id: 'f1', rating: 4, comment: 'Quick and tidy.', jobCardId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', createdAt: null }],
        reviewable: [{ id: 'j2', code: 'PORTAL-A1', vehicle: 'Nissan Patrol 2021', status: 'completed' }],
      }),
      customerMessages: async () => ({
        messages: [
          { id: 'm1', feedbackId: 'f1', jobCardId: 'j1', jobCode: 'A3F8B2C1', authorKind: 'staff', authorName: 'Service Advisor', body: 'Glad it went well.', createdAt: null },
        ],
        truncated: false,
      }),
      createReview: create,
    }
    const { ClientPortalReviewChat } = await import('@/screens/portals/client/ClientPortalReviewChat')
    renderWithProviders(<ClientPortalReviewChat />, { role: 'customer' })
    expect(await screen.findByText('Glad it went well.')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('radio', { name: '5 / 5' })[0]!)
    fireEvent.click(screen.getByText('Submit review'))
    await waitFor(() => expect(create).toHaveBeenCalledWith({ jobCardId: 'j2', rating: 5 }))
  })

  it('Portal Dashboard: shows the server’s outstanding balance, not a sum of rows', async () => {
    live.api = {
      customerSummary: async () => ({
        counts: { activeJobs: 1, readyJobs: 0, estimatesAwaiting: 0, estimatesAwaitingHalalas: 0, invoicesOutstanding: 2, outstandingHalalas: 123456, upcomingAppointments: 0 },
        jobs: [{ id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', status: 'in_progress', stage: 'repair', updatedAt: null }],
        nextAppointment: null,
        latestReplies: [],
      }),
    }
    const { PortalDashboard } = await import('@/screens/portals/misc/PortalDashboard')
    renderWithProviders(<PortalDashboard />, { role: 'customer' })
    expect(await screen.findByText('SAR 1,234.56')).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
  })

  it('Communications: sends a message about one of the customer’s own jobs', async () => {
    const send = vi.fn(async () => ({ id: 'm2' }))
    live.api = {
      customerMessages: async () => ({ messages: [], truncated: false }),
      customerSummary: async () => ({
        counts: { activeJobs: 1, readyJobs: 0, estimatesAwaiting: 0, estimatesAwaitingHalalas: 0, invoicesOutstanding: 0, outstandingHalalas: 0, upcomingAppointments: 0 },
        jobs: [{ id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', status: 'in_progress', stage: 'repair', updatedAt: null }],
        nextAppointment: null,
        latestReplies: [],
      }),
      sendMessage: send,
    }
    const { PortalCommunications } = await import('@/screens/portals/misc/PortalCommunications')
    renderWithProviders(<PortalCommunications />, { role: 'customer' })
    expect(await screen.findByText('No messages yet')).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Toyota Camry 2022 · A3F8B2C1' })
    fireEvent.change(screen.getByLabelText('About'), { target: { value: 'j1' } })
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'When will it be ready?' } })
    fireEvent.click(screen.getByText('Send message'))
    await waitFor(() => expect(send).toHaveBeenCalledWith({ body: 'When will it be ready?', jobCardId: 'j1' }))
  })
})

describe('supplier screen', () => {
  it('Vendor Portal: an unlinked login is told so', async () => {
    live.api = { supplierOverview: async () => ({ supplier: null, purchaseOrders: [], ordersByStatus: [], openRequests: [], quotations: [] }) }
    const { VendorSupplierPortal } = await import('@/screens/portals/vendor/VendorSupplierPortal')
    renderWithProviders(<VendorSupplierPortal />, { role: 'supplier' })
    expect(await screen.findByText('This login is not linked to a supplier')).toBeInTheDocument()
  })

  it('Vendor Portal: lists the supplier’s own orders and quotations', async () => {
    live.api = {
      supplierOverview: async () => ({
        supplier: { id: 's1', code: 'SUP-0001', name: 'Al Jazira Auto Parts', nameAr: null, status: 'active' },
        purchaseOrders: [{ id: 'p1', code: 'PO-0001', status: 'receiving', totalHalalas: 681950, orderedAt: null, expectedAt: '2026-08-20T00:00:00.000Z', lines: 2, qty: 100, receivedQty: 40 }],
        ordersByStatus: [{ status: 'receiving', orders: 1, totalHalalas: 681950 }],
        openRequests: [{ id: 'r1', code: 'NRQ-0003', partName: 'Air Filter (Universal)', partNumber: null, qty: 30, urgency: 'normal', status: 'open', neededBy: null, addressedToYou: false }],
        quotations: [{ id: 'q1', code: 'NQT-0001', requestCode: 'NRQ-0001', partName: 'Brake Pads (Front)', unitPriceHalalas: 8500, qtyAvailable: 40, status: 'pending', createdAt: null }],
      }),
    }
    const { VendorSupplierPortal } = await import('@/screens/portals/vendor/VendorSupplierPortal')
    renderWithProviders(<VendorSupplierPortal />, { role: 'supplier' })
    expect((await screen.findAllByText('PO-0001')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('NQT-0001').length).toBeGreaterThan(0)
    expect(screen.getAllByText('SAR 6,819.50').length).toBeGreaterThan(0)
  })
})

describe('technician screens', () => {
  it('Time Clock: names D-051 and keeps the punch disabled until a time zone is set', async () => {
    live.api = { technicianTimesheets: async () => timesheets({ timeZone: null, totals: null }) }
    const { TechnicianPortalTimeClock } = await import('@/screens/portals/technician/TechnicianPortalTimeClock')
    renderWithProviders(<TechnicianPortalTimeClock />, { role: 'technician' })
    expect(await screen.findByText('D-051')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Clock In/ })).toBeDisabled()
  })

  it('Time Clock: clocks in, shows hours from minutes, and says overtime is unconfigured', async () => {
    const clockIn = vi.fn(async () => ({}))
    live.api = { technicianTimesheets: async () => timesheets(), clockIn }
    const { TechnicianPortalTimeClock } = await import('@/screens/portals/technician/TechnicianPortalTimeClock')
    renderWithProviders(<TechnicianPortalTimeClock />, { role: 'technician' })
    /* 1530 minutes is 25.5 hours — never a count of rows. */
    expect(await screen.findByText('25.5')).toBeInTheDocument()
    expect(screen.getByText('D-052')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Clock In/ }))
    await waitFor(() => expect(clockIn).toHaveBeenCalled())
  })

  it('App Clock: an open shift offers Clock Out', async () => {
    const clockOut = vi.fn(async () => ({}))
    live.api = {
      technicianTimesheets: async () =>
        timesheets({ open: { id: 't2', workDate: '2026-09-26', clockIn: '08:05', clockOut: null, clockInAt: null, clockOutAt: null, minutes: 0, status: 'open' } }),
      clockOut,
    }
    const { TechnicianAppClock } = await import('@/screens/portals/technician/TechnicianAppClock')
    renderWithProviders(<TechnicianAppClock />, { role: 'technician' })
    expect(await screen.findByText('Clocked in')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Clock Out/ }))
    await waitFor(() => expect(clockOut).toHaveBeenCalled())
  })

  it('Attendance: an unlinked login is told HR links it', async () => {
    live.api = { technicianTimesheets: async () => timesheets({ employeeLinked: false, rows: [] }) }
    const { TechnicianPortalAttendance } = await import('@/screens/portals/technician/TechnicianPortalAttendance')
    renderWithProviders(<TechnicianPortalAttendance />, { role: 'technician' })
    expect(await screen.findByText('Your login is not linked to an employee record')).toBeInTheDocument()
  })

  it('Attendance: lists the technician’s own entries with their approval', async () => {
    live.api = { technicianTimesheets: async () => timesheets() }
    const { TechnicianPortalAttendance } = await import('@/screens/portals/technician/TechnicianPortalAttendance')
    renderWithProviders(<TechnicianPortalAttendance />, { role: 'technician' })
    expect((await screen.findAllByText('2026-09-24')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('8.5').length).toBeGreaterThan(0)
  })

  it('Profiles: show the HR record without pay, the rating in tenths, and save preferences', async () => {
    const update = vi.fn(async () => ({ prefs }))
    live.api = { technicianProfile: async () => techProfile, updateTechnicianProfile: update }
    for (const [path, name] of [
      ['@/screens/portals/technician/TechnicianPortalProfile', 'TechnicianPortalProfile'],
      ['@/screens/portals/technician/TechnicianAppProfile', 'TechnicianAppProfile'],
    ] as const) {
      const mod = (await import(path)) as Record<string, () => JSX.Element>
      const Screen = mod[name]!
      const { container, unmount } = renderWithProviders(<Screen />, { role: 'technician' })
      expect(await screen.findByText('EMP-0005')).toBeInTheDocument()
      expect(screen.getByText('4.3')).toBeInTheDocument()
      expect(container.textContent).not.toMatch(/salary/i)
      fireEvent.click(screen.getByText('Save changes'))
      await waitFor(() => expect(update).toHaveBeenCalled())
      update.mockClear()
      unmount()
    }
  })

  it('Parts: lists part lines on the technician’s own jobs, and no prices', async () => {
    live.api = {
      technicianParts: async () => ({
        lines: [{ source: 'estimate', documentCode: 'EST-1', documentStatus: 'approved', jobId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', jobStatus: 'in_progress', description: 'Brake pads — front', partSku: 'BP-FR-220', qty: 2 }],
        networkRequests: [],
      }),
    }
    const { TechnicianPortalParts } = await import('@/screens/portals/technician/TechnicianPortalParts')
    const { container } = renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    expect((await screen.findAllByText('Brake pads — front')).length).toBeGreaterThan(0)
    expect(container.textContent).not.toContain('SAR')
  })

  it('Documentation: lists the procedures matched to each of the technician’s jobs', async () => {
    live.api = {
      technicianDocumentation: async () => ({
        jobs: [{
          id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', service: 'maintenance', status: 'in_progress',
          procedures: [{ id: 'k1', code: 'TSB-2411', title: 'Front brake pad & rotor replacement', titleAr: null, category: 'Brakes', make: 'Toyota Camry 2018-2024', mins: 75, steps: 9, tsb: true, media: 'diagram' }],
        }],
        procedureCount: 6,
      }),
    }
    const { TechnicianPortalDocumentation } = await import('@/screens/portals/technician/TechnicianPortalDocumentation')
    renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })
    expect(await screen.findByText('Front brake pad & rotor replacement')).toBeInTheDocument()
    expect(screen.getByText('Service bulletin')).toBeInTheDocument()
  })

  it('Software: marks the tools that cover the technician’s own jobs', async () => {
    live.api = {
      technicianSoftware: async () => ({
        tools: [{ id: 'o1', brand: 'Toyota / Lexus', tool: 'Techstream', status: 'connected', protocol: 'J2534', licence: 'Active', expiresOn: '2027-03-14', expired: false, forMyJobs: ['A3F8B2C1'] }],
      }),
    }
    const { TechnicianPortalSoftware } = await import('@/screens/portals/technician/TechnicianPortalSoftware')
    renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })
    expect((await screen.findAllByText('Techstream')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('A3F8B2C1').length).toBeGreaterThan(0)
  })
})
