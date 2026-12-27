import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { JournalEntries } from '@/screens/accounting/Accounting'
import { JournalEntryFormModal } from '@/screens/accounting/JournalEntryFormModal'
import { RepositoryError } from '@/data/repository'
import type { Role } from '@/lib/rbac'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** FI6: cash and bank accounts do not go below zero unnoticed, and a manual
 *  journal entry can be reversed from the screen.
 *
 *  `chartOfAccounts.list` here honours the filter and the page, so an account
 *  past the first page is only found by a form that asks for all of them. */

const h = vi.hoisted(() => ({
  accounts: [] as Record<string, unknown>[],
  accountsFail: false,
  entries: [] as Record<string, unknown>[],
  createEntry: vi.fn(),
  entryLines: vi.fn(),
  reverseEntry: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: { page?: number; pageSize?: number; q?: string; filter?: Record<string, unknown> } = {}) {
      if (key === 'chartOfAccounts' && h.accountsFail) {
        throw new actual.RepositoryError('internal', 'Unavailable.', { status: 500 })
      }
      const { page = 1, pageSize = 25, q, filter = {} } = query
      const all = (key === 'chartOfAccounts' ? h.accounts : key === 'journalEntries' ? h.entries : [])
        .filter((row) => Object.entries(filter).every(([field, value]) => row[field] === value))
        .filter((row) => !q || [row.id, row.ref].some((value) => String(value).includes(q)))
      return {
        rows: all.slice((page - 1) * pageSize, page * pageSize),
        page: { page, pageSize, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / pageSize)) },
      }
    },
  })
  return { ...actual, isLive: true, repository: new Proxy({}, { get: (_target, key: string) => collection(key) }) }
})

vi.mock('@/screens/accounting/ledger-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/ledger-api')>()
  return {
    ...actual,
    ledgerWritable: true,
    ledger: {
      ...actual.ledger,
      periods: async () => ({ rows: [] }),
      createEntry: h.createEntry,
      entryLines: h.entryLines,
      reverseEntry: h.reverseEntry,
    },
  }
})

const account = (code: string, balanceHalalas: number, over: Record<string, unknown> = {}) => ({
  _id: `A${code}`, code, name: `Account ${code}`, nameAr: `حساب ${code}`, accountType: 'asset_cash', balanceHalalas, ...over,
})

const entry = (id: string, over: Record<string, unknown> = {}) => ({
  _id: `ID-${id}`, id, date: 'Dec 20, 2026', ref: '', narration: `Note ${id}`, debit: '100 SAR', credit: '100 SAR',
  status: 'posted', journal: 'MISC', journalId: 'J1', moveType: 'entry',
  source: null, reversed: false, reversedEntryId: null, ...over,
})

beforeEach(() => {
  h.accountsFail = false
  h.accounts = [account('1010', 100_00), account('6000', 0, { accountType: 'expense' })]
  h.entries = []
  h.createEntry.mockReset().mockResolvedValue({ code: 'MISC/2026/00009' })
  h.entryLines.mockReset().mockResolvedValue({
    rows: [
      { _id: 'L1', accountCode: '6000', accountName: 'Rent', debitHalalas: 100_00, creditHalalas: 0 },
      { _id: 'L2', accountCode: '1010', accountName: 'Main bank', debitHalalas: 0, creditHalalas: 100_00 },
    ],
  })
  h.reverseEntry.mockReset().mockImplementation(async () => {
    h.entries = [
      ...h.entries.map((row) => (row.id === 'MANUAL' ? { ...row, reversed: true } : row)),
      entry('MIRROR', { ref: 'MANUAL', source: 'reversal', reversedEntryId: 'ID-MANUAL' }),
    ]
    return { reversal: { code: 'MIRROR' }, original: 'MANUAL' }
  })
})

