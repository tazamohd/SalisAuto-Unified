import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { BankAccountView, FinanceTotalsApi } from '@/data/repository/apis-finance'
import { RepositoryError, type EffectiveOrgSettings } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../../helpers/render'
/* Static named imports so the registry's component-test detector credits
 * this suite for the screen (build-registry.mjs reads this exact form). */
import { BankAccountManagement } from '@/screens/accounting/BankAccountManagement'
import {
  defaultOpeningAsOf,
  openingBalanceHalalas,
  openingBalanceInput,
} from '@/screens/accounting/BankOpeningBalanceForm'

/** FI6 — a bank account takes an opening balance, on the Bank Account
 *  Management screen.
 *
 *  Before this the screen could say how each account moved and never what it
 *  held. This pins what it draws from the server's summary — a balance only
 *  where an opening balance is recorded, "no opening balance" everywhere
 *  else, "overdrawn" on a negative balance — and what the form sends through
 *  `PUT /accounting/bank-accounts/opening-balance`, to the halala. */

const state = vi.hoisted(() => ({ live: false, api: null as FinanceTotalsApi | null, set: vi.fn(), settings: null as { effective: () => Promise<EffectiveOrgSettings> } | null }))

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

const NO_BALANCE = {
  openingBalanceHalalas: null,
  openingAsOf: null,
  movementSinceOpeningHalalas: null,
  balanceHalalas: null,
} as const

/** Four accounts, one of every kind the screen has to tell apart. */
function accounts(): BankAccountView[] {
  const counts = { lineCount: 3, matchedCount: 1, unmatchedCount: 2, creditHalalas: 1_050_000, debitHalalas: 250_000, netMovementHalalas: 800_000, matchedNetMovementHalalas: -250_000, unmatchedNetMovementHalalas: 1_050_000 }
  return [
    /* Opening SAR 20,000.00 at the close of 31 October, plus SAR 8,000.00 of
     * movement since: SAR 28,000.00. */
    { account: 'ANB Operating', ...counts, firstStatementDate: '2026-11-01', lastStatementDate: '2026-11-05', openingBalanceHalalas: 2_000_000, openingAsOf: '2026-11-01', movementSinceOpeningHalalas: 800_000, balanceHalalas: 2_800_000 },
    { account: 'Al Rajhi Reserve', ...counts, firstStatementDate: '2026-09-10', lastStatementDate: '2026-09-10', ...NO_BALANCE },
    /* Opened with SAR 1,000.00 and driven SAR 3,000.00 the other way. */
    { account: 'RiyadPay Payroll', ...counts, firstStatementDate: '2026-11-02', lastStatementDate: '2026-11-02', openingBalanceHalalas: 100_000, openingAsOf: '2026-11-01', movementSinceOpeningHalalas: -300_000, balanceHalalas: -200_000 },
    /* Lines imported with no account label: no account to record a balance for. */
    { account: null, ...counts, firstStatementDate: '2026-11-04', lastStatementDate: '2026-11-04', ...NO_BALANCE },
  ]
}

function live(list: BankAccountView[] = accounts(), mayRecordOpeningBalance = true) {
  state.live = true
  state.set.mockReset().mockResolvedValue({ ...list[1], openingBalanceHalalas: 150_075, openingAsOf: '2026-09-09', movementSinceOpeningHalalas: 0, balanceHalalas: 150_075 })
  state.api = {
    bankAccounts: vi.fn().mockResolvedValue({ accounts: list, mayRecordOpeningBalance, totals: {} }),
    expenses: vi.fn(),
    warranties: vi.fn(),
    recordExpense: vi.fn(),
    approveExpense: vi.fn(),
    payExpense: vi.fn(),
    setOpeningBalance: state.set,
  }
}

