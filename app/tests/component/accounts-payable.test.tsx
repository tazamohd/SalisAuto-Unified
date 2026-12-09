import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { RepositoryError, repository, type Collection, type CollectionKey, type PayablesSummary } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { QueryClient } from '@tanstack/react-query'
import { apAgingBucket, checkBillPaidOn } from '../../../packages/contract/src/rules/payables'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { AccountsPayable } from '@/screens/accounting/AccountsPayable'

/** Accounts Payable (BLK-013, Batch 4 pack S). Previously a `GapCard`; it now
 *  reads the real `supplierBills` collection and the server's payables summary.
 *
 *  Demo build: the collection's fixture is empty by design, so the screen shows
 *  its empty state and explains that recording and paying need the API — no
 *  row, no KPI and no aging is invented. Live build (the accessor and `isLive`
 *  mocked, rows seeded through `seedFixtureRows`, the test-only arrange path,
 *  as the bank-account screen's test does): the rows, the server's aging and
 *  KPIs render, Post and Pay call the API, a payment carries an idempotency
 *  key, and a refusal is shown in the server's words. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get payablesApi() {
      return live.api
    },
  }
})

const AS_OF = '2031-06-30'

const SUMMARY: PayablesSummary = {
  asOf: AS_OF,
  openCount: 57,
  outstandingHalalas: 98_765_400,
  overdueHalalas: 12_300_000,
  dueNext7DaysHalalas: 4_500_000,
  buckets: [
    { bucket: 'current', count: 40, balanceHalalas: 80_000_000 },
    { bucket: 'd1_30', count: 10, balanceHalalas: 10_000_000 },
    { bucket: 'd31_60', count: 4, balanceHalalas: 5_000_000 },
    { bucket: 'd61_90', count: 2, balanceHalalas: 2_000_000 },
    { bucket: 'd90_plus', count: 1, balanceHalalas: 1_765_400 },
  ],
  authority: { ceilingHalalas: 2_500_000, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
}

function bill(overrides: Record<string, unknown>) {
  return {
    supplierId: '01JSUPPLIERXXXXXXXXXXXXXX1',
    supplier: 'Gulf Parts Trading',
    supplierVatNumber: '300000000000003',
    billDate: '2031-05-01',
    dueDate: '2031-06-10',
    purchaseOrderId: null,
    purchaseOrderCode: null,
    expenseAccountCode: '6000',
    netHalalas: 100_000,
    vatHalalas: 15_000,
    grossHalalas: 115_000,
    paidHalalas: 0,
    balanceHalalas: 115_000,
    accrualClearedHalalas: 0,
    net: '1,000 SAR',
    vat: '150 SAR',
    gross: '1,150 SAR',
    balance: '1,150 SAR',
    postedAt: null,
    voidedAt: null,
    voidReason: null,
    notes: null,
    ...overrides,
  }
}

/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(row: Record<string, unknown>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).supplierBills, [row])
}

beforeEach(() => {
  live.isLive = false
  live.api = null
})

describe('AccountsPayable — demo build', () => {
  /* The demo build has no supplier bills. The board's «Bills due» region
   * keeps its heading and says so in user words; the old banner named "the
   * live API", which is developer wording. */
  it('says the bills due are not available, with no GapCard, no API wording and no invented figures', async () => {
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    const { container } = renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    const region = await screen.findByRole('group', { name: 'Bills due · Not available yet' })
    expect(within(region).getByRole('heading', { level: 2, name: 'Bills due' })).toBeInTheDocument()
    expect(region).toHaveTextContent(/workshop's server/)
    expect(screen.getByText('Accounts Payable')).toBeInTheDocument()
    expect(screen.queryByText('No supplier bills yet')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New bill/ })).toBeDisabled()
    expect(container.textContent).not.toMatch(/\bAPI\b|VITE_API_URL/)
    expect(container.textContent).not.toContain('No data source connected yet')
    expect(container.textContent).not.toContain('Bills outstanding')
    expect(container.textContent).not.toContain('Aging of open bills')
  })

  it('says supplier returns and credit notes are not available, and offers no batch payment', async () => {
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    const returns = await screen.findByRole('group', { name: /Supplier returns and credit notes · Not available yet/ })
    expect(within(returns).getByText('Not available yet')).toBeInTheDocument()
    expect(within(returns).getByText(/supplier returns and credit notes are not recorded in this system/i)).toBeInTheDocument()
    expect(screen.getByText('Payment run')).toBeInTheDocument()
    /* The run is a read-only sum: nothing pays or sends several bills at once. */
    expect(screen.queryByRole('button', { name: /Pay selected|Send for approval|Request credit note/ })).toBeNull()
  })
})

