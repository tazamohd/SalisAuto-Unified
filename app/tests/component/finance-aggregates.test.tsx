import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { FinanceTotalsApi, WarrantySummaryView } from '@/data/repository/apis-finance'
import { RepositoryError, repository, type Collection, type CollectionKey } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { acceptFixtureWrites } from '../helpers/fixture-writes'
import { arabic, renderWithProviders } from '../helpers/render'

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
 *  list, the way the fixture-write tests arrange theirs. Returns the row as
 *  stored, `_id` included, so a test can follow a write to exactly that row. */
function seedWarranty(patch: Record<string, unknown>): Record<string, unknown> {
  const [row] = seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).equipmentWarranties,
    [patch],
  )
  return row!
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

  it('offers the owner Add Expense and Approve, but not Pay', async () => {
    /* The owner's own grant on `expenses` is `vcax`: it records an expense and
     * it approves one, and it does not operate — paying is the accountant's.
     * The gate is the `expenses` module and not `accounting`, so the owner is
     * offered the button even though it holds no `c` on `accounting`. */
    state.api = liveApi()
    renderWithProviders(<ExpensesManagement />, { role: 'owner' })

    await screen.findByText('31')
    expect(screen.getByRole('button', { name: /add expense/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument()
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

/** The expense lifecycle the server owns (F-165 · BLK-013).
 *
 *  A claim is a pending row until an accountant approves it and then pays
 *  it; each step is a named server operation, and the row the screen draws
 *  is the row the server now holds. This suite walks that chain and pins the
 *  two properties that make it safe: a refused step changes nothing, and a
 *  paid claim offers no payment action again. */
describe('ExpensesManagement — the lifecycle the server owns', () => {
  const PENDING = {
    id: 'EXP-9001',
    date: '2026-11-20',
    category: 'Parts',
    vendor: 'Jarir Bookstore',
    amount: '450.00',
    status: 'pending',
  }
  const APPROVED = { ...PENDING, status: 'approved' }
  const PAID = { ...PENDING, status: 'paid' }

  /** What the server holds for this claim, as the screen's next read sees it. */
  let held: 'pending' | 'approved' | 'paid' = 'pending'

  beforeEach(() => {
    setViewportWidth(1280)
    state.api = liveApi()
    held = 'pending'
    vi.spyOn(repository.expenses, 'list').mockImplementation(async () => {
      const row = held === 'pending' ? PENDING : held === 'approved' ? APPROVED : PAID
      return {
        rows: [row],
        page: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
      } as never
    })
    state.approve.mockImplementation(async () => {
      held = 'approved'
    })
    state.pay.mockImplementation(async () => {
      held = 'paid'
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('approves a pending claim, then pays the approved one — once', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /^approve$/i }))
    expect(state.approve).toHaveBeenCalledTimes(1)
    expect(state.approve).toHaveBeenCalledWith('EXP-9001')

    const pay = await screen.findByRole('button', { name: /^pay$/i })
    await user.click(pay)
    expect(state.pay).toHaveBeenCalledTimes(1)
    expect(state.pay).toHaveBeenCalledWith('EXP-9001')

    /* Paid: the server's own row is what the screen draws, and it offers no
     * second payment for the same claim. */
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^pay$/i })).not.toBeInTheDocument(),
    )
    expect(state.pay).toHaveBeenCalledTimes(1)
  })

  it('reports a refused step in the server\'s words and leaves the claim where it was', async () => {
    state.pay.mockRejectedValue(
      new RepositoryError('forbidden', 'This expense is not approved.'),
    )
    const user = userEvent.setup()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    await user.click(await screen.findByRole('button', { name: /^approve$/i }))
    await user.click(await screen.findByRole('button', { name: /^pay$/i }))

    expect(await screen.findByText('This expense is not approved.')).toBeInTheDocument()
    /* The claim is still approved, so it can still be paid — and was not. */
    expect(state.pay).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: /^pay$/i })).toBeInTheDocument()
  })

  it('keeps the board\'s counts on the server\'s whole-scope summary', async () => {
    renderWithProviders(<ExpensesManagement />, { role: 'accountant' })

    /* The page holds one row; the server counted 31 over the caller's whole
     * scope, and that is the figure the board shows. */
    expect(await screen.findByText('31')).toBeInTheDocument()
    expect(screen.getByText('records on the server')).toBeInTheDocument()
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

  it('reads the board again once an edit is saved, so the tiles follow the write', async () => {
    acceptFixtureWrites('equipmentWarranties')
    const warranties = vi.fn().mockResolvedValue({
      total: 5, active: 2, expiring: 1, claimed: 1, expired: 2, windowDays: 90, asOf: '2026-11-19',
    } as WarrantySummaryView)
    state.api = liveApi({ warranties })
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    expect((await screen.findAllByText('Hydraulic Lift')).length).toBeGreaterThan(0)
    await waitFor(() => expect(warranties).toHaveBeenCalled())
    const before = warranties.mock.calls.length

    await user.click(screen.getAllByRole('button', { name: /Edit/ })[0]!)
    await user.click(await screen.findByRole('button', { name: 'Save Changes' }))

    /* The edit's own refresh, not a refocus or a timer, is what re-reads it. */
    await waitFor(() => expect(warranties.mock.calls.length).toBeGreaterThan(before))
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

/** The warranty board's actions on the phone card (F-169). Each case seeds
 *  rows of its own, under names no other case uses, and removes them again:
 *  the fixture store is shared by the whole file, and a case has to be able
 *  to name the one card it acts on. */
describe('WarrantyManagement (phone card actions)', () => {
  const CLAIM = 'تسجيل المطالبة'
  const EDIT = 'تعديل'
  const seeded: Record<string, unknown>[] = []

  /** An active warranty, unless the patch says otherwise. */
  const warranty = (patch: Record<string, unknown>) => ({
    id: patch.warrantyNumber,
    provider: 'LiftMaster Co',
    coverage: 'full',
    start: '2026-01-01',
    end: '2028-01-01',
    status: 'active',
    claimedAt: null,
    claimNotes: null,
    notes: null,
    ...patch,
  })

  const seed = (patch: Record<string, unknown>) => {
    const row = seedWarranty(warranty(patch))
    seeded.push(row)
    return row
  }

  /** The phone card listing `item`, once the list has rendered. */
  const cardOf = async (item: string) => {
    const card = (await screen.findByText(item)).closest('.flex-col')
    if (!(card instanceof HTMLElement)) throw new Error(`expected a phone card listing ${item}`)
    return card
  }

  /** The figure a tile shows, found by the tile's label. */
  const tileValue = (label: string) =>
    within(screen.getByRole('group', { name: label })).getByText(/^\d+$/).textContent

  beforeEach(() => {
    setViewportWidth(390)
    state.api = liveApi()
  })

  afterEach(() => {
    removeFixtureRows(repository.equipmentWarranties, (row) => seeded.some((own) => own._id === row._id))
    seeded.length = 0
  })

  it('carries the same two names onto the card in English', async () => {
    seed({ warrantyNumber: 'WRN-9701', itemName: 'Nitrogen Tank' })
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    const card = await cardOf('Nitrogen Tank')
    expect(await within(card).findByRole('button', { name: 'Mark as Claimed' })).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('claims the warranty whose card was tapped, not the first one that is eligible', async () => {
    const tank = seed({ warrantyNumber: 'WRN-9101', itemName: 'Nitrogen Tank' })
    const wrench = seed({ warrantyNumber: 'WRN-9102', itemName: 'Torque Wrench Set' })
    // The fixture refusal stands where the server stands; what matters here
    // is what the screen sent, and for which row.
    const update = vi.spyOn(repository.equipmentWarranties, 'update')
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    await user.click(within(await cardOf('Torque Wrench Set')).getByRole('button', { name: CLAIM }))
    await screen.findByText(arabic('Could not update warranty'))

    expect(update).toHaveBeenCalledTimes(1)
    expect(update.mock.calls[0]?.[0]).toBe(wrench._id)
    expect(update.mock.calls[0]?.[0]).not.toBe(tank._id)
    expect(update.mock.calls[0]?.[1]).toEqual({ status: 'claimed' })
  })

  it('opens Edit on the warranty whose card it is on', async () => {
    seed({ warrantyNumber: 'WRN-9601', itemName: 'Nitrogen Tank' })
    seed({ warrantyNumber: 'WRN-9602', itemName: 'Torque Wrench Set' })
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    await user.click(within(await cardOf('Torque Wrench Set')).getByRole('button', { name: EDIT }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByDisplayValue('Torque Wrench Set')).toBeInTheDocument()
    expect(within(dialog).queryByDisplayValue('Nitrogen Tank')).toBeNull()
  })

  it('shows the status the server still holds while a claim is in flight', async () => {
    seed({ warrantyNumber: 'WRN-9201', itemName: 'Nitrogen Tank' })
    let answer: ((reason: Error) => void) | undefined
    vi.spyOn(repository.equipmentWarranties, 'update').mockImplementation(
      () => new Promise((_, reject) => { answer = reject }),
    )
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    const card = await cardOf('Nitrogen Tank')
    await user.click(within(card).getByRole('button', { name: CLAIM }))

    // Only the button says work is under way; the card does not read as claimed.
    expect(within(card).getByRole('button', { name: arabic('Updating...') })).toHaveAttribute('aria-busy', 'true')
    expect(within(card).getByText(arabic('Active'))).toBeInTheDocument()
    expect(within(card).queryByText(arabic('Claimed'))).toBeNull()
    expect(within(card).getByRole('button', { name: EDIT })).toBeDisabled()

    // Settle the write so nothing is left in flight behind the case.
    answer?.(new RepositoryError('network', 'Connection lost.'))
    await screen.findByText(arabic('Could not update warranty'))
  })

  it('keeps a refused claim at its original status, says why in Arabic, and offers the claim again', async () => {
    seed({ warrantyNumber: 'WRN-9202', itemName: 'Nitrogen Tank' })
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    const card = await cardOf('Nitrogen Tank')
    await waitFor(() => expect(tileValue(arabic('Claimed'))).toBe('1'))
    await user.click(within(card).getByRole('button', { name: CLAIM }))

    // The refusal is the fixture build's own, and it is bilingual.
    expect(await screen.findByText(arabic('Could not update warranty'))).toBeInTheDocument()
    expect(screen.getByText(/تعرض هذه النسخة بيانات تجريبية/)).toBeInTheDocument()
    expect(within(card).getByText(arabic('Active'))).toBeInTheDocument()
    expect(within(card).queryByText(arabic('Claimed'))).toBeNull()
    expect(within(card).getByRole('button', { name: CLAIM })).toBeEnabled()
    expect(screen.queryByText(arabic('Warranty marked as claimed'))).toBeNull()
    // A settled write re-reads the board whatever the outcome, and the
    // server's figure is unchanged.
    await waitFor(() => expect(state.api!.warranties).toHaveBeenCalledTimes(2))
    expect(tileValue(arabic('Claimed'))).toBe('1')
  })

  it('re-reads the row and the summary once the server accepts a claim', async () => {
    seed({ warrantyNumber: 'WRN-9301', itemName: 'Nitrogen Tank' })
    const serverSummary = {
      total: 5, active: 2, expiring: 1, claimed: 1, expired: 2, windowDays: 90, asOf: '2026-11-19',
    } as WarrantySummaryView
    const warranties = vi.fn()
      .mockResolvedValueOnce(serverSummary)
      .mockResolvedValueOnce({ ...serverSummary, active: 1, claimed: 2 })
    state.api = liveApi({ warranties })
    acceptFixtureWrites('equipmentWarranties')
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    await waitFor(() => expect(tileValue(arabic('Claimed'))).toBe('1'))
    const card = await cardOf('Nitrogen Tank')
    await user.click(within(card).getByRole('button', { name: CLAIM }))

    // The row as the server now holds it: claimed, and no longer offered.
    await waitFor(() => expect(within(card).getByText(arabic('Claimed'))).toBeInTheDocument())
    expect(within(card).queryByRole('button', { name: CLAIM })).toBeNull()
    expect(screen.getByText(arabic('Warranty marked as claimed'))).toBeInTheDocument()
    // The board was asked of the server again, not nudged by one on the client.
    await waitFor(() => expect(tileValue(arabic('Claimed'))).toBe('2'))
    expect(tileValue(arabic('Active'))).toBe('1')
    expect(warranties).toHaveBeenCalledTimes(2)
  })

  it('keeps the board on the server figures while the search narrows the list', async () => {
    seed({ warrantyNumber: 'WRN-9801', itemName: 'Nitrogen Tank' })
    seed({ warrantyNumber: 'WRN-9802', itemName: 'Bead Blender' })
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    await waitFor(() => expect(tileValue(arabic('Total Warranties'))).toBe('5'))

    fireEvent.change(screen.getByRole('searchbox', { name: arabic('Search warranties') }), {
      target: { value: 'Bead' },
    })

    // One of the two cards is left on screen; the board still answers for all five.
    await waitFor(() => expect(screen.queryByText('Nitrogen Tank')).not.toBeInTheDocument())
    expect(screen.getByText('Bead Blender')).toBeInTheDocument()
    expect(tileValue(arabic('Total Warranties'))).toBe('5')
    expect(state.api!.warranties).toHaveBeenCalledTimes(1)
  })

  it('offers no action on the card to a role that holds no edit grant', async () => {
    seed({ warrantyNumber: 'WRN-9401', itemName: 'Nitrogen Tank' })
    renderWithProviders(<WarrantyManagement />, { role: 'manager', language: 'ar' })

    const card = await cardOf('Nitrogen Tank')
    expect(within(card).queryByRole('button')).toBeNull()
    // The board is a read: the role still gets the server's figures.
    await waitFor(() => expect(tileValue(arabic('Total Warranties'))).toBe('5'))
  })

  it('offers no claim where the server would refuse it', async () => {
    seed({
      warrantyNumber: 'WRN-9501',
      itemName: 'Bead Blender',
      coverage: 'limited',
      status: 'claimed',
      claimedAt: '2026-02-01T10:00:00.000Z',
    })
    seed({ warrantyNumber: 'WRN-9502', itemName: 'Air Dryer', status: 'expired', end: '2025-01-01' })
    renderWithProviders(<WarrantyManagement />, { role: 'accountant', language: 'ar' })

    for (const item of ['Bead Blender', 'Air Dryer']) {
      const card = await cardOf(item)
      expect(within(card).queryByRole('button', { name: CLAIM })).toBeNull()
      expect(within(card).getByRole('button', { name: EDIT })).toBeInTheDocument()
    }
    // The coverage reads in Arabic too; "Limited" had no entry of its own.
    expect(within(await cardOf('Bead Blender')).getByText('محدود')).toBeInTheDocument()
  })

  it('names a summary that cannot be read, and retries it', async () => {
    seed({ warrantyNumber: 'WRN-9901', itemName: 'Nitrogen Tank' })
    const warranties = vi.fn()
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({
        total: 5, active: 2, expiring: 1, claimed: 1, expired: 2, windowDays: 90, asOf: '2026-11-19',
      } as WarrantySummaryView)
    state.api = liveApi({ warranties })
    const user = userEvent.setup()
    renderWithProviders(<WarrantyManagement />, { role: 'accountant' })

    // No figure is invented for a summary that did not arrive.
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Network Error')).toBeInTheDocument()
    expect(screen.queryByText('5')).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(tileValue('Total Warranties')).toBe('5'))
    expect(warranties).toHaveBeenCalledTimes(2)
  })
})
