import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { FinanceTotalsApi } from '@/data/repository/apis-finance'
import { RepositoryError, repository, type Collection, type CollectionKey, type EffectiveOrgSettings } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../../helpers/render'
/* Static named imports so the registry's component-test detector credits
 * these suites for the screens (build-registry.mjs reads this exact form). */
import { Expenses } from '@/screens/accounting/Accounting'
import { ExpensesManagement } from '@/screens/accounting/ExpensesManagement'
import { expenseHalalas } from '@/screens/accounting/ExpenseFormModal'

/** FI11 — Add expense: the form that records an expense through
 *  `POST /accounting/expenses`, on the Expenses screen and on the Expenses
 *  Management board.
 *
 *  Before this the "New Expense" form went through the generic collection
 *  create, which the `expenses` collection is read-only against: what it sent
 *  never reached a route. This pins what the form sends — the contract, field
 *  for field, money in whole halalas read as text — what it refuses, how a
 *  server refusal is placed, the retry key, and who is offered the button. */

const state = vi.hoisted(() => ({
  live: false,
  api: null as FinanceTotalsApi | null,
  record: vi.fn(),
  /** The organization's effective settings read; null on a build with none. */
  settings: null as { effective: () => Promise<EffectiveOrgSettings> } | null,
}))

vi.mock('@/data/repository', async (original) => {
  const actual = await original<typeof import('@/data/repository')>()
  return {
    ...actual,
    get isLive() {
      return state.live
    },
    get financeTotalsApi() {
      return state.api
    },
    get orgSettingsApi() {
      return state.settings
    },
  }
})

const RECORDED = { _id: '01MA0NJZX3DQRCN6JJPPMJPJKG', id: 'EXP-0046', status: 'pending', date: 'Dec 1, 2026', category: 'Rent', vendor: 'Jarir Bookstore', amount: '1,500.75 SAR' }

const SUMMARY = {
  total: 6, pending: 2, approved: 3, paid: 0, rejected: 1, categoryCount: 5,
  categories: [{ category: 'Rent', count: 2 }],
}

function liveApi(): FinanceTotalsApi {
  return {
    bankAccounts: vi.fn(),
    expenses: vi.fn().mockResolvedValue(SUMMARY),
    warranties: vi.fn(),
    recordExpense: state.record,
    approveExpense: vi.fn(),
    payExpense: vi.fn(),
  }
}

const expensesCollection = () =>
  (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).expenses

function goLive() {
  state.live = true
  state.api = liveApi()
}

beforeEach(() => {
  setViewportWidth(1280)
  state.live = false
  state.api = null
  state.settings = null
  state.record.mockReset().mockResolvedValue(RECORDED)
  removeFixtureRows(expensesCollection(), (row) => row.id === 'EXP-0046')
})

afterEach(() => {
  vi.useRealTimers()
  removeFixtureRows(expensesCollection(), (row) => row.id === 'EXP-0046')
})

/* Opens the form from the Expenses screen and returns its dialog. */
async function openForm(role: 'accountant' | 'manager' = 'accountant', language: 'en' | 'ar' = 'en') {
  goLive()
  renderWithProviders(<Expenses />, { role, language, route: '/expenses' })
  fireEvent.click(await screen.findByRole('button', { name: language === 'ar' ? arabic('New Expense') : 'New Expense' }))
  return screen.findByRole('dialog')
}

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A field's label in the language under test. */
const labelOf = (language: 'en' | 'ar', english: string) =>
  new RegExp(`^${escapeRe(language === 'ar' ? arabic(english) : english)}`)

const field = (dialog: HTMLElement, label: RegExp) => within(dialog).getByLabelText(label) as HTMLInputElement

/** A complete, valid expense. */
function fill(
  dialog: HTMLElement,
  values: { date?: string; category?: string; vendor?: string; amount?: string } = {},
  language: 'en' | 'ar' = 'en',
) {
  fireEvent.change(field(dialog, labelOf(language, 'Date')), { target: { value: values.date ?? '2026-12-01' } })
  fireEvent.change(field(dialog, labelOf(language, 'Category')), { target: { value: values.category ?? 'Rent' } })
  fireEvent.change(field(dialog, labelOf(language, 'Vendor')), { target: { value: values.vendor ?? 'Jarir Bookstore' } })
  fireEvent.change(field(dialog, labelOf(language, 'Amount (SAR)')), { target: { value: values.amount ?? '1,500.75' } })
}

const submit = (dialog: HTMLElement, language: 'en' | 'ar' = 'en') =>
  fireEvent.click(within(dialog).getByRole('button', { name: language === 'ar' ? arabic('Add Expense') : 'Add Expense' }))

const DEMO_NOTICE = "This build shows demo data. Saving needs the workshop's server, which this build is not connected to."

