import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { FleetAccount } from '@contract'
import { renderWithProviders } from '../helpers/render'
import { FleetContract } from '@/screens/registry/FleetContract'

/** The fleet account against a server (BOARD-057): the page draws `GET
 *  /fleets/:id/account` as it came, and each change sends what the server
 *  takes. The rules themselves are pinned in `server/tests/fleet-account.test.ts`. */

/** `useMediaQuery` asks for a max-width on phones; nothing matches on a desk. */
function mockViewport(kind: 'desktop' | 'mobile') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: kind === 'mobile' && query.includes('max-width'),
    media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }))
}

const WALEED = '01HQ8ZK3M4N5P6R7S8T9V0CUS1'
const SALEM = '01HQ8ZK3M4N5P6R7S8T9V0CUS2'

const { FLEET, ...h } = vi.hoisted(() => ({
  FLEET: '01HQ8ZK3M4N5P6R7S8T9V0FLT0',
  api: {
    account: vi.fn(), setTerms: vi.fn(), addCustomer: vi.fn(), removeCustomer: vi.fn(),
    sendStatement: vi.fn(), settings: vi.fn(), changeSettings: vi.fn(),
  },
}))

vi.mock('@/data/repository/apis-fleet-account', () => ({ fleetAccountApi: h.api }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows: Record<string, Record<string, unknown>[]> = {
    fleets: [{ _id: FLEET, _version: 1, name: 'Elite Cars', vehicles: 99, active: 98, contract: 'active', contactPhone: '+966500000009' }],
    customers: [{ _id: '01HQ8ZK3M4N5P6R7S8T9V0CUS3', name: 'Huda', phone: '+966500000003' }],
  }
  return {
    ...actual,
    isLive: false,
    vehicleCostApi: null,
    repository: new Proxy({}, {
      get: (_t, key: string) => ({
        async list() {
          const found = rows[key] ?? []
          return { rows: found, page: { page: 1, pageSize: 25, total: found.length, totalPages: 1 } }
        },
        async get(id: string) {
          return (rows[key] ?? []).find((row) => row._id === id)
        },
      }),
    }),
  }
})

const account = (over: Partial<FleetAccount> = {}): FleetAccount => ({
  fleetId: FLEET,
  terms: { labourRateHalalas: 13_500, partsDiscountBps: 800, paymentDays: null, creditLimitHalalas: 5_000_000 },
  members: [
    { customerId: WALEED, name: 'Waleed', phone: '+966500000001', manager: true, hasLogin: true, language: 'en' },
    { customerId: SALEM, name: 'Salem', phone: '+966500000002', manager: false, hasLogin: false, language: null },
  ],
  managersElsewhere: 0,
  branchOnly: false,
  vehicles: {
    total: 14,
    inShop: 3,
    awaitingFleet: 1,
    cities: [{ city: 'Riyadh', vehicles: 11 }, { city: 'Jeddah', vehicles: 3 }],
    rows: Array.from({ length: 14 }, (_, i) => ({
      vehicleId: `V${i}`, plate: `ABC ${1000 + i}`, makeModel: 'Toyota Camry', year: 2023, ownerName: 'Salem', mileageKm: 1, city: 'Riyadh',
      state: i === 0 ? 'awaiting_approval' as const : null, serviceDue: i === 1,
    })),
  },
  budget: { monthlyBudgetHalalas: 3_000_000, spentHalalas: 1_330_550, pendingHalalas: 0, committedHalalas: 1_330_550, remainingHalalas: 1_669_450, overBudget: false },
  statement: { totalHalalas: 1_842_000, overdueHalalas: 500_000, overdueDays: 8, invoices: 3, creditUsedBps: 3_684, sentAt: null },
  ...over,
})
const settings = { fleetId: FLEET, monthlyBudgetHalalas: 3_000_000, autoApprovalLimitHalalas: 150_000, managerCustomerIds: [WALEED] }

