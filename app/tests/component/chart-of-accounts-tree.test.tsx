import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccountTree } from '@/screens/accounting/Accounting'
import type { AccountGroupRow, AccountRow } from '@/data/repository/rows-accounts'
import { renderWithProviders } from '../helpers/render'

/** The chart of accounts tree (finance F1-01): groups by code-prefix range,
 *  nested by parent, hold their accounts, and a group's balance is the sum of
 *  every account beneath it, in halalas. */

const groups: AccountGroupRow[] = [
  { _id: 'G-ASSETS', codePrefixStart: '1', codePrefixEnd: '1', name: 'Assets', nameAr: 'الأصول', parentId: null },
  { _id: 'G-RECV', codePrefixStart: '11', codePrefixEnd: '11', name: 'Receivables', nameAr: 'الذمم المدينة', parentId: 'G-ASSETS' },
]

const account = (code: string, name: string, balanceHalalas: number, extra: Partial<AccountRow> = {}): AccountRow => ({
  _id: `A-${code}`,
  code,
  name,
  type: 'Assets',
  balance: '',
  children: 0,
  accountType: 'asset_current',
  balanceHalalas,
  ...extra,
})

const accounts: AccountRow[] = [
  /* No groupId: placed in the narrowest covering group, `1`. */
  account('1000', 'Cash & Bank', 100_00, { accountType: 'asset_cash' }),
  /* Named group. */
  account('1100', 'Accounts Receivable', 250_50, { groupId: 'G-RECV', accountType: 'asset_receivable' }),
  /* No groupId, inside `11`: the narrowest group wins over `1`. */
  account('1150', 'Insurance Claims Receivable', 49_50, { accountType: 'asset_receivable' }),
  /* Covered by no group: top level. */
  account('2000', 'Accounts Payable', 75_00, { type: 'Liabilities', accountType: 'liability_payable' }),
]

const order = (container: HTMLElement) =>
  [...container.querySelectorAll('li')].map((li) => li.dataset.group ?? li.dataset.code)

describe('AccountTree', () => {
  it('nests groups and places each account in its group, sorted by code', () => {
    const { container } = renderWithProviders(<AccountTree groups={groups} accounts={accounts} />)
    expect(order(container)).toEqual(['G-ASSETS', '1000', 'G-RECV', '1100', '1150', '2000'])
  })

  it('rolls each group’s balance up from every account beneath it', () => {
    const { container } = renderWithProviders(<AccountTree groups={groups} accounts={accounts} />)
    const row = (key: string) => container.querySelector<HTMLElement>(`li[data-group="${key}"]`)!
    /* 250.50 + 49.50 */
    expect(within(row('G-RECV')).getByText('300.00 SAR')).toBeInTheDocument()
    /* 100.00 + 300.00 */
    expect(within(row('G-ASSETS')).getByText('400.00 SAR')).toBeInTheDocument()
  })

  it('collapsing a group hides what it holds but keeps its total', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<AccountTree groups={groups} accounts={accounts} />)
    await user.click(screen.getByRole('button', { name: 'Collapse group Receivables' }))
    expect(order(container)).toEqual(['G-ASSETS', '1000', 'G-RECV', '2000'])
    const recv = container.querySelector<HTMLElement>('li[data-group="G-RECV"]')!
    expect(within(recv).getByText('300.00 SAR')).toBeInTheDocument()
  })

  it('hides filtered-out accounts, and groups left empty, without changing the roll-up', () => {
    const { container } = renderWithProviders(
      <AccountTree groups={groups} accounts={accounts} keep={(a) => a.code !== '1100' && a.code !== '1150'} />,
    )
    expect(order(container)).toEqual(['G-ASSETS', '1000', '2000'])
    const assets = container.querySelector<HTMLElement>('li[data-group="G-ASSETS"]')!
    expect(within(assets).getByText('400.00 SAR')).toBeInTheDocument()
  })

  it('keeps an empty group listed, so it can be opened, until a search is on', () => {
    const empty: AccountGroupRow = {
      _id: 'G-EMPTY',
      codePrefixStart: '3',
      codePrefixEnd: '3',
      name: 'Equity',
      nameAr: 'حقوق الملكية',
      parentId: null,
    }
    const { container, unmount } = renderWithProviders(<AccountTree groups={[...groups, empty]} accounts={accounts} />)
    expect(order(container)).toContain('G-EMPTY')
    unmount()

    const searched = renderWithProviders(
      <AccountTree groups={[...groups, empty]} accounts={accounts} keep={(a) => a.code === '1000'} searching />,
    )
    expect(order(searched.container)).toEqual(['G-ASSETS', '1000'])
  })

  it('shows Arabic names and Odoo’s Arabic type labels in Arabic', () => {
    renderWithProviders(<AccountTree groups={groups} accounts={accounts} />, { language: 'ar' })
    expect(screen.getByText('الذمم المدينة')).toBeInTheDocument()
    expect(screen.getAllByText('مستحق القبض')).toHaveLength(2)
    expect(screen.getByText('البنك والنقد')).toBeInTheDocument()
  })
})
