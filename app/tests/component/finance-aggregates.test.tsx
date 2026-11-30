import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FinanceTotalsApi, WarrantySummaryView } from '@/data/repository/apis-finance'
import { repository, seedFixtureRows, type Collection, type CollectionKey } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The finance aggregates' screen halves (F-165 · F-169): the expense board
 *  reads its counts from the server summary and reaches the named
 *  approve/pay lifecycle routes; the warranty board reads server-derived
 *  status totals and carries Claim/Edit onto the phone card. A role that
 *  holds no grant sees no action, and a state the server would refuse
 *  renders no button either. */
const state = vi.hoisted(() => ({
  api: null as FinanceTotalsApi | null,
  approve: vi.fn(),
  pay: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => {
  const actual = await original<typeof import('@/data/repository')>()
  return {
    ...actual,
    get financeTotalsApi() {
      return state.api
    },
  }
})

const { ExpensesManagement } = await import('@/screens/accounting/ExpensesManagement')
const { WarrantyManagement } = await import('@/screens/accounting/WarrantyManagement')

function liveApi(overrides: Partial<FinanceTotalsApi> = {}): FinanceTotalsApi {
  return {
    bankAccounts: vi.fn(),
    expenses: vi.fn().mockResolvedValue({
      total: 31, pending: 25, approved: 3, paid: 2, rejected: 1, categoryCount: 2,
      categories: [
        { category: 'Parts', count: 30 },
        { category: '', count: 1 },
      ],
    }),
    warranties: vi.fn().mockResolvedValue({
      total: 5, active: 2, expiring: 1, claimed: 1, expired: 2, windowDays: 90, asOf: '2026-11-19',
    } as WarrantySummaryView),
    approveExpense: state.approve,
    payExpense: state.pay,
    ...overrides,
  }
}

beforeEach(() => {
  setViewportWidth(1280)
  state.api = null
  state.approve.mockReset().mockResolvedValue({})
  state.pay.mockReset().mockResolvedValue({})
})

/** The warranty fixture collection ships empty; seed rows the screen can
 *  list, the way the fixture-write tests arrange theirs. */
function seedWarranty(patch: Record<string, unknown>): void {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).equipmentWarranties,
    [patch],
  )
}

describe('ExpensesManagement (live aggregate)', () => {
  it('takes its board counts from the server summary, not the page of rows', async () => {
    state.api = liveApi()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    expect(await screen.findByText('31')).toBeInTheDocument()
    expect(screen.getByText('records on the server')).toBeInTheDocument()
    // The fixture page holds five rows; the server's whole-scope count is 31.
    expect(screen.queryByText('5')).not.toBeInTheDocument()
  })

  it('offers approve on a pending claim and pay on an approved one, calling the named routes', async () => {
    state.api = liveApi()
    const user = userEvent.setup()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    const approve = await screen.findByRole('button', { name: /approve/i })
    await user.click(approve)
    expect(state.approve).toHaveBeenCalledTimes(1)

    const pay = (await screen.findAllByRole('button', { name: /^pay$/i }))[0]
    await user.click(pay)
    expect(state.pay).toHaveBeenCalledTimes(1)
  })

  it('shows no lifecycle action for a role that holds no grant', async () => {
    state.api = liveApi()
    renderWithProviders(<ExpensesManagement />, { role: 'frontdesk' })

    await screen.findByText('31')
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^pay$/i })).not.toBeInTheDocument()
  })

  it('reports a refused transition through the error toast, not a silent drop', async () => {
    state.api = liveApi()
    state.approve.mockRejectedValue(new Error('This expense is already approved.'))
    const user = userEvent.setup()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    const approve = await screen.findByRole('button', { name: /approve/i })
    await user.click(approve)
    expect(await screen.findByText(/already approved/i)).toBeInTheDocument()
  })
})

describe('WarrantyManagement (live aggregate)', () => {
  beforeEach(() => {
    seedWarranty({
      _id: '01JWRRRSUMMARYFIXTURE001X',
      id: 'WRN-9001',
      warrantyNumber: 'WRN-9001',
      itemName: 'Hydraulic Lift',
      provider: 'LiftMaster Co',
      coverage: 'full',
      start: '2026-01-01',
      end: '2028-01-01',
      status: 'active',
      claimedAt: null,
      claimNotes: null,
      notes: null,
    })
    seedWarranty({
      _id: '01JWRRRSUMMARYFIXTURE002X',
      id: 'WRN-9002',
      warrantyNumber: 'WRN-9002',
      itemName: 'Paint Booth',
      provider: 'BoothWorks',
      coverage: 'limited',
      start: '2025-01-01',
      end: '2026-01-01',
      status: 'claimed',
      claimedAt: '2026-02-01T10:00:00.000Z',
      claimNotes: 'Pump seal',
      notes: null,
    })
  })

  it('derives its board from the server summary: statuses by coverage end, not by page', async () => {
    state.api = liveApi()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    // Two rows are on screen; the KPI tiles carry the server's whole-scope
    // numbers (total 5), which the fixture rows could never produce.
    expect(await screen.findByText('Hydraulic Lift')).toBeInTheDocument()
    const tiles = await screen.findAllByText('5')
    expect(tiles.length).toBeGreaterThan(0)
    expect(screen.getByText('Warranty claims filed')).toBeInTheDocument()
  })

  it('refetches the server totals after a warranty write, not only after Claim', async () => {
    const api = liveApi()
    state.api = api
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    await screen.findAllByText('Hydraulic Lift')
    expect(api.warranties).toHaveBeenCalledTimes(1)
    // Any write to the collection invalidates the `equipmentWarranties`
    // prefix, which the summary query sits under.
    await user.click(screen.getAllByRole('button', { name: /Mark as Claimed/ })[0]!)
    await vi.waitFor(() => expect(api.warranties).toHaveBeenCalledTimes(2))
  })

  it('carries Claim and Edit onto the phone card, labelled bilingually', async () => {
    setViewportWidth(390)
    state.api = liveApi()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    const claim = await screen.findAllByRole('button', { name: /تسجيل المطالبة/ })
    expect(claim.length).toBeGreaterThan(0)
    const edit = screen.getAllByRole('button', { name: /تعديل/ })
    expect(edit.length).toBeGreaterThan(0)
  })
})