async function open(role: 'owner' | 'accountant' = 'owner') {
  renderWithProviders(<FleetContract />, { route: `/fleet-contract?id=${FLEET}`, role })
  await screen.findByRole('list', { name: 'Fleet vehicles' })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockViewport('desktop')
  h.api.account.mockResolvedValue(account())
  h.api.settings.mockResolvedValue(settings)
  h.api.changeSettings.mockResolvedValue(settings)
  h.api.setTerms.mockResolvedValue(account())
  h.api.removeCustomer.mockResolvedValue(account())
  h.api.addCustomer.mockResolvedValue(account())
  h.api.sendStatement.mockResolvedValue({ sentAt: new Date().toISOString(), managers: 1 })
})

describe('the fleet account on a server', () => {
  it('shows the server’s counts, not the counts stored on the fleet row', async () => {
    await open()
    const summary = screen.getByRole('region', { name: 'Summary' })
    expect(summary).toHaveTextContent('14')
    expect(summary).toHaveTextContent('11 Riyadh · 3 Jeddah')
    expect(summary).toHaveTextContent('Waiting for the fleet: 1')
    expect(summary).toHaveTextContent('13,305.50 SAR')
    expect(summary).toHaveTextContent('44%')
    expect(summary).not.toHaveTextContent('99')
  })

  it('lists eight vehicles first and all of them on request', async () => {
    await open()
    const list = screen.getByRole('list', { name: 'Fleet vehicles' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(8)
    expect(screen.getByText('8 of 14')).toBeInTheDocument()
    expect(within(list).getByText('Waiting for the fleet’s approval')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(14)
  })

  it('sends the statement in the app, and prepares it for WhatsApp in the manager’s language', async () => {
    await open()
    const balance = screen.getByLabelText('Balance due')
    expect(balance).toHaveTextContent('18,420.00 SAR')
    expect(balance).toHaveTextContent('Days overdue: 8')
    const href = within(balance).getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')!
    expect(href).toMatch(/^https:\/\/wa\.me\/966500000001\?text=/)
    expect(decodeURIComponent(href)).toContain('Elite Cars owes 18,420 SAR')
    fireEvent.click(within(balance).getByRole('button', { name: 'Send statement' }))
    await waitFor(() => expect(h.api.sendStatement).toHaveBeenCalledWith(FLEET))
    expect(await screen.findByText('Managers told in the app: 1')).toBeInTheDocument()
  })

  it('will not send it again within the hour, or to nobody', async () => {
    h.api.account.mockResolvedValue(account({ statement: { ...account().statement!, sentAt: new Date().toISOString() } }))
    await open()
    expect(screen.getByRole('button', { name: 'Statement sent' })).toBeDisabled()
  })

  it('says why it cannot be sent when no manager can sign in', async () => {
    h.api.account.mockResolvedValue(account({ members: [{ ...account().members[0]!, hasLogin: false, phone: null }] }))
    await open()
    expect(screen.getByRole('button', { name: 'Send statement' })).toBeDisabled()
    expect(screen.getByText('To send it in the app, choose a manager who can sign in.')).toBeInTheDocument()
    // The fleet's contact on the contract still has a number.
    expect(screen.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')).toContain('966500000009')
  })

  it('saves a chosen limit with the budget, and refuses a figure it cannot read', async () => {
    await open()
    const limits = await screen.findByRole('radiogroup', { name: 'Auto-approve up to' })
    expect(within(limits).getByRole('radio', { name: '1,500.00 SAR' })).toBeChecked()
    const panel = limits.parentElement!
    expect(within(panel).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.click(within(limits).getByRole('radio', { name: 'Other amount' }))
    const other = within(panel).getByRole('textbox', { name: /Other amount/ })
    fireEvent.change(other, { target: { value: 'a lot' } })
    expect(within(panel).getByText('Enter an amount, such as 135 or 135.50.')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(other, { target: { value: '3,250.50' } })
    fireEvent.change(within(panel).getByRole('textbox', { name: /Monthly budget/ }), { target: { value: '' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(h.api.changeSettings).toHaveBeenCalled())
    expect(h.api.changeSettings).toHaveBeenCalledWith(FLEET, { autoApprovalLimitHalalas: 325_050, monthlyBudgetHalalas: null })
  })

  it('sends the limit alone when the budget was not touched', async () => {
    await open()
    const limits = await screen.findByRole('radiogroup', { name: 'Auto-approve up to' })
    fireEvent.click(within(limits).getByRole('radio', { name: 'Ask every time' }))
    fireEvent.click(within(limits.parentElement!).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(h.api.changeSettings).toHaveBeenCalledWith(FLEET, { autoApprovalLimitHalalas: null }))
  })

  it('makes a manager without dropping the ones the server holds', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Make Salem a fleet manager' }))
    await waitFor(() => expect(h.api.changeSettings).toHaveBeenCalled())
    expect(h.api.changeSettings).toHaveBeenCalledWith(FLEET, { manager: { customerId: SALEM, manages: true } })
  })

  it('asks before taking a customer off, and adds the one picked', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Take Salem off the fleet' }))
    const dialog = await screen.findByRole('dialog')
    expect(h.api.removeCustomer).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Take off the fleet' }))
    await waitFor(() => expect(h.api.removeCustomer).toHaveBeenCalledWith(FLEET, SALEM))

    await screen.findByRole('option', { name: /Huda/ })
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose a customer' }), { target: { value: '01HQ8ZK3M4N5P6R7S8T9V0CUS3' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add to the fleet' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Add to the fleet' }))
    await waitFor(() => expect(h.api.addCustomer).toHaveBeenCalledWith(FLEET, '01HQ8ZK3M4N5P6R7S8T9V0CUS3'))
  })

  it('shows the agreed terms and saves an emptied one as not agreed', async () => {
    await open()
    expect(screen.getByText('135.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('8%')).toBeInTheDocument()
    expect(screen.getByText('Used: 37%')).toBeInTheDocument()
    expect(screen.getByText('Not agreed')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit agreed terms' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/Labour rate per hour/), { target: { value: '' } })
    fireEvent.change(within(dialog).getByLabelText(/Days to pay/), { target: { value: '30' } })
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Save' })[0]!)
    await waitFor(() =>
      expect(h.api.setTerms).toHaveBeenCalledWith(FLEET, {
        labourRateHalalas: null, partsDiscountBps: 800, paymentDays: 30, creditLimitHalalas: 5_000_000,
      }),
    )
  })

  it('gives a role that may only look nothing to press', async () => {
    h.api.account.mockResolvedValue(account({ branchOnly: true, managersElsewhere: 2 }))
    await open('accountant')
    expect(screen.queryByRole('button', { name: 'Send statement' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit agreed terms' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /off the fleet/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    expect(screen.getByText('Managers at other branches: 2')).toBeInTheDocument()
    expect(screen.getByText(/The balance and the budget cover the whole fleet/)).toBeInTheDocument()
  })

  it('names what a role may not read instead of showing a zero', async () => {
    h.api.account.mockResolvedValue(account({ statement: null, budget: null, vehicles: null }))
    renderWithProviders(<FleetContract />, { route: `/fleet-contract?id=${FLEET}`, role: 'owner' })
    const summary = await screen.findByRole('region', { name: 'Summary' })
    expect(within(summary).getAllByText('Hidden for your role')).toHaveLength(3)
    expect(screen.getByLabelText('Balance due')).toHaveTextContent('Your role cannot see this fleet’s spending.')
  })

  it('draws the same panels on a phone', async () => {
    mockViewport('mobile')
    await open()
    expect(screen.getByRole('heading', { level: 1, name: 'Elite Cars' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Customers on this fleet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Plan maintenance' })).toHaveAttribute('href', `/fleet-plan?id=${FLEET}`)
  })
})