beforeEach(() => {
  setViewportWidth(1280)
  state.live = false
  state.api = null
  state.settings = null
  state.set.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

async function mount(role: 'accountant' | 'owner' | 'manager' | 'accountant-ar' = 'accountant') {
  live()
  const view = renderWithProviders(<BankAccountManagement />, {
    role: role === 'accountant-ar' ? 'accountant' : role,
    language: role === 'accountant-ar' ? 'ar' : 'en',
    route: '/bank-accounts',
  })
  await screen.findByText('Al Rajhi Reserve')
  return view
}

/** The desktop table row of one account. */
const rowOf = (label: string) => screen.getByText(label).closest('tr') as HTMLElement

/** Opens the form for an account from its row. */
async function openForm(rowLabel: string, button: 'Set opening balance' | 'Change opening balance' = 'Set opening balance') {
  await mount()
  fireEvent.click(within(rowOf(rowLabel)).getByRole('button', { name: button }))
  const dialog = await screen.findByRole('dialog')
  const field = (label: RegExp) => within(dialog).getByLabelText(label) as HTMLInputElement
  return { dialog, field }
}

describe('The balance as typed, and the day it is meant for', () => {
  it.each([
    ['1500', 150_000],
    ['1,500.75', 150_075],
    ['0', 0],
    ['0.05', 5],
    ['SAR 19.99', 1_999],
    /* Signed: an account can be overdrawn on the day it opens. */
    ['-500', -50_000],
    ['-1,200.50', -120_050],
    ['(1,200)', -120_000],
    ['(0.75)', -75],
  ])('reads "%s" as %i halalas', (text, halalas) => {
    expect(openingBalanceHalalas(text)).toBe(halalas)
  })

  it.each([
    ['1.234'],
    ['1234,50'],
    ['1,5'],
    ['(500'],
    ['500)'],
    ['-(500)'],
    ['-'],
    ['()'],
    [''],
    ['abc'],
    ['.5'],
    ['1e3'],
    ['١٥٠٠'],
  ])('refuses "%s": not a balance in riyals to the halala', (text) => {
    expect(openingBalanceHalalas(text)).toBeNull()
  })

  it('opens on the day before the account’s first statement line, so every line counts', () => {
    expect(defaultOpeningAsOf({ firstStatementDate: '2026-11-03' })).toBe('2026-11-02')
    expect(defaultOpeningAsOf({ firstStatementDate: '2026-11-01' })).toBe('2026-10-31')
    expect(defaultOpeningAsOf({ firstStatementDate: '2027-01-01' })).toBe('2026-12-31')
  })

  it('opens on the recorded day for an account that has one, whatever its first line', () => {
    expect(defaultOpeningAsOf({ firstStatementDate: '2026-11-03', openingAsOf: '2026-08-31' })).toBe('2026-08-31')
    expect(defaultOpeningAsOf({ firstStatementDate: null, openingAsOf: '2026-08-31' })).toBe('2026-08-31')
    expect(defaultOpeningAsOf({ firstStatementDate: '2026-11-03', openingAsOf: null })).toBe('2026-11-02')
  })

  it('reads today in the workshop’s own zone', () => {
    const now = new Date('2026-12-17T23:30:00Z')
    expect(defaultOpeningAsOf({ firstStatementDate: null }, now, 'America/New_York')).toBe('2026-12-17')
    expect(defaultOpeningAsOf({ firstStatementDate: null }, now, 'Asia/Riyadh')).toBe('2026-12-18')
  })

  it.each([0, 5, 99, 100, 150_075, 2_000_000, -5, -20_050, -50_000, 999_999_999_999])('puts %i halalas back in the field as the same halalas', (halalas) => {
    expect(openingBalanceHalalas(openingBalanceInput(halalas))).toBe(halalas)
  })

  it('opens on today in Riyadh for an account with no line yet', () => {
    /* 23:30 UTC on the 17th is 02:30 on the 18th in Riyadh. */
    expect(defaultOpeningAsOf({ firstStatementDate: null }, new Date('2026-12-17T23:30:00Z'))).toBe('2026-12-18')
    /* A first day that is not a date falls back to today rather than passing
     * nonsense on. */
    expect(defaultOpeningAsOf({ firstStatementDate: 'not-a-day' }, new Date('2026-12-17T23:30:00Z'))).toBe('2026-12-18')
  })
})

describe('BankAccountManagement — the balance column', () => {
  it('shows the balance, and the two parts it is made of, for an account with an opening balance', async () => {
    await mount('owner')
    const row = rowOf('ANB Operating')
    expect(within(row).getByText('28,000.00 SAR')).toBeInTheDocument()
    expect(within(row).getByText((content) => content.trim() === 'Opening balance:')).toBeInTheDocument()
    expect(within(row).getByText('20,000.00 SAR')).toBeInTheDocument()
    expect(within(row).getByText((content) => content.trim() === 'As of:')).toBeInTheDocument()
    expect(within(row).getByText('2026-11-01')).toBeInTheDocument()
    expect(within(row).getByText('2026-11-05')).toBeInTheDocument()
    expect(within(row).queryByText('Overdrawn')).not.toBeInTheDocument()
  })

  it('labels a negative balance overdrawn, with its icon and its text', async () => {
    await mount('owner')
    const row = rowOf('RiyadPay Payroll')
    expect(within(row).getByText('-2,000.00 SAR')).toBeInTheDocument()
    const label = within(row).getByText('Overdrawn')
    expect(label).toBeInTheDocument()
    expect(label.querySelector('svg, [aria-hidden="true"]')).not.toBeNull()
  })

  it('says "no opening balance", and draws no figure, for an account without one', async () => {
    await mount('owner')
    const row = rowOf('Al Rajhi Reserve')
    expect(within(row).getByText('No opening balance')).toBeInTheDocument()
    const cell = within(row).getByText('No opening balance').closest('td') as HTMLElement
    expect(within(cell).queryByText(/SAR/)).not.toBeInTheDocument()
    expect(within(row).queryByText((content) => content.trim() === 'As of:')).not.toBeInTheDocument()
  })

  it('keeps the lines imported with no account label as they are: no balance, and no account to record one for', async () => {
    await mount('accountant')
    const row = screen.getAllByText('—').map((el) => el.closest('tr')).find(Boolean) as HTMLElement
    expect(within(row).getByText('No opening balance')).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /opening balance/ })).not.toBeInTheDocument()
  })

  /** What the server answers a reader who does not see every branch. */
  const WITHHELD = 'Balance available only to those who see every branch'
  const withheld = (): BankAccountView[] =>
    accounts().map((a) => (a.openingAsOf === null ? a : { ...a, ...NO_BALANCE, balanceWithheld: 'branch_scope' }))

  it('says a withheld balance is for those who see every branch, which is not "no opening balance"', async () => {
    live(withheld())
    renderWithProviders(<BankAccountManagement />, { role: 'manager', route: '/bank-accounts' })
    await screen.findByText('Al Rajhi Reserve')

    const row = rowOf('ANB Operating')
    expect(within(row).getByText(WITHHELD)).toBeInTheDocument()
    expect(within(row).queryByText('No opening balance')).not.toBeInTheDocument()
    expect(within(row).queryByText('28,000.00 SAR')).not.toBeInTheDocument()
    /* Neither the opening balance nor its day, and no false zero for them. */
    expect(within(row).queryByText(/Opening balance:|As of/)).not.toBeInTheDocument()
    expect(within(row).queryByText('0.00 SAR')).not.toBeInTheDocument()
    expect(within(rowOf('RiyadPay Payroll')).queryByText('Overdrawn')).not.toBeInTheDocument()

    const unopened = rowOf('Al Rajhi Reserve')
    expect(within(unopened).getByText('No opening balance')).toBeInTheDocument()
    expect(within(unopened).queryByText(WITHHELD)).not.toBeInTheDocument()
  })

  it('says it in Arabic, and offers a branch’s accountant no form over a balance they cannot read', async () => {
    live(withheld())
    renderWithProviders(<BankAccountManagement />, { role: 'accountant', language: 'ar', route: '/bank-accounts' })
    await screen.findByText('Al Rajhi Reserve')
    expect(arabic(WITHHELD)).not.toBe(WITHHELD)
    const row = rowOf('ANB Operating')
    expect(within(row).getByText(arabic(WITHHELD))).toBeInTheDocument()
    expect(within(row).queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers a branch’s accountant no form where there is no balance either: the server would refuse it', async () => {
    live(withheld(), false)
    renderWithProviders(<BankAccountManagement />, { role: 'accountant', route: '/bank-accounts' })
    await screen.findByText('Al Rajhi Reserve')
    expect(within(rowOf('Al Rajhi Reserve')).getByText('No opening balance')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /opening balance/ })).not.toBeInTheDocument()
  })

  it('offers the form only to a role that holds accounting:e', async () => {
    await mount('accountant')
    expect(within(rowOf('Al Rajhi Reserve')).getByRole('button', { name: 'Set opening balance' })).toBeInTheDocument()
    expect(within(rowOf('ANB Operating')).getByRole('button', { name: 'Change opening balance' })).toBeInTheDocument()
  })

  it.each(['owner', 'manager'] as const)('offers no form to the %s, who may read a balance but not record one', async (role) => {
    await mount(role)
    expect(within(rowOf('Al Rajhi Reserve')).getByText('No opening balance')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /opening balance/ })).not.toBeInTheDocument()
  })

  it('renders the labels in Arabic', async () => {
    await mount('accountant-ar')
    const settled = rowOf('ANB Operating')
    expect(within(settled).queryByText(arabic('Overdrawn'))).not.toBeInTheDocument()
    expect(within(rowOf('RiyadPay Payroll')).getByText(arabic('Overdrawn'))).toBeInTheDocument()
    expect(within(rowOf('Al Rajhi Reserve')).getByText(arabic('No opening balance'))).toBeInTheDocument()
    expect(within(settled).getByText((content) => content.trim() === `${arabic('As of')}:`)).toBeInTheDocument()
    expect(within(rowOf('Al Rajhi Reserve')).getByRole('button', { name: arabic('Set opening balance') })).toBeInTheDocument()
  })
})