describe('The amount, to the halala', () => {
  it.each([
    ['1500', 150_000],
    ['1,500.75', 150_075],
    ['12,345,678', 12_345_678_00],
    ['0.05', 5],
    ['0.5', 50],
    ['8.07', 807],
    ['12', 1_200],
    ['0', 0],
    ['SAR 19.99', 1_999],
    [' 450 ', 45_000],
  ])('reads "%s" as %i halalas', (text, halalas) => {
    expect(expenseHalalas(text)).toBe(halalas)
  })

  it.each([
    /* A decimal comma is not a thousands separator: read loosely, `1234,50`
     * would be 12,345.00 riyals and `1,5` fifteen — a hundredfold error. */
    ['1234,50'],
    ['1,5'],
    ['1,50'],
    ['12,34'],
    ['1.500,75'],
    ['1 234'],
    ['١٬٢٣٤'],
    /* More precision than a halala. */
    ['1.234'],
    ['1,500.750'],
    /* Not a positive amount, or not a number. */
    [''],
    ['abc'],
    ['-5'],
    ['(1,200)'],
    ['١٥٠٠'],
    ['1e3'],
    ['.5'],
    /* Past what a whole-riyal figure can hold exactly. */
    ['12345678901'],
  ])('refuses "%s": not an amount in riyals to the halala', (text) => {
    expect(expenseHalalas(text)).toBeNull()
  })
})

