import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'

/** The workshop's fleet screens against a faked `fleetWorkshop` client (the
 *  real one is null without an API URL). Under test is what each screen does
 *  with the server's answers: the one-shot accept and decline, the decision
 *  that must not touch the estimate, and the states every read can be in. */
const api = vi.hoisted(() => ({
  partnerLinks: vi.fn(),
  accounts: vi.fn(),
  tieAccount: vi.fn(),
  requests: vi.fn(),
  respond: vi.fn(),
  approvals: vi.fn(),
  sendEstimate: vi.fn(),
}))

vi.mock('@/data/repository/apis-workshop-fleet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-workshop-fleet')>()),
  fleetWorkshop: api,
}))

/* The booking form is the workshop's own screen with its own tests; what this
 * suite needs is that accepting opens it with the right customer and plate. */
vi.mock('@/screens/workshop/AppointmentForm', () => ({
  AppointmentForm: (props: { defaultDate?: string; prefill?: { customerName?: string; customerId?: string; plate?: string } }) => (
    <div role="dialog" aria-label="booking">
      <span>{`booking:${props.prefill?.customerName ?? ''}:${props.prefill?.customerId ?? ''}:${props.prefill?.plate ?? ''}:${props.defaultDate ?? ''}`}</span>
    </div>
  ),
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...original,
    useCollection: (key: string, ...rest: unknown[]) => {
      if (key === 'fleets') return { data: [{ _id: 'flt-1', name: 'Riyadh Logistics Co.' }], isLoading: false }
      if (key === 'customers') {
        return {
          data: [
            { _id: 'cus-1', name: 'Riyadh Logistics Co.', fleetId: 'flt-1' },
            { _id: 'cus-2', name: 'Walk-in Customer', fleetId: null },
          ],
          isLoading: false,
        }
      }
      return (original.useCollection as (...a: unknown[]) => unknown)(key, ...rest)
    },
  }
})

const { FleetRequests } = await import('@/screens/workshop-fleet/FleetRequests')
const { FleetApprovals } = await import('@/screens/workshop-fleet/FleetApprovals')
const { FleetAccounts } = await import('@/screens/workshop-fleet/FleetAccounts')
const { FleetEstimateApproval } = await import('@/screens/workshop-fleet/FleetEstimateApproval')
const { FleetAccountPanel } = await import('@/screens/workshop-fleet/FleetAccountPanel')
const { RepositoryError } = await import('@/data/repository/types')
const { FLEET_SERVER_REFUSALS } = await import('@/screens/workshop-fleet/shared')

const request = (over: Record<string, unknown> = {}) => ({
  id: 'req-1',
  code: 'FSR-0001',
  workshopOrgId: 'org-1',
  workshopName: '',
  partnerOrgId: 'par-1',
  partnerName: 'Riyadh Logistics Co.',
  serviceKind: 'maintenance',
  logistics: 'driver',
  vehicles: [{ fleetVehicleId: 'v-1', plate: 'ABC 1234', vin: null, makeModel: 'Toyota Hilux', odometerKm: 84_000 }],
  preferredAt: '2026-11-20T07:00:00.000Z',
  notes: 'Oil and filters',
  budgetHalalas: 150_000,
  requesterName: 'Sara',
  status: 'submitted',
  responseNote: null,
  respondedAt: null,
  createdAt: '2026-11-10T08:00:00.000Z',
  ...over,
})

const account = { id: 'acc-1', partnerOrgId: 'par-1', partnerName: 'Riyadh Logistics Co.', fleetId: 'flt-1', fleetName: 'Riyadh fleet', customerId: 'cus-1', customerName: 'Riyadh Logistics Co.' }

const approval = (over: Record<string, unknown> = {}) => ({
  id: 'apr-1',
  estimateId: 'est-1',
  estimateCode: 'EST-0001',
  partnerOrgId: 'par-1',
  partnerName: 'Riyadh Logistics Co.',
  totalHalalas: 450_000,
  status: 'approved',
  decidedAt: '2026-11-11T09:00:00.000Z',
  decidedByName: 'Fleet Manager',
  decisionNote: 'Within the quarter budget',
  ...over,
})

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset()
  api.accounts.mockResolvedValue([account])
  api.partnerLinks.mockResolvedValue([
    { id: 'l-1', partnerOrgId: 'par-1', partnerName: 'Riyadh Logistics Co.', partnerKind: 'fleet', status: 'active' },
    { id: 'l-2', partnerOrgId: 'par-2', partnerName: 'Parts Co.', partnerKind: 'supplier', status: 'active' },
  ])
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

