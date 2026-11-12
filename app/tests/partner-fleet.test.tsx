import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { PartnerMe } from '@contract'
import { arabic, renderWithProviders } from './helpers/render'

/** The fleet portal's screens against a faked partner client (the real one is
 *  null without an API URL). What is under test is what each screen does with
 *  the answers the fleet routes give: the approval limit, the refusals that
 *  carry their own wording, and the shared failure states. */
const api = vi.hoisted(() => ({
  me: vi.fn(),
  links: vi.fn(),
  fleetOverview: vi.fn(),
  fleetApprovals: vi.fn(),
  fleetDecide: vi.fn(),
  fleetBilling: vi.fn(),
  fleetPayOnline: vi.fn(),
}))

vi.mock('@/data/repository/apis-partner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-partner')>()),
  partnerApi: api,
}))

const { PartnerShell } = await import('@/components/shell/PartnerShell')
const { FleetApprovals } = await import('@/screens/partner/fleet/FleetApprovals')
const { FleetBilling } = await import('@/screens/partner/fleet/FleetBilling')
const { FleetHome } = await import('@/screens/partner/fleet/FleetHome')
const { RepositoryError } = await import('@/data/repository/types')

const ME: PartnerMe = {
  organization: {
    id: '01HPARTNER0000000000000001',
    orgId: '01HHOME00000000000000001',
    kind: 'fleet',
    name: 'Example Fleet',
    nameAr: 'أسطول المثال',
    crNumber: '1010000000',
    vatNumber: null,
    city: null,
    status: 'active',
    slug: 'example-fleet',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  member: {
    id: '01HMEMBER00000000000000001',
    userId: '01HUSER000000000000000001',
    name: 'Fleet Manager',
    email: 'manager@example.test',
    role: 'flt_manager',
    approvalLimitHalalas: 500_000,
    requestLimitHalalas: null,
    scope: { vehicleIds: [] },
    grants: { partnerportal: 'v', partnerlinks: 'v', partnerfleet: 'vceda' },
  },
  mfaRequired: false,
  mfaEnrolled: true,
  linkedWorkshops: [],
  pendingLinks: 0,
}

const approval = (id: string, code: string, totalHalalas: number, withinYourLimit: boolean) => ({
  id,
  estimateId: `est-${id}`,
  estimateCode: code,
  workshopOrgId: '01HWORKSHOP0000000000000001',
  workshopName: 'Example Workshop',
  vehicleLabel: 'ABC 1234 · Toyota Hilux',
  totalHalalas,
  status: 'pending' as const,
  withinYourLimit,
  note: null,
  submittedAt: '2026-02-01T00:00:00.000Z',
  decidedAt: null,
  decidedByName: null,
  decisionNote: null,
  lines: [{ description: 'Brake pads', descriptionAr: null, kind: 'part', qty: 1, unitPriceHalalas: totalHalalas }],
})

function mount(screenElement: React.ReactNode, language: 'en' | 'ar' = 'en') {
  return renderWithProviders(<PartnerShell>{screenElement}</PartnerShell>, { role: 'partner', language, route: '/partner/fleet' })
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  api.me.mockResolvedValue(ME)
  api.links.mockResolvedValue([])
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})
afterEach(() => vi.restoreAllMocks())