describe('AccountsPayable — live build', () => {
  it('adds the ticked open bills into the payment run total, and nothing else', async () => {
    seed(bill({ id: 'BILL-2031-0201', code: 'BILL-2031-0201', supplierBillNumber: 'GP-801', status: 'posted' }))
    seed(bill({ id: 'BILL-2031-0202', code: 'BILL-2031-0202', supplierBillNumber: 'GP-802', status: 'draft' }))
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    const open = await screen.findByRole('checkbox', { name: /BILL-2031-0201/ })
    /* A draft is not owed yet, so it cannot join the run. */
    expect(screen.getByRole('checkbox', { name: /BILL-2031-0202/ })).toBeDisabled()
    const before = screen.getAllByText('1,150.00 SAR').length
    fireEvent.click(open)
    await waitFor(() => expect(screen.getAllByText('1,150.00 SAR').length).toBe(before + 1))
  })

  it('renders the rows, the server aging and the KPIs', async () => {
    seed(bill({ id: 'BILL-2031-0101', code: 'BILL-2031-0101', supplierBillNumber: 'GP-778', status: 'posted' }))
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    expect(await screen.findByText('BILL-2031-0101')).toBeInTheDocument()
    expect(await screen.findByText('Bills outstanding')).toBeInTheDocument()
    /* The server's totals, not a count of the one visible row. */
    expect(screen.getByText('987,654.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('57')).toBeInTheDocument()
    expect(screen.getAllByText('Over 90 days overdue').length).toBeGreaterThan(0)
    expect(screen.getByText('17,654.00 SAR')).toBeInTheDocument()
    /* Due 2031-06-10 as of 2031-06-30: twenty days late. */
    expect(screen.getAllByText('1–30 days overdue').length).toBeGreaterThan(1)
    expect(live.api.summary).toHaveBeenCalled()
  })

  it('posts a draft through the API', async () => {
    const created = bill({ id: 'BILL-2031-0102', code: 'BILL-2031-0102', supplierBillNumber: 'GP-779', status: 'draft' })
    seed(created)
    live.isLive = true
    const post = vi.fn(async () => ({ ...created, status: 'posted' }))
    live.api = { summary: vi.fn(async () => SUMMARY), post }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Post BILL-2031-0102' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post bill' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect((post.mock.calls[0] as unknown[])[0]).toEqual(expect.any(String))
  })

  it('offers Post to the owner, who approves bills (accounting:vax, no e)', async () => {
    /* Gating every row action on `accounting:e` hid Post from the one demo
     * role that may post another person's bill; the server's post route asks
     * for `accounting:a`. */
    const drafted = bill({ id: 'BILL-2031-0105', code: 'BILL-2031-0105', supplierBillNumber: 'GP-781', status: 'draft' })
    seed(drafted)
    live.isLive = true
    const post = vi.fn(async () => ({ ...drafted, status: 'posted' }))
    live.api = {
      summary: vi.fn(async () => ({
        ...SUMMARY,
        authority: { ceilingHalalas: null, canCreate: false, canEdit: false, canPost: true, canPay: true, canVoid: true },
      })),
      post,
    }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'owner' })

    fireEvent.click(await screen.findByRole('button', { name: 'Post BILL-2031-0105' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post bill' }))
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
  })

  it('shows the manager payment but not Post: accounting:vx holds no a', async () => {
    const posted = bill({ id: 'BILL-2031-0108', code: 'BILL-2031-0108', supplierBillNumber: 'GP-784', status: 'posted' })
    const drafted = bill({ id: 'BILL-2031-0109', code: 'BILL-2031-0109', supplierBillNumber: 'GP-785', status: 'draft' })
    seed(posted)
    seed(drafted)
    live.isLive = true
    live.api = {
      summary: vi.fn(async () => ({
        ...SUMMARY,
        authority: { ceilingHalalas: 2_000_000, canCreate: false, canEdit: false, canPost: false, canPay: true, canVoid: false },
      })),
    }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'manager' })

    expect(await screen.findByRole('button', { name: 'Record payment BILL-2031-0108' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Post BILL-2031-0109' })).toBeNull()
  })

  it("shows an approval_required refusal in the server's own words", async () => {
    seed(bill({ id: 'BILL-2031-0103', code: 'BILL-2031-0103', supplierBillNumber: 'GP-780', status: 'draft' }))
    live.isLive = true
    live.api = {
      summary: vi.fn(async () => SUMMARY),
      post: vi.fn(async () => {
        throw new RepositoryError(
          'approval_required',
          '26,000.00 SAR is above the accountant ceiling of 25,000.00 SAR. Escalate to a senior approver.',
          { status: 403 },
        )
      }),
    }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Post BILL-2031-0103' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post bill' }))
    expect(
      await within(dialog).findByText(/above the accountant ceiling of 25,000\.00 SAR/),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('The server refused this action')).toBeInTheDocument()
  })

  it('disables Post above the reported ceiling, with the ceiling in its reason', async () => {
    seed(
      bill({
        id: 'BILL-2031-0104',
        code: 'BILL-2031-0104',
        supplierBillNumber: 'GP-781',
        status: 'draft',
        netHalalas: 3_000_000,
        vatHalalas: 0,
        grossHalalas: 3_000_000,
        balanceHalalas: 3_000_000,
      }),
    )
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY) }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    const button = await screen.findByRole('button', { name: 'Post BILL-2031-0104' })
    expect(button).toBeDisabled()
    expect(button.getAttribute('title')).toContain('25,000.00 SAR')
  })

  it('records a payment with an idempotency key, defaulting to the balance', async () => {
    const posted = bill({
      id: 'BILL-2031-0105',
      code: 'BILL-2031-0105',
      supplierBillNumber: 'GP-782',
      status: 'partially_paid',
      paidHalalas: 15_000,
      balanceHalalas: 100_000,
      /* Dated before today: the pay form's paid-on date defaults to today and
       * may not precede the bill (a6-defects/minors). */
      billDate: '2026-01-15',
    })
    seed(posted)
    live.isLive = true
    const pay = vi.fn(async () => ({
      payment: { _id: 'p1', supplierBillId: 'x', paidOn: '2031-06-30', method: 'Bank transfer', reference: null, amountHalalas: 100_000, amount: '1,000 SAR', note: null },
      bill: { ...posted, status: 'paid' },
    }))
    live.api = { summary: vi.fn(async () => SUMMARY), pay }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Record payment BILL-2031-0105' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record payment' }))
    await waitFor(() => expect(pay).toHaveBeenCalledTimes(1))
    const [, input, key] = pay.mock.calls[0] as unknown as [string, { amountHalalas: number; method: string }, string]
    expect(input).toMatchObject({ amountHalalas: 100_000, method: 'Bank transfer' })
    expect(key).toMatch(/^bill-pay-.{8,}/)
  })

  /* The aging panel on the Partner Ledger screen reads its figures under
   * ['finance-report', 'aging']. Posting or paying a bill here moves exactly
   * those figures, so the cache entry has to be dropped along with the bill
   * list and the payables summary — App.tsx holds queries fresh for sixty
   * seconds and does not refetch on focus, so without this the accountant
   * sees the pre-post aging for a full minute. */
  it('drops the cached aging report once an action succeeds', async () => {
    const created = bill({ id: 'BILL-2031-0106', code: 'BILL-2031-0106', supplierBillNumber: 'GP-783', status: 'draft' })
    await seed(created)
    live.isLive = true
    live.api = { summary: vi.fn(async () => SUMMARY), post: vi.fn(async () => ({ ...created, status: 'posted' })) }
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries')
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Post BILL-2031-0106' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post bill' }))

    await waitFor(() =>
      expect(invalidate.mock.calls.some(([arg]) => JSON.stringify(arg) === JSON.stringify({ queryKey: ['finance-report', 'aging'] }))).toBe(true),
    )
    invalidate.mockRestore()
  })
})