describe('fleet service requests', () => {
  it('accepts with a slot and a note, then opens the booking form for the tied customer', async () => {
    api.requests.mockResolvedValue([request()])
    api.respond.mockResolvedValue({ id: 'req-1', status: 'accepted' })
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Proposed slot (optional)'), { target: { value: '2026-11-21T10:30' } })
    fireEvent.change(within(dialog).getByLabelText('Note to the fleet (optional)'), { target: { value: 'Bay 2' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Accept' }))
    await waitFor(() => expect(api.respond).toHaveBeenCalledTimes(1))
    const [id, body] = api.respond.mock.calls[0]
    expect(id).toBe('req-1')
    expect(body.decision).toBe('accept')
    expect(body.note).toMatch(/^Proposed slot: .*Bay 2$/)
    expect(await screen.findByText('booking:Riyadh Logistics Co.:cus-1:ABC 1234:2026-11-21')).toBeInTheDocument()
  })

  it('refuses to decline without a reason and sends nothing', async () => {
    api.requests.mockResolvedValue([request()])
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Decline' }))
    expect(await screen.findByText('Say why you are declining the request.')).toBeInTheDocument()
    expect(api.respond).not.toHaveBeenCalled()
  })

  it('declines with the reason and shows the server wording when it was already answered', async () => {
    api.requests.mockResolvedValue([request()])
    api.respond.mockRejectedValue(new RepositoryError('conflict', 'This request has already been answered or withdrawn.', { status: 409 }))
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Why are you declining?'), { target: { value: 'No bay free that week' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(api.respond).toHaveBeenCalledWith('req-1', { decision: 'decline', note: 'No bay free that week' }))
    expect(await within(dialog).findByText('This request has already been answered or withdrawn.')).toBeInTheDocument()
  })

  it('offers booking again on an accepted request and says when no account is tied', async () => {
    api.requests.mockResolvedValue([request({ status: 'accepted', responseNote: 'Bay 2' })])
    api.accounts.mockResolvedValue([])
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('radio', { name: 'Answered' }))
    expect(await screen.findByRole('button', { name: 'Book the visit' })).toBeInTheDocument()
    expect(screen.getByText(/booking will not name a customer/)).toBeInTheDocument()
  })

  it('shows an empty state when nothing is waiting', async () => {
    api.requests.mockResolvedValue([])
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    expect(await screen.findByText('No request is waiting')).toBeInTheDocument()
  })

  it('says the user is offline and offers a retry', async () => {
    api.requests.mockRejectedValueOnce(new RepositoryError('network', 'down', { status: 0 })).mockResolvedValueOnce([])
    renderWithProviders(<FleetRequests />, { role: 'owner' })
    expect(await screen.findByText('You are offline')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('No request is waiting')).toBeInTheDocument()
  })

  it('does not call the server for a role without fleet partner access', async () => {
    renderWithProviders(<FleetRequests />, { role: 'technician' })
    expect(await screen.findByText('Your role cannot open this')).toBeInTheDocument()
    expect(api.requests).not.toHaveBeenCalled()
  })

  it('renders in Arabic', async () => {
    api.requests.mockResolvedValue([request()])
    renderWithProviders(<FleetRequests />, { role: 'owner', language: 'ar' })
    expect(await screen.findByRole('button', { name: arabic('Accept') })).toBeInTheDocument()
    expect(screen.getAllByText(arabic('Waiting for you')).length).toBeGreaterThan(0)
  })
})

describe('fleet estimate approvals', () => {
  it('lists the fleet decision with its reason and says the estimate is unchanged', async () => {
    api.approvals.mockResolvedValue([approval()])
    renderWithProviders(<FleetApprovals />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('radio', { name: 'Decided' }))
    expect(await screen.findByText('Approved by the fleet')).toBeInTheDocument()
    expect(screen.getByText(/Within the quarter budget/)).toBeInTheDocument()
    expect(screen.getByText(/does not change your estimate/)).toBeInTheDocument()
  })

  it('shows an empty state with the way forward', async () => {
    api.approvals.mockResolvedValue([])
    renderWithProviders(<FleetApprovals />, { role: 'owner' })
    expect(await screen.findByText('No fleet has decided yet')).toBeInTheDocument()
  })
})

describe('the fleet part of an estimate', () => {
  const estimate = { id: 'EST-0001', _id: 'est-1', status: 'sent', cust: 'Riyadh Logistics Co.', totalHalalas: 450_000 }

  it('sends a sent estimate to the fleet tied to its customer', async () => {
    api.approvals.mockResolvedValue([])
    api.sendEstimate.mockResolvedValue({ id: 'apr-9', estimateId: 'est-1', totalHalalas: 450_000, status: 'pending' })
    renderWithProviders(<FleetEstimateApproval estimate={estimate} />, { role: 'owner' })
    fireEvent.change(await screen.findByLabelText('Send to fleet'), { target: { value: 'par-1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }))
    await waitFor(() => expect(api.sendEstimate).toHaveBeenCalledWith({ estimateId: 'est-1', partnerOrgId: 'par-1', note: undefined }))
  })

  it('shows what the fleet decided without offering to apply it, and flags a changed total', async () => {
    api.approvals.mockResolvedValue([approval({ status: 'declined', decisionNote: 'Over budget' })])
    renderWithProviders(<FleetEstimateApproval estimate={{ ...estimate, totalHalalas: 500_000 }} />, { role: 'owner' })
    expect(await screen.findByText('Declined by the fleet')).toBeInTheDocument()
    expect(screen.getByText(/Over budget/)).toBeInTheDocument()
    expect(screen.getByText(/Your estimate is unchanged until you approve or decline it here/)).toBeInTheDocument()
    expect(screen.getByText(/total has changed since it was sent/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Approve/ })).toBeNull()
  })

  it('does not offer to send an estimate that has not gone to the customer', async () => {
    api.approvals.mockResolvedValue([])
    renderWithProviders(<FleetEstimateApproval estimate={{ ...estimate, status: 'draft' }} />, { role: 'owner' })
    expect(await screen.findByText(/Only an estimate that has been sent to the customer/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send for approval' })).toBeNull()
  })

  it('points to the account tie when the customer has none', async () => {
    api.approvals.mockResolvedValue([])
    api.accounts.mockResolvedValue([])
    renderWithProviders(<FleetEstimateApproval estimate={estimate} />, { role: 'owner' })
    expect(await screen.findByText(/not tied to a fleet partner/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tie an account' })).toBeInTheDocument()
  })

  it('says so when the decision cannot be loaded', async () => {
    api.approvals.mockRejectedValue(new RepositoryError('network', 'down', { status: 0 }))
    renderWithProviders(<FleetEstimateApproval estimate={estimate} />, { role: 'owner' })
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument()
  })
})

describe('fleet accounts', () => {
  it('lists the ties', async () => {
    renderWithProviders(<FleetAccounts />, { role: 'owner' })
    expect(await screen.findByText('Riyadh fleet')).toBeInTheDocument()
  })

  it('ties the customer account of a fleet record to a linked fleet partner', async () => {
    api.accounts.mockResolvedValue([])
    api.tieAccount.mockResolvedValue({ id: 'acc-2', partnerOrgId: 'par-1', fleetId: 'flt-1', customerId: 'cus-1' })
    renderWithProviders(<FleetAccounts />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Tie an account' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: 'Riyadh Logistics Co.', selected: false })
    expect(within(dialog).queryByRole('option', { name: 'Parts Co.' })).toBeNull()
    fireEvent.change(within(dialog).getByLabelText('Fleet partner'), { target: { value: 'par-1' } })
    fireEvent.change(within(dialog).getByLabelText('Fleet record'), { target: { value: 'flt-1' } })
    fireEvent.change(within(dialog).getByLabelText('Customer account'), { target: { value: 'cus-1' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tie account' }))
    await waitFor(() => expect(api.tieAccount).toHaveBeenCalledWith({ partnerOrgId: 'par-1', fleetId: 'flt-1', customerId: 'cus-1' }))
  })

  it('cannot tie a customer that is not on a fleet record', async () => {
    renderWithProviders(<FleetAccountPanel customerId="cus-2" />, { role: 'owner' })
    fireEvent.click(await screen.findByRole('button', { name: 'Tie to a fleet partner' }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText(/not on a fleet record/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Tie account' })).toBeDisabled()
  })

  it('shows the fleet the customer account is tied to on the customer screen panel', async () => {
    renderWithProviders(<FleetAccountPanel customerId="cus-1" />, { role: 'owner' })
    expect(await screen.findByText('Riyadh fleet')).toBeInTheDocument()
  })

  it('does not read fleet ties for a role without partner link access', async () => {
    renderWithProviders(<FleetAccountPanel customerId="cus-1" />, { role: 'technician' })
    expect(await screen.findByText('Your role cannot see fleet partners.')).toBeInTheDocument()
    expect(api.accounts).not.toHaveBeenCalled()
  })
})

describe('refusals the server words in English', () => {
  it('have an Arabic translation each, so an Arabic user is not shown English', () => {
    for (const refusal of FLEET_SERVER_REFUSALS) expect(arabic(refusal), refusal).not.toBe(refusal)
  })
})
