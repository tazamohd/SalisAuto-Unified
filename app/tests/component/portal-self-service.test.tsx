import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
import { RepositoryError } from '@/data/repository'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClientPortalProfile } from '@/screens/portals/client/ClientPortalProfile'
import { ClientPortalReminders } from '@/screens/portals/client/ClientPortalReminders'
import { ClientPortalReviewChat } from '@/screens/portals/client/ClientPortalReviewChat'
import { PortalCommunications } from '@/screens/portals/misc/PortalCommunications'
import { PortalDashboard } from '@/screens/portals/misc/PortalDashboard'
import { TechnicianPortalDocumentation } from '@/screens/portals/technician/TechnicianPortalDocumentation'
import { TechnicianPortalParts } from '@/screens/portals/technician/TechnicianPortalParts'
import { TechnicianPortalSoftware } from '@/screens/portals/technician/TechnicianPortalSoftware'
import { VendorSupplierPortal } from '@/screens/portals/vendor/VendorSupplierPortal'

/** The self-service portal screens wired in BLK-013 wave 2, pack AE: the
 *  customer's Profile, Reminders, Reviews & Chat, Portal Dashboard and
 *  Communications; the Vendor Portal; and the technician's Parts,
 *  Documentation and Software. (The technician's clock, attendance and
 *  profiles are pack T's, tested with it.)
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

describe('fixture build', () => {
  it('names the endpoint each screen reads instead of showing anyone', async () => {
    const cases: Array<[string, string, string]> = [
      ['@/screens/portals/client/ClientPortalProfile', 'ClientPortalProfile', 'portal/customer/profile'],
      ['@/screens/portals/client/ClientPortalReminders', 'ClientPortalReminders', 'portal/customer/reminders'],
      ['@/screens/portals/client/ClientPortalReviewChat', 'ClientPortalReviewChat', 'portal/customer/reviews'],
      ['@/screens/portals/misc/PortalDashboard', 'PortalDashboard', 'portal/customer/summary'],
      ['@/screens/portals/misc/PortalCommunications', 'PortalCommunications', 'portal/customer/messages'],
      ['@/screens/portals/vendor/VendorSupplierPortal', 'VendorSupplierPortal', 'portal/supplier/overview'],
      ['@/screens/portals/SupplierPortal', 'SupplierPortal', 'portal/supplier/overview'],
      ['@/screens/portals/SupplierPortalOrders', 'SupplierPortalOrders', 'portal/supplier/overview'],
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
    expect(await screen.findByText('1,234.56 SAR')).toBeInTheDocument()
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

  it('Communications: opened from a job, the message is already about that job', async () => {
    const send = vi.fn(async () => ({ id: 'm3' }))
    live.api = {
      customerMessages: async () => ({ messages: [], truncated: false }),
      customerSummary: async () => ({
        jobs: [{ id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', status: 'in_progress', stage: 'repair', updatedAt: null }],
      }),
      sendMessage: send,
    }
    const { PortalCommunications } = await import('@/screens/portals/misc/PortalCommunications')
    renderWithProviders(<PortalCommunications />, { role: 'customer', route: '/portal-communications?job=j1' })
    await screen.findByRole('option', { name: 'Toyota Camry 2022 · A3F8B2C1' })
    expect(screen.getByLabelText('About')).toHaveValue('j1')
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Any news?' } })
    fireEvent.click(screen.getByText('Send message'))
    await waitFor(() => expect(send).toHaveBeenCalledWith({ body: 'Any news?', jobCardId: 'j1' }))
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
    expect(screen.getAllByText('6,819.50 SAR').length).toBeGreaterThan(0)
  })

  it('Vendor Portal on a phone: the phone title, rows as cards in bare sections', async () => {
    live.api = {
      supplierOverview: async () => ({
        supplier: { id: 's1', code: 'SUP-0001', name: 'Al Jazira Auto Parts', nameAr: null, status: 'active' },
        purchaseOrders: [{ id: 'p1', code: 'PO-0001', status: 'receiving', totalHalalas: 681950, orderedAt: null, expectedAt: '2026-08-20T00:00:00.000Z', lines: 2, qty: 100, receivedQty: 40 }],
        ordersByStatus: [{ status: 'receiving', orders: 1, totalHalalas: 681950 }],
        openRequests: [{ id: 'r1', code: 'NRQ-0003', partName: 'Air Filter (Universal)', partNumber: null, qty: 30, urgency: 'normal', status: 'open', neededBy: '2026-08-25', addressedToYou: true }],
        quotations: [],
      }),
    }
    setViewportWidth(390)
    const { VendorSupplierPortal } = await import('@/screens/portals/vendor/VendorSupplierPortal')
    renderWithProviders(<VendorSupplierPortal />, { role: 'supplier' })
    expect(await screen.findByText('PO-0001')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Vendor Portal' })).toHaveClass('text-2xl', 'truncate')
    expect(screen.queryByRole('table')).toBeNull()
    // The expected date and the request's addressee now travel on the cards.
    expect(screen.getByText('2026-08-20')).toBeInTheDocument()
    expect(screen.getByText('You')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Open parts requests' }).closest('section')).not.toBeNull()
  })
})

/** The supplier's own home and orders screens. Both used to read the staff
 *  `purchaseOrders` collection and expect fields it never serves: the orders
 *  screen crashed on `total.toLocaleString()` for any supplier with an order,
 *  and the home screen drew blank cells beside constant "performance" figures. */
