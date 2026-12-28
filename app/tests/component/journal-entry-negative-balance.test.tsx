import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { JournalEntryFormModal } from '@/screens/accounting/JournalEntryFormModal'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** A journal entry that would leave a bank or cash account below zero.
 *
 *  The server refuses it once and names the account. The form then offers one
 *  thing: post it anyway, knowingly. A changed entry has to be asked again. */

const h = vi.hoisted(() => ({ createEntry: vi.fn() }))

vi.mock('@/screens/accounting/ledger-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/ledger-api')>()
  return { ...actual, ledgerWritable: true, ledger: { ...actual.ledger, createEntry: h.createEntry } }
})

const REASON = { en: 'Account 1010 would stand at -100.00 SAR.', ar: 'سيصبح رصيد الحساب 1010 سالباً.' }
const asks = () =>
  new RepositoryError('rule_violated', REASON.en, { field: 'acknowledgeNegativeBalance', messages: REASON })

const type = (label: string, index: number, value: string) =>
  fireEvent.change(screen.getAllByLabelText(label)[index]!, { target: { value } })

/** A balanced 100.00 out of the bank, typed in and submitted once. */
async function submitted() {
  renderWithProviders(<JournalEntryFormModal open onClose={() => undefined} />, { role: 'accountant' })
  fireEvent.change(screen.getByLabelText('What this entry is for'), { target: { value: 'Audit adjustment' } })
  type('Account code', 0, '6000')
  type('Debit', 0, '100')
  type('Account code', 1, '1010')
  type('Credit', 1, '100')
  fireEvent.click(screen.getByRole('button', { name: 'Post Entry' }))
  await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1))
}

beforeEach(() => {
  h.createEntry.mockReset()
})

describe('posting an entry that overdraws a bank account', () => {
  it('shows why it was refused, and posts it only when told to', async () => {
    h.createEntry.mockRejectedValueOnce(asks()).mockResolvedValueOnce({ code: 'MISC-1', lines: [] })
    await submitted()
    expect(h.createEntry.mock.calls[0]![0]).not.toHaveProperty('acknowledgeNegativeBalance')

    expect(await screen.findByText(REASON.en)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Post with a negative balance' }))
    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(2))
    expect(h.createEntry.mock.calls[1]![0]).toMatchObject({ acknowledgeNegativeBalance: true })
  })

  it('asks again once the entry is changed', async () => {
    h.createEntry.mockRejectedValueOnce(asks())
    await submitted()
    await screen.findByRole('button', { name: 'Post with a negative balance' })
    type('Debit', 0, '250')
    expect(screen.getByRole('button', { name: 'Post Entry' })).toBeInTheDocument()
  })

  it('does not offer it for any other refusal', async () => {
    h.createEntry.mockRejectedValueOnce(new RepositoryError('rule_violated', 'That month is closed.'))
    await submitted()
    expect(await screen.findByText('That month is closed.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post Entry' })).toBeInTheDocument()
  })
})