describe('Expenses — Add expense', () => {
  it('offers no New Expense to a role without accounting:c', async () => {
    goLive()
    renderWithProviders(<Expenses />, { role: 'manager', route: '/expenses' })
    await screen.findByRole('heading', { name: 'Expenses' })
    expect(screen.queryByRole('button', { name: 'New Expense' })).not.toBeInTheDocument()
  })

  it('opens on the workshop’s today (Riyadh, not UTC), with the fields an expense holds and none it does not', async () => {
    /* 23:30 UTC on the 17th is 02:30 on the 18th in Riyadh. */
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    const dialog = await openForm()

    expect(field(dialog, /^Date/).value).toBe('2026-12-18')
    expect(field(dialog, /^Category/).value).toBe('')
    expect(field(dialog, /^Vendor/).value).toBe('')
    expect(field(dialog, /^Amount \(SAR\)/).value).toBe('')
    /* The contract is strict and an expense has no column for either. */
    expect(within(dialog).queryByLabelText(/^Description/)).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText(/^Reference/)).not.toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: 'Salaries' })).toBeInTheDocument()
  })

  /** The organization's settings, with the workshop in `timezone`. */
  const settingsIn = (timezone: string) => ({ settings: { timezone }, sources: {}, branchId: null }) as unknown as EffectiveOrgSettings

  it('opens on today in the workshop’s own zone when it has recorded one', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    /* The 18th in Riyadh, and still the 17th for this workshop. */
    state.settings = { effective: vi.fn().mockResolvedValue(settingsIn('America/New_York')) }
    const dialog = await openForm()
    await waitFor(() => expect(field(dialog, /^Date/).value).toBe('2026-12-17'))
  })

  it('moves an untouched day when the workshop’s zone is read after the form opened, and nothing else', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    let answer!: (settings: EffectiveOrgSettings) => void
    state.settings = { effective: () => new Promise((resolve) => (answer = resolve)) }
    const dialog = await openForm()
    expect(field(dialog, /^Date/).value).toBe('2026-12-18')
    fireEvent.change(field(dialog, /^Vendor/), { target: { value: 'SEC' } })

    answer(settingsIn('America/New_York'))
    await waitFor(() => expect(field(dialog, /^Date/).value).toBe('2026-12-17'))
    expect(field(dialog, /^Vendor/).value).toBe('SEC')
  })

  it('keeps the day the person chose when the zone is read late', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    let answer!: (settings: EffectiveOrgSettings) => void
    const effective = vi.fn(() => new Promise<EffectiveOrgSettings>((resolve) => (answer = resolve)))
    state.settings = { effective }
    const dialog = await openForm()
    fireEvent.change(field(dialog, /^Date/), { target: { value: '2026-12-10' } })
    answer(settingsIn('America/New_York'))
    await waitFor(() => expect(effective).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(field(dialog, /^Date/).value).toBe('2026-12-10')
  })

  it('sends the contract, field for field: the day, the category, the amount in whole halalas, the vendor', async () => {
    const dialog = await openForm()
    fill(dialog, { date: '2026-11-30', category: 'Utilities', vendor: '  SEC  ', amount: '3,400' })
    submit(dialog)

    await waitFor(() => expect(state.record).toHaveBeenCalledTimes(1))
    const [payload, key] = state.record.mock.calls[0] as [Record<string, unknown>, string]
    expect(payload).toEqual({ expenseDate: '2026-11-30', category: 'Utilities', amountHalalas: 340_000, vendor: 'SEC' })
    /* Nothing else: no status, no description, no reference. */
    expect(Object.keys(payload).sort()).toEqual(['amountHalalas', 'category', 'expenseDate', 'vendor'])
    expect(key).toMatch(/^expense-/)
    expect(key.length).toBeGreaterThanOrEqual(8)
    expect(key.length).toBeLessThanOrEqual(128)
  })

  it('leaves the vendor out entirely when the expense has none', async () => {
    const dialog = await openForm()
    fill(dialog, { vendor: '   ', amount: '0.05' })
    submit(dialog)

    await waitFor(() => expect(state.record).toHaveBeenCalledTimes(1))
    const [payload] = state.record.mock.calls[0] as [Record<string, unknown>, string]
    expect(payload).toEqual({ expenseDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), category: 'Rent', amountHalalas: 5 })
    expect('vendor' in payload).toBe(false)
  })

  it.each([
    ['1.234', 'Enter the amount in riyals, with at most two decimals.'],
    ['abc', 'Enter the amount in riyals, with at most two decimals.'],
    ['-5', 'Enter the amount in riyals, with at most two decimals.'],
    ['0', 'An expense must be for more than SAR 0.00.'],
    ['0.00', 'An expense must be for more than SAR 0.00.'],
    ['', 'Enter the amount in riyals, with at most two decimals.'],
  ])('refuses "%s" before anything is sent', async (amount, message) => {
    const dialog = await openForm()
    fill(dialog, { amount })
    submit(dialog)

    expect(await within(dialog).findByText(message)).toBeInTheDocument()
    expect(field(dialog, /^Amount \(SAR\)/)).toHaveAttribute('aria-invalid', 'true')
    expect(state.record).not.toHaveBeenCalled()
  })

  it('refuses a form with no category, and one with no day', async () => {
    const dialog = await openForm()
    fill(dialog, { category: '' })
    submit(dialog)
    expect(await within(dialog).findByText('Choose a category.')).toBeInTheDocument()

    fill(dialog, { date: '' })
    submit(dialog)
    expect(await within(dialog).findByText('Choose the day the expense was incurred.')).toBeInTheDocument()
    expect(state.record).not.toHaveBeenCalled()
  })

  it('shows the new expense on the list once the server holds it', async () => {
    const dialog = await openForm()
    expect(screen.queryByText('EXP-0046')).not.toBeInTheDocument()
    state.record.mockImplementationOnce(async () => {
      /* What the server does between the reply and the list reading again. */
      seedFixtureRows(expensesCollection(), [{ id: 'EXP-0046', date: 'Dec 1, 2026', category: 'Rent', vendor: 'Jarir Bookstore', amount: '1,500.75 SAR', status: 'pending' }])
      return RECORDED
    })
    fill(dialog)
    submit(dialog)

    await screen.findByText('EXP-0046')
    expect(await screen.findByText('Expense recorded')).toBeInTheDocument()
    /* The form closes on its own; a reopening starts empty. */
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('carries an Idempotency-Key: the same one for the same expense, a new one when the expense changes', async () => {
    const dialog = await openForm()
    /* Every attempt loses the connection, so the form stays open to retry. */
    state.record.mockRejectedValue(new TypeError('Failed to fetch'))
    const addButton = () => within(dialog).getByRole('button', { name: 'Add Expense' }) as HTMLButtonElement
    /* The attempt reached the server call and the form has recovered: a form
     * left in flight could neither be retried nor corrected. */
    const settled = (attempts: number) =>
      waitFor(() => {
        expect(state.record).toHaveBeenCalledTimes(attempts)
        expect(addButton().disabled).toBe(false)
      })
    const keyOf = (attempt: number) => (state.record.mock.calls[attempt] as [unknown, string])[1]

    fill(dialog, { amount: '450' })
    submit(dialog)
    await settled(1)

    /* The retry of the same expense reuses the key, so the server answers
     * with the first expense instead of recording a second one. */
    submit(dialog)
    await settled(2)
    expect(keyOf(1)).toBe(keyOf(0))

    /* A different expense under the same key would be refused as a replay
     * with another body, so it gets its own. */
    fireEvent.change(field(dialog, /^Amount \(SAR\)/), { target: { value: '451' } })
    submit(dialog)
    await settled(3)
    expect(keyOf(2)).not.toBe(keyOf(0))
    expect(keyOf(2)).toMatch(/^expense-/)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('retries a lost reply with the same date and key when the workshop’s zone is read in between', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-17T23:30:00Z') })
    let answer!: (settings: EffectiveOrgSettings) => void
    state.settings = { effective: () => new Promise((resolve) => (answer = resolve)) }
    const dialog = await openForm()
    state.record.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    fireEvent.change(field(dialog, /^Category/), { target: { value: 'Rent' } })
    fireEvent.change(field(dialog, /^Amount \(SAR\)/), { target: { value: '450' } })
    const settled = (attempts: number) =>
      waitFor(() => {
        expect(state.record).toHaveBeenCalledTimes(attempts)
        expect((within(dialog).getByRole('button', { name: 'Add Expense' }) as HTMLButtonElement).disabled).toBe(false)
      })
    submit(dialog)
    await settled(1)
    expect(state.record.mock.calls[0]![0]).toMatchObject({ expenseDate: '2026-12-18' })

    /* The 17th in New York: an untouched date would move there. */
    await act(async () => {
      answer(settingsIn('America/New_York'))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    submit(dialog)
    await waitFor(() => expect(state.record).toHaveBeenCalledTimes(2))
    expect(state.record.mock.calls[1]).toEqual(state.record.mock.calls[0])
  })

  it('puts a refusal the server attributes to the amount on the amount field, and records nothing', async () => {
    const dialog = await openForm()
    state.record.mockRejectedValueOnce(
      new RepositoryError('bad_request', 'an expense must be for more than SAR 0', { field: 'amountHalalas', status: 400 }),
    )
    fill(dialog)
    submit(dialog)

    expect(await within(dialog).findByText('an expense must be for more than SAR 0')).toBeInTheDocument()
    expect(field(dialog, /^Amount \(SAR\)/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Expense recorded')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows a refusal that names no field at the form, and records nothing', async () => {
    const dialog = await openForm()
    state.record.mockRejectedValueOnce(new RepositoryError('forbidden', 'You do not have permission to do that.', { status: 403 }))
    fill(dialog)
    submit(dialog)

    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(/permission/i)
    expect(screen.queryByText('Expense recorded')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('says so, and sends nothing, on a build with no server behind it', async () => {
    renderWithProviders(<Expenses />, { role: 'accountant', route: '/expenses' })
    fireEvent.click(await screen.findByRole('button', { name: 'New Expense' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(DEMO_NOTICE)).toBeInTheDocument()

    fill(dialog)
    submit(dialog)
    await waitFor(() => expect(within(dialog).getAllByText(DEMO_NOTICE).length).toBeGreaterThan(1))
    expect(state.record).not.toHaveBeenCalled()
  })

  it('renders in Arabic, with the amount’s digits kept left-to-right', async () => {
    const dialog = await openForm('accountant', 'ar')
    expect(within(dialog).getByText(arabic('New Expense'))).toBeInTheDocument()
    expect(within(dialog).getByText(arabic('The day the cost was incurred.'))).toBeInTheDocument()
    expect(within(dialog).getByText(arabic('Riyals, to the halala. Nothing is posted until the expense is approved.'))).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: arabic('Salaries') })).toBeInTheDocument()

    fill(dialog, { amount: '1.234' }, 'ar')
    submit(dialog, 'ar')
    expect(await within(dialog).findByText(arabic('Enter the amount in riyals, with at most two decimals.'))).toBeInTheDocument()
    expect(field(dialog, labelOf('ar', 'Amount (SAR)'))).toHaveAttribute('dir', 'ltr')
    expect(state.record).not.toHaveBeenCalled()
  })
})

describe('Expenses Management — Add expense', () => {
  it('offers Add Expense to a role that holds accounting:c, records through the same route, and reads its counts again', async () => {
    goLive()
    renderWithProviders(<ExpensesManagement />, { role: 'accountant', route: '/expenses-management' })
    const add = await screen.findByRole('button', { name: 'Add Expense' })
    const summary = state.api!.expenses as ReturnType<typeof vi.fn>
    await waitFor(() => expect(summary).toHaveBeenCalled())
    const before = summary.mock.calls.length

    fireEvent.click(add)
    const dialog = await screen.findByRole('dialog')
    fill(dialog, { category: 'Marketing', amount: '6,500' })
    submit(dialog)

    await waitFor(() => expect(state.record).toHaveBeenCalledTimes(1))
    expect((state.record.mock.calls[0] as [Record<string, unknown>])[0]).toMatchObject({ category: 'Marketing', amountHalalas: 650_000 })
    /* The board’s pending count comes from the summary, so the summary is
     * read again rather than nudged by one here. */
    await waitFor(() => expect(summary.mock.calls.length).toBe(before + 1))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('offers no Add Expense to a role without accounting:c', async () => {
    goLive()
    renderWithProviders(<ExpensesManagement />, { role: 'manager', route: '/expenses-management' })
    await screen.findByRole('heading', { name: 'Expenses Management' })
    expect(screen.queryByRole('button', { name: 'Add Expense' })).not.toBeInTheDocument()
  })
})