/* ── a6-defects/minors ── */
const riyadhToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
const shiftDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

describe('AccountsPayable — the paid-on date is bounded by the bill date and today', () => {
  it('sets min/max on the date input, refuses before and after with a message, allows both ends', async () => {
    const today = riyadhToday()
    const billDate = shiftDays(today, -10)
    seed(
      bill({
        id: 'BILL-2031-0106',
        code: 'BILL-2031-0106',
        supplierBillNumber: 'GP-783',
        status: 'posted',
        billDate,
      }),
    )
    live.isLive = true
    const pay = vi.fn(async () => ({
      payment: { _id: 'p2', supplierBillId: 'x', paidOn: billDate, method: 'Bank transfer', reference: null, amountHalalas: 115_000, amount: '1,150 SAR', note: null },
      bill: bill({ status: 'paid' }),
    }))
    live.api = { summary: vi.fn(async () => SUMMARY), pay }
    const { AccountsPayable } = await import('@/screens/accounting/AccountsPayable')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    fireEvent.click(await screen.findByRole('button', { name: 'Record payment BILL-2031-0106' }))
    const dialog = await screen.findByRole('dialog')
    const date = within(dialog).getByLabelText('Paid on') as HTMLInputElement
    const submit = within(dialog).getByRole('button', { name: 'Record payment' })
    expect(date.value).toBe(today)
    expect(date.min).toBe(billDate)
    expect(date.max).toBe(today)
    expect(submit).toBeEnabled()

    fireEvent.change(date, { target: { value: shiftDays(billDate, -1) } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A payment cannot be dated before the bill date.')
    expect(date).toHaveAttribute('aria-invalid', 'true')
    expect(submit).toBeDisabled()

    fireEvent.change(date, { target: { value: shiftDays(today, 1) } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A payment cannot be dated in the future.')
    expect(submit).toBeDisabled()
    fireEvent.click(submit)
    expect(pay).not.toHaveBeenCalled()

    fireEvent.change(date, { target: { value: billDate } })
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    expect(submit).toBeEnabled()
    fireEvent.click(submit)
    await waitFor(() => expect(pay).toHaveBeenCalledTimes(1))
    expect((pay.mock.calls[0] as unknown as [string, { paidOn: string }])[1].paidOn).toBe(billDate)
  })

  it('paidOnProblem (screen) agrees with the contract checkBillPaidOn', async () => {
    const { paidOnProblem } = await import('@/screens/accounting/AccountsPayable')
    const billDate = '2026-03-10'
    const asOf = '2026-03-20'
    for (const paidOn of ['2026-03-09', '2026-03-10', '2026-03-15', '2026-03-20', '2026-03-21']) {
      const contract = checkBillPaidOn({ paidOn, billDate, today: asOf })
      expect(paidOnProblem(paidOn, billDate, asOf) === null, paidOn).toBe(contract === null)
    }
  })
})
/* ── end ── */

describe('agingBucket (screen) agrees with the contract apAgingBucket', () => {
  it('on every boundary', async () => {
    const { agingBucket } = await import('@/screens/accounting/AccountsPayable')
    const minus = (days: number) => {
      const d = new Date(`${AS_OF}T00:00:00Z`)
      d.setUTCDate(d.getUTCDate() - days)
      return d.toISOString().slice(0, 10)
    }
    for (const days of [-10, -1, 0, 1, 29, 30, 31, 60, 61, 90, 91, 400]) {
      expect(agingBucket(minus(days), AS_OF), String(days)).toBe(apAgingBucket(minus(days), AS_OF))
    }
  })
})