describe('supplier home and orders', () => {
  const overview = () => ({
    supplier: { id: 's1', code: 'SUP-0001', name: 'Al Jazira Auto Parts', nameAr: null, status: 'active' },
    purchaseOrders: [
      { id: 'p1', code: 'PO-0001', status: 'receiving', totalHalalas: 681950, orderedAt: '2026-08-12T10:00:00.000Z', expectedAt: '2026-08-20T00:00:00.000Z', lines: 2, qty: 100, receivedQty: 40 },
      { id: 'p2', code: 'PO-0002', status: 'received', totalHalalas: 115000, orderedAt: '2026-07-01T10:00:00.000Z', expectedAt: null, lines: 1, qty: 10, receivedQty: 10 },
    ],
    ordersByStatus: [],
    openRequests: [{ id: 'r1', code: 'NRQ-0003', partName: 'Air Filter (Universal)', partNumber: null, qty: 30, urgency: 'normal', status: 'open', neededBy: null, addressedToYou: false }],
    quotations: [],
  })

  it('home: figures and rows come from the supplier\'s own overview, with no invented performance metrics', async () => {
    live.api = { supplierOverview: async () => overview() }
    const { SupplierPortal } = await import('@/screens/portals/SupplierPortal')
    const { container } = renderWithProviders(<SupplierPortal />, { role: 'supplier' })
    expect(await screen.findByText('Welcome, Al Jazira Auto Parts')).toBeInTheDocument()
    /* Open value is the open order only, summed from what the server sent. */
    expect(screen.getAllByText('6,819.50 SAR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('40 / 100').length).toBeGreaterThan(0)
    /* The received order is a delivery, not an active order. */
    expect(screen.getAllByText('PO-0002').length).toBe(1)
    expect(container.textContent).not.toMatch(/On-Time Rate|Fill Rate|Avg Delivery Time|96|98|2\.4/)
    expect(screen.queryByRole('button', { name: /View Messages/ })).not.toBeInTheDocument()
    expect(screen.getByText(/an on-time rate would be invented/)).toBeInTheDocument()
  })

  it('home: a member of staff is told the portal holds its owner\'s records', async () => {
    live.api = {
      supplierOverview: async () => {
        throw new RepositoryError('forbidden', 'This is the supplier’s own portal.', { status: 403 })
      },
    }
    const { SupplierPortal } = await import('@/screens/portals/SupplierPortal')
    renderWithProviders(<SupplierPortal />, { role: 'owner' })
    expect(await screen.findByText('This portal shows its owner’s own records')).toBeInTheDocument()
  })

  it('orders: lists every order without crashing, and filters by a real purchase-order status and by code', async () => {
    live.api = { supplierOverview: async () => overview() }
    const { SupplierPortalOrders } = await import('@/screens/portals/SupplierPortalOrders')
    renderWithProviders(<SupplierPortalOrders />, { role: 'supplier' })
    expect((await screen.findAllByText('PO-0001')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('PO-0002').length).toBeGreaterThan(0)
    expect(screen.getAllByText('1,150.00 SAR').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'received' }))
    await waitFor(() => expect(screen.queryAllByText('PO-0001')).toHaveLength(0))
    expect(screen.getAllByText('PO-0002').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    fireEvent.change(screen.getByLabelText('Search orders'), { target: { value: 'po-0001' } })
    await waitFor(() => expect(screen.queryAllByText('PO-0002')).toHaveLength(0))
    expect(screen.getAllByText('PO-0001').length).toBeGreaterThan(0)
  })

  it('orders: Export downloads the rows on screen as CSV', async () => {
    live.api = { supplierOverview: async () => overview() }
    const blobs: Blob[] = []
    const url = globalThis.URL as unknown as { createObjectURL?: unknown; revokeObjectURL?: unknown }
    const saved = { create: url.createObjectURL, revoke: url.revokeObjectURL }
    url.createObjectURL = (blob: Blob) => {
      blobs.push(blob)
      return 'blob:orders'
    }
    url.revokeObjectURL = () => {}
    onTestFinished(() => {
      url.createObjectURL = saved.create
      url.revokeObjectURL = saved.revoke
    })
    const { SupplierPortalOrders } = await import('@/screens/portals/SupplierPortalOrders')
    renderWithProviders(<SupplierPortalOrders />, { role: 'supplier' })
    await screen.findAllByText('PO-0001')
    fireEvent.click(screen.getByRole('button', { name: 'receiving' }))
    await waitFor(() => expect(screen.queryAllByText('PO-0002')).toHaveLength(0))
    fireEvent.click(screen.getByRole('button', { name: /Export/ }))
    expect(blobs).toHaveLength(1)
    const csv = await blobs[0]!.text()
    expect(csv).toContain('Order #,Status,Lines,Ordered qty,Received qty,Total (SAR),Ordered,Expected')
    expect(csv).toContain('PO-0001,receiving,2,100,40,6819.50,2026-08-12,2026-08-20')
    expect(csv).not.toContain('PO-0002')
  })
})

describe('technician screens', () => {
  it('Parts: lists part lines on the technician’s own jobs, and no prices', async () => {
    live.api = {
      technicianParts: async () => ({
        lines: [{ source: 'estimate', documentCode: 'EST-1', documentStatus: 'approved', jobId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', jobStatus: 'in_progress', description: 'Brake pads — front', partSku: 'BP-FR-220', qty: 2 }],
        networkRequests: [],
        partRequests: [],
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
    // The status is words, not the stored `in_progress`.
    expect(screen.getByText(/^in progress$/i)).toBeInTheDocument()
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

/** Section 2 — the technician's Diagnostic Software on a phone (390x844).
 *
 *  A wide table lets the eye run down the «Your jobs» column; a phone shows
 *  about three cards at a time, so the tools that cover a job of the
 *  technician's own are lifted into their own section ahead of the shared
 *  equipment list, and each card now carries the licence expiry that is a
 *  column on the wide table. */
describe('TechnicianPortalSoftware — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  const TOOLS = {
    tools: [
      { id: 'o1', brand: 'Toyota / Lexus', tool: 'Techstream', status: 'connected', protocol: 'J2534', licence: 'Active', expiresOn: '2027-03-14', expired: false, forMyJobs: ['A3F8B2C1'] },
      { id: 'o2', brand: 'Nissan', brandAr: null, tool: 'Consult III+', status: 'connected', protocol: 'J2534', licence: 'Active', expiresOn: '2026-01-02', expired: true, forMyJobs: [] },
    ],
  }

  it('lifts the tools that cover the technician’s jobs into their own section', async () => {
    live.api = { technicianSoftware: async () => TOOLS }
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })

    const mine = await screen.findByRole('region', { name: 'Tools for your jobs' })
    expect(within(mine).getByText('Techstream')).toBeInTheDocument()
    expect(within(mine).queryByText('Consult III+')).not.toBeInTheDocument()

    const others = screen.getByRole('region', { name: 'Other workshop tools' })
    expect(within(others).getByText('Consult III+')).toBeInTheDocument()

    /* The licence expiry is on the card, not only in the wide table. */
    expect(screen.getAllByText('Licence expires').length).toBeGreaterThan(0)
    expect(screen.getByText('2027-03-14')).toBeInTheDocument()
  })

  it('keeps one table and no sections on a desktop', async () => {
    live.api = { technicianSoftware: async () => TOOLS }
    renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })

    expect((await screen.findAllByText('Techstream')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('region', { name: 'Tools for your jobs' })).not.toBeInTheDocument()
    expect(screen.getByText('Consult III+')).toBeInTheDocument()
  })

  it('keeps the empty, no-API and error states on a phone', async () => {
    setViewportWidth(390)
    const demo = renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })
    expect(await screen.findByText('This portal reads live records only')).toBeInTheDocument()
    demo.unmount()

    live.api = { technicianSoftware: async () => ({ tools: [] }) }
    const none = renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })
    expect(await screen.findByText('No diagnostic tools recorded')).toBeInTheDocument()
    none.unmount()

    live.api = {
      technicianSoftware: async () => {
        throw new Error('The tool register is unreachable.')
      },
    }
    renderWithProviders(<TechnicianPortalSoftware />, { role: 'technician' })
    expect(await screen.findByText(/The tool register is unreachable/)).toBeInTheDocument()
  })
})

/** Section 2 — the technician's Documentation on a phone (390x844).
 *
 *  The service bulletin is the one thing on this screen a technician must not
 *  miss, and on a phone a chip at the end of a wrapping row lands under the
 *  title where it reads as an afterthought. So on a phone it leads the
 *  procedure, and the job's code becomes a labelled row of the card. */
describe('TechnicianPortalDocumentation — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  const DOCS = {
    jobs: [
      {
        id: 'j1',
        code: 'A3F8B2C1',
        vehicle: 'Toyota Camry 2022',
        service: 'maintenance',
        status: 'in_progress',
        procedures: [
          { id: 'k1', code: 'TSB-2411', title: 'Front brake pad & rotor replacement', titleAr: null, category: 'Brakes', make: 'Toyota Camry 2018-2024', mins: 75, steps: 9, tsb: true, media: 'diagram' },
        ],
      },
    ],
    procedureCount: 6,
  }

  /** True when `first` comes before `second` in document order. */
  const precedes = (first: Element, second: Element) =>
    (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

  it('leads the procedure with its service bulletin and labels the job code', async () => {
    live.api = { technicianDocumentation: async () => DOCS }
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })

    const title = await screen.findByText('Front brake pad & rotor replacement')
    const bulletin = screen.getByText('Service bulletin')
    expect(precedes(bulletin, title)).toBe(true)
    expect(screen.getByText('Job Card')).toBeInTheDocument()
    expect(screen.getByText(/^in progress$/i)).toBeInTheDocument()
  })

  it('keeps the bulletin at the end of the wide row on a desktop', async () => {
    live.api = { technicianDocumentation: async () => DOCS }
    renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })

    const title = await screen.findByText('Front brake pad & rotor replacement')
    const bulletin = screen.getByText('Service bulletin')
    expect(precedes(title, bulletin)).toBe(true)
    expect(screen.queryByText('Job Card')).not.toBeInTheDocument()
  })

  it('keeps the empty, no-API and error states on a phone', async () => {
    setViewportWidth(390)
    const demo = renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })
    expect(await screen.findByText('This portal reads live records only')).toBeInTheDocument()
    demo.unmount()

    live.api = { technicianDocumentation: async () => ({ jobs: [], procedureCount: 0 }) }
    const none = renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })
    expect(await screen.findByText('No open jobs assigned to you')).toBeInTheDocument()
    none.unmount()

    live.api = {
      technicianDocumentation: async () => {
        throw new Error('The knowledge base is unreachable.')
      },
    }
    renderWithProviders(<TechnicianPortalDocumentation />, { role: 'technician' })
    expect(await screen.findByText(/The knowledge base is unreachable/)).toBeInTheDocument()
  })
})