describe('posting an entry that would take cash below zero', () => {
  type Line = [code: string, side: 'Debit' | 'Credit', amount: string]

  function write(lines: Line[], language: 'en' | 'ar' = 'en') {
    const label = (source: string) => (language === 'ar' ? arabic(source) : source)
    const onPosted = vi.fn()
    renderWithProviders(<JournalEntryFormModal open onClose={() => {}} onPosted={onPosted} />, { role: 'accountant', language })
    fireEvent.change(screen.getByLabelText(label('What this entry is for')), { target: { value: 'Rent' } })
    for (let extra = 2; extra < lines.length; extra += 1) {
      fireEvent.click(screen.getByRole('button', { name: label('Add line') }))
    }
    lines.forEach(([code, side, amount], index) => {
      fireEvent.change(screen.getAllByLabelText(label('Account code'))[index]!, { target: { value: code } })
      fireEvent.change(screen.getAllByLabelText(label(side))[index]!, { target: { value: amount } })
    })
    fireEvent.click(screen.getByRole('button', { name: label('Post Entry') }))
    return onPosted
  }
  const TITLE = 'This entry takes an account below zero'
  const warning = () => screen.findByRole('dialog', { name: TITLE })
  const posted = () => waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1))
  const spend = (amount: string): Line[] => [['6000', 'Debit', amount], ['1010', 'Credit', amount]]

  it('names the account, its balance now and after, and posts once confirmed', async () => {
    const onPosted = write(spend('150.50'))
    const dialog = await warning()
    expect(dialog).toHaveTextContent('1010')
    expect(dialog).toHaveTextContent('Account 1010')
    expect(dialog).toHaveTextContent(/Balance now.*100/)
    expect(dialog).toHaveTextContent(/Balance after.*50\.50/)
    expect(dialog).not.toHaveTextContent('6000')
    expect(h.createEntry).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Post anyway' }))
    await posted()
    await waitFor(() => expect(onPosted).toHaveBeenCalledWith('MISC/2026/00009'))
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull()
  })

  it('posts nothing when the reader goes back, and keeps the form', async () => {
    write(spend('150'))
    fireEvent.click(within(await warning()).getByRole('button', { name: 'Go back' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull())
    expect(h.createEntry).not.toHaveBeenCalled()
    expect(screen.getAllByLabelText('Account code')[1]).toHaveValue('1010')
    expect(screen.getByRole('button', { name: 'Post Entry' })).toBeEnabled()
  })

  it.each<[string, Line[]]>([
    ['lands exactly on zero', spend('100')],
    ['stays above zero', spend('40')],
    ['nets off on the same account', [['1010', 'Credit', '150'], ['1010', 'Debit', '120'], ['6000', 'Debit', '30']]],
    ['puts money in', [['1010', 'Debit', '20'], ['6000', 'Credit', '20']]],
  ])('does not ask when the entry %s', async (_name, lines) => {
    write(lines)
    await posted()
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull()
  })

  it('does not name an account an entry lifts while it is still below zero', async () => {
    h.accounts = [account('1010', -500_00)]
    write([['1010', 'Debit', '100'], ['6000', 'Credit', '100']])
    await posted()
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull()
  })

  it('finds an account past the first page', async () => {
    h.accounts = [...Array.from({ length: 200 }, (_, i) => account(`B${i}`, 0)), account('1010', 100_00)]
    write(spend('150'))
    expect(await warning()).toHaveTextContent('1010')
  })

  it('says the balances were not checked, and still posts, when they cannot be read', async () => {
    h.accountsFail = true
    write(spend('150'))
    await posted()
    expect(
      await screen.findByText(/The cash and bank balances could not be read, so they were not checked\./),
    ).toBeInTheDocument()
  })

  it('asks in Arabic on a phone', async () => {
    setViewportWidth(390)
    write(spend('150'), 'ar')
    const dialog = await screen.findByRole('dialog', { name: arabic(TITLE) })
    expect(arabic(TITLE)).not.toBe(TITLE)
    expect(dialog).toHaveTextContent('حساب 1010')
    expect(within(dialog).getByRole('button', { name: arabic('Post anyway') })).toBeInTheDocument()
  })
})

describe('reversing an entry from the Journal Entries screen', () => {
  const open = async (role: Role, language: 'en' | 'ar' = 'en') => {
    renderWithProviders(<JournalEntries />, { role, language })
    await screen.findAllByText('MANUAL')
  }
  beforeEach(() => {
    h.entries = [
      entry('MANUAL'),
      entry('INVOICE', { source: 'invoice', moveType: 'out_invoice' }),
      entry('BILL', { source: 'supplier_bill' }),
      entry('OLD-MIRROR', { source: 'reversal', reversedEntryId: 'ID-UNDONE' }),
      entry('UNDONE', { reversed: true }),
      entry('PENDING', { status: 'pending' }),
    ]
  })

  it.each<Role>(['owner', 'accountant'])('offers it to the %s, on the untouched manual entry alone', async (role) => {
    await open(role)
    expect(screen.getAllByRole('button', { name: /^Reverse / }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Reverse MANUAL',
    ])
    expect(screen.getAllByText('Reversed')).toHaveLength(1)
  })

  it('never offers it to a manager', async () => {
    await open('manager')
    expect(screen.queryByRole('button', { name: /^Reverse/ })).toBeNull()
  })

  it('shows the lines, needs a reason, sends no date, and then shows both entries', async () => {
    await open('accountant')
    fireEvent.click(screen.getByRole('button', { name: 'Reverse MANUAL' }))
    const dialog = await screen.findByRole('dialog', { name: /Reverse this entry\?/ })
    expect(await within(dialog).findByText('Main bank', { exact: false })).toBeInTheDocument()
    expect(h.entryLines).toHaveBeenCalledWith('ID-MANUAL')
    const confirm = within(dialog).getByRole('button', { name: 'Reverse' })
    expect(confirm).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: ' Posted twice ' } })
    fireEvent.click(confirm)
    await waitFor(() => expect(h.reverseEntry).toHaveBeenCalledWith('ID-MANUAL', { reason: 'Posted twice' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    /* The list is searched for the original's number, which its mirror carries. */
    await waitFor(() => expect(screen.queryByText('INVOICE')).toBeNull())
    expect((await screen.findAllByText('MIRROR')).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /^Reverse / })).toBeNull()
  })

  it('shows a refusal in the server’s own words and stays open', async () => {
    h.reverseEntry.mockRejectedValue(new RepositoryError('conflict', 'MANUAL has already been reversed by MISC/2026/00002.', { status: 409 }))
    await open('owner')
    fireEvent.click(screen.getByRole('button', { name: 'Reverse MANUAL' }))
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByText('Main bank', { exact: false })
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Wrong account' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reverse' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('MANUAL has already been reversed by MISC/2026/00002.')
  })

  it('is on the phone card too, in Arabic', async () => {
    setViewportWidth(390)
    await open('accountant', 'ar')
    fireEvent.click(screen.getByRole('button', { name: `${arabic('Reverse')} MANUAL` }))
    expect(await screen.findByRole('dialog', { name: new RegExp(arabic('Reverse this entry?').replace('؟', '')) })).toBeInTheDocument()
  })
})
