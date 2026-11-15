import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JournalsConfig } from '@/screens/accounting/config/JournalsConfig'
import { TaxesConfig } from '@/screens/accounting/config/TaxesConfig'
import { renderWithProviders } from './helpers/render'

/** Accounting → Configuration reads for an Auditor and writes for an
 *  Accountant (finance F1-09, H6 with F1). New needs `accounting:c` and a
 *  save needs `accounting:e`, the cells the server's registry checks; a role
 *  without them (the manager, an Auditor) sees the records read-only. The
 *  collections are substituted with the rows the server sends. */

const rows = vi.hoisted(() => ({
  accountJournals: [
    {
      _id: 'j1',
      code: 'BNK1',
      name: 'Bank',
      nameAr: 'البنك',
      type: 'bank',
      defaultAccountId: null,
      suspenseAccountId: null,
      profitAccountId: null,
      lossAccountId: null,
      cashBranchId: null,
      active: true,
    },
    {
      _id: 'j2',
      code: 'OLD',
      name: 'Old cash',
      nameAr: 'نقدية قديمة',
      type: 'cash',
      defaultAccountId: null,
      suspenseAccountId: null,
      profitAccountId: null,
      lossAccountId: null,
      cashBranchId: null,
      active: false,
    },
  ] as Record<string, unknown>[],
}))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: (rows as Record<string, unknown[]>)[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

describe('configuration permissions', () => {
  it('opens a journal read-only for an Auditor: no save, fields disabled', async () => {
    renderWithProviders(<JournalsConfig />, { role: 'manager' })
    await userEvent.click(screen.getAllByText('Bank')[0]!)
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
    expect(within(drawer).getByRole('textbox', { name: 'Name' })).toBeDisabled()
  })

  it('lets an Accountant edit and save the journal', async () => {
    renderWithProviders(<JournalsConfig />, { role: 'accountant' })
    await userEvent.click(screen.getAllByText('Bank')[0]!)
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('button', { name: /^Save/ })).toBeInTheDocument()
    expect(within(drawer).getByRole('textbox', { name: 'Name' })).toBeEnabled()
  })

  it('offers New tax to an Accountant only', () => {
    const { unmount } = renderWithProviders(<TaxesConfig />, { role: 'manager' })
    expect(screen.queryByRole('button', { name: /New/ })).not.toBeInTheDocument()
    unmount()
    renderWithProviders(<TaxesConfig />, { role: 'accountant' })
    expect(screen.getByRole('button', { name: /New/ })).toBeInTheDocument()
  })

  it('reads Active or Archived as alternatives: both chips show both journals', async () => {
    renderWithProviders(<JournalsConfig />, { role: 'accountant' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Active' }))
    expect(screen.queryAllByText('Old cash')).toHaveLength(0)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Archived' }))
    expect(screen.getAllByText('Bank').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Old cash').length).toBeGreaterThan(0)
  })
})