describe('fleet approvals', () => {
  it('lets the member approve an estimate their limit covers and sends the decision', async () => {
    api.fleetApprovals.mockResolvedValue([approval('a1', 'EST-0001', 450_000, true)])
    api.fleetDecide.mockResolvedValue({ ...approval('a1', 'EST-0001', 450_000, true), status: 'approved' })
    mount(<FleetApprovals />)
    fireEvent.click(await screen.findByRole('button', { name: 'Review' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(api.fleetDecide).toHaveBeenCalledWith('a1', { decision: 'approve', note: null }))
  })

  it('does not offer approval above the member limit, and explains why', async () => {
    api.fleetApprovals.mockResolvedValue([approval('a2', 'EST-0002', 900_000, false)])
    mount(<FleetApprovals />)
    expect(await screen.findByText('Above your limit')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
    expect(screen.getByText(/above your approval limit/)).toBeInTheDocument()
  })

  it('refuses to decline without a reason and sends nothing', async () => {
    api.fleetApprovals.mockResolvedValue([approval('a3', 'EST-0003', 100_000, true)])
    mount(<FleetApprovals />)
    fireEvent.click(await screen.findByRole('button', { name: 'Review' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    expect(await screen.findByText('Say why you are declining the estimate.')).toBeInTheDocument()
    expect(api.fleetDecide).not.toHaveBeenCalled()
  })
})

describe('fleet billing', () => {
  const invoice = {
    id: 'inv1',
    code: 'INV-0001',
    workshopOrgId: '01HWORKSHOP0000000000000001',
    workshopName: 'Example Workshop',
    plate: 'ABC 1234',
    status: 'issued',
    totalHalalas: 115_000,
    paidHalalas: 0,
    balanceHalalas: 115_000,
    dueDate: '2026-03-01',
    issuedAt: '2026-02-01T00:00:00.000Z',
  }

  it('shows the server wording when online payment is not configured, and nothing else changes', async () => {
    api.fleetBilling.mockResolvedValue({ invoices: [invoice], statements: [], contracts: [], costCenters: [] })
    api.fleetPayOnline.mockRejectedValue(
      new RepositoryError('internal', 'x', {
        status: 503,
        messages: { en: 'Online payment is not available yet.', ar: 'الدفع الإلكتروني غير متاح بعد.' },
      }),
    )
    mount(<FleetBilling />, 'ar')
    fireEvent.click((await screen.findAllByRole('button', { name: arabic('Pay online') }))[0])
    expect(await screen.findByText('الدفع الإلكتروني غير متاح بعد.')).toBeInTheDocument()
    expect(api.fleetBilling).toHaveBeenCalledTimes(1)
  })
})

describe('fleet home and shared states', () => {
  it('leaves off a figure the member has no grant to see instead of showing zero', async () => {
    api.fleetOverview.mockResolvedValue({
      vehicles: 4,
      inWorkshop: 1,
      pendingApprovals: null,
      serviceDue: 0,
      documentsExpiring: 0,
      linkedWorkshops: 1,
      monthlyBudgetHalalas: null,
      spentThisMonthHalalas: null,
      attention: [],
    })
    mount(<FleetHome />)
    expect(await screen.findByText('Nothing needs you right now')).toBeInTheDocument()
    expect(screen.queryByText('Waiting for your approval')).toBeNull()
    expect(screen.getByText('Spending is shown to members who can approve estimates.')).toBeInTheDocument()
  })

  it('offers a retry when the server cannot be reached', async () => {
    api.fleetOverview
      .mockRejectedValueOnce(new RepositoryError('internal', 'down', { status: 0 }))
      .mockResolvedValueOnce({
        vehicles: 2,
        inWorkshop: 0,
        pendingApprovals: 0,
        serviceDue: 0,
        documentsExpiring: 0,
        linkedWorkshops: 1,
        monthlyBudgetHalalas: null,
        spentThisMonthHalalas: 0,
        attention: [],
      })
    mount(<FleetHome />)
    fireEvent.click(await screen.findByRole('button', { name: 'Reconnect' }))
    expect(await screen.findByText('Nothing needs you right now')).toBeInTheDocument()
    expect(api.fleetOverview).toHaveBeenCalledTimes(2)
  })

  it('says the member is suspended in the server wording', async () => {
    api.fleetOverview.mockRejectedValue(
      new RepositoryError('forbidden', 'x', { status: 403, field: 'suspended', messages: { en: 'Suspended by the platform.', ar: 'موقوف من المنصة.' } }),
    )
    mount(<FleetHome />)
    expect(await screen.findByText('Suspended by the platform.')).toBeInTheDocument()
  })
})
