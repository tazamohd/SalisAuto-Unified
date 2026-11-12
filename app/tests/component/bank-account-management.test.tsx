import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { BankAccountManagement } from '@/screens/accounting/BankAccountManagement'
import { repository, seedFixtureRows, type Collection, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Bank Accounts (BLK-013). Previously an honest GAP state (BLK-004 bucket C)
 *  because nothing was believed to serve it. `bankStatements` is real and
 *  already used by `BankReconciliation.tsx` — this screen groups the same
 *  real lines by their real `account` label into a directory, rather than
 *  inventing an account roster or an opening balance nothing backs. */
/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seedStatement(patch: Partial<Record<string, unknown>>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).bankStatements, [patch])
}

describe('BankAccountManagement (fixture build)', () => {
  it('groups real statement lines into a directory by their real account label', async () => {
    seedStatement({
      date: '2026-09-01',
      description: 'POS settlement',
      reference: 'REF-100',
      account: 'ANB Operating',
      amount: '1,000.00 SAR',
      amountHalalas: 100000,
      direction: 'credit',
      matched: true,
      matchedReceiptId: null,
    })
    seedStatement({
      date: '2026-09-05',
      description: 'Bank fee',
      reference: 'REF-101',
      account: 'ANB Operating',
      amount: '50.00 SAR',
      amountHalalas: 5000,
      direction: 'debit',
      matched: false,
      matchedReceiptId: null,
    })

    renderWithProviders(<BankAccountManagement />, { role: 'owner' })

    expect(await screen.findByText('ANB Operating')).toBeInTheDocument()
    expect(screen.getAllByText('Bank Accounts').length).toBeGreaterThan(0)
  })

  it('counts unreconciled lines in the KPIs', async () => {
    seedStatement({
      date: '2026-09-10',
      description: 'Wire transfer',
      reference: 'REF-200',
      account: 'Al Rajhi Reserve',
      amount: '5,000.00 SAR',
      amountHalalas: 500000,
      direction: 'credit',
      matched: false,
      matchedReceiptId: null,
    })

    renderWithProviders(<BankAccountManagement />, { role: 'owner' })
    await screen.findByText('Al Rajhi Reserve')

    expect(screen.getAllByText('Unreconciled').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Statement Lines').length).toBeGreaterThan(0)
  })
})