describe('BankAccountManagement — Set opening balance', () => {
  it('opens on the day before the first line, and sends the contract: the label as the lines carry it, whole halalas, the day', async () => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    expect(field(/^As of/).value).toBe('2026-09-09')
    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: '1,500.75' } })
    fireEvent.change(field(/^As of/), { target: { value: '2026-09-01' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(state.set).toHaveBeenCalledTimes(1))
    expect(state.set).toHaveBeenCalledWith({ account: 'Al Rajhi Reserve', openingBalanceHalalas: 150_075, asOf: '2026-09-01' })

    /* The balance is the server's sum: the screen reads the summary again
     * instead of trusting the form, and says what it recorded. */
    await waitFor(() => expect(state.api!.bankAccounts).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Opening balance recorded')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('changes a recorded balance from what is recorded: correcting the amount leaves the day where it was', async () => {
    const { dialog, field } = await openForm('ANB Operating', 'Change opening balance')
    expect(within(dialog).getByText('Change opening balance')).toBeInTheDocument()
    expect(within(dialog).queryByText('Set opening balance')).not.toBeInTheDocument()
    /* Recorded at the close of 1 November; the day before the first line, the
     * default for an account with none recorded, would be 31 October. */
    expect(field(/^As of/).value).toBe('2026-11-01')
    expect(field(/^Opening balance \(SAR\)/).value).toBe('20000.00')

    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: '20,000.50' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(state.set).toHaveBeenCalledTimes(1))
    expect(state.set).toHaveBeenCalledWith({ account: 'ANB Operating', openingBalanceHalalas: 2_000_050, asOf: '2026-11-01' })
  })

  it('and correcting the day leaves the amount where it was', async () => {
    const { dialog, field } = await openForm('ANB Operating', 'Change opening balance')
    fireEvent.change(field(/^As of/), { target: { value: '2026-10-31' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(state.set).toHaveBeenCalledTimes(1))
    expect(state.set).toHaveBeenCalledWith({ account: 'ANB Operating', openingBalanceHalalas: 2_000_000, asOf: '2026-10-31' })
  })

  it('opens empty on the amount for an account with none recorded', async () => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    expect(within(dialog).getByText('Set opening balance')).toBeInTheDocument()
    expect(field(/^Opening balance \(SAR\)/).value).toBe('')
  })

  it('opens on today in the workshop’s own zone for an account with no line yet', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    live(accounts().filter((a) => a.account === 'Al Rajhi Reserve').map((a) => ({ ...a, firstStatementDate: null, lastStatementDate: null, lineCount: 0 })))
    state.settings = {
      effective: vi.fn().mockResolvedValue({ settings: { timezone: 'America/New_York' }, sources: {}, branchId: null } as unknown as EffectiveOrgSettings),
    }
    renderWithProviders(<BankAccountManagement />, { role: 'accountant', route: '/bank-accounts' })
    await screen.findByText('Al Rajhi Reserve')
    fireEvent.click(within(rowOf('Al Rajhi Reserve')).getByRole('button', { name: 'Set opening balance' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect((within(dialog).getByLabelText(/^As of/) as HTMLInputElement).value).toBe('2026-12-17'))
  })

  it('sends a negative balance for an account that opens overdrawn', async () => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: '(1,200)' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(state.set).toHaveBeenCalledTimes(1))
    expect(state.set).toHaveBeenCalledWith({ account: 'Al Rajhi Reserve', openingBalanceHalalas: -120_000, asOf: '2026-09-09' })
  })

  it('opens on today for an account with no line yet', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T23:30:00Z'))
    const list = accounts().filter((a) => a.account === 'Al Rajhi Reserve').map((a) => ({ ...a, firstStatementDate: null, lastStatementDate: null, lineCount: 0 }))
    live(list)
    renderWithProviders(<BankAccountManagement />, { role: 'accountant', route: '/bank-accounts' })
    await screen.findByText('Al Rajhi Reserve')
    /* An account with no line shows no statement day, not an empty cell. */
    expect(within(rowOf('Al Rajhi Reserve')).getAllByText('—').length).toBeGreaterThan(0)

    fireEvent.click(within(rowOf('Al Rajhi Reserve')).getByRole('button', { name: 'Set opening balance' }))
    const dialog = await screen.findByRole('dialog')
    expect((within(dialog).getByLabelText(/^As of/) as HTMLInputElement).value).toBe('2026-12-18')
  })

  it.each([
    ['1.234', 'Enter the balance in riyals, with at most two decimals.'],
    ['1234,50', 'Enter the balance in riyals, with at most two decimals.'],
    ['abc', 'Enter the balance in riyals, with at most two decimals.'],
    ['', 'Enter the balance in riyals, with at most two decimals.'],
  ])('refuses "%s" on the field, and sends nothing', async (amount, message) => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: amount } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText(message)).toBeInTheDocument()
    expect(field(/^Opening balance \(SAR\)/)).toHaveAttribute('aria-invalid', 'true')
    expect(state.set).not.toHaveBeenCalled()
  })

  it('refuses a form with no day', async () => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: '500' } })
    fireEvent.change(field(/^As of/), { target: { value: '' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Choose the day the balance holds at the close of.')).toBeInTheDocument()
    expect(state.set).not.toHaveBeenCalled()
  })

  it('puts a refusal the server attributes to a field on that field, and keeps the form open', async () => {
    const { dialog, field } = await openForm('Al Rajhi Reserve')
    state.set.mockRejectedValueOnce(
      new RepositoryError('bad_request', 'expected a real calendar day', { field: 'asOf', status: 400 }),
    )
    fireEvent.change(field(/^Opening balance \(SAR\)/), { target: { value: '500' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('expected a real calendar day')).toBeInTheDocument()
    expect(field(/^As of/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('Opening balance recorded')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('names the account the balance is for, exactly as its lines carry it', async () => {
    const { dialog } = await openForm('RiyadPay Payroll', 'Change opening balance')
    expect(within(dialog).getByText('RiyadPay Payroll')).toBeInTheDocument()
  })
})
