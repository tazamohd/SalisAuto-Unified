import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FINANCE_GLOSSARY } from '@contract'
import { NAV } from '@/data/generated/nav'
import { navFor } from '@/data/rbac'
import { Sidebar } from '@/components/shell/Sidebar'
import { FinanceList } from '@/components/finance/FinanceList'
import { FinanceForm } from '@/components/finance/FinanceForm'
import { AccountingConfig } from '@/screens/accounting/AccountingConfig'
import { renderWithProviders } from './helpers/render'

/** The finance shell (finance F1-09, H1, H4, H6).
 *
 *  - the Accounting sidebar group reads as Odoo's six tabs, in order, with
 *    receivables, payables, budgets and cost centres inside them and their old
 *    routes unchanged; the tab headings come from the glossary in both
 *    languages;
 *  - the list view searches, filters, groups, keeps a favourite and exports
 *    what it shows;
 *  - the form view lays out a status rail, smart buttons and notebook tabs;
 *  - Configuration is real tabs over endpoints, not a grid of fixed cards. */

const { downloadCsv } = vi.hoisted(() => ({ downloadCsv: vi.fn() }))
vi.mock('@/screens/accounting/reporting', async () => {
  const actual = await vi.importActual<typeof import('@/screens/accounting/reporting')>('@/screens/accounting/reporting')
  return { ...actual, downloadCsv }
})

const accounting = () => NAV.find((g) => g.items.some((i) => i.section === 'tabCustomers'))

describe('the Accounting sidebar group', () => {
  it('is the six Odoo tabs in order', () => {
    const group = accounting()
    expect(group).toBeDefined()
    const sections = [...new Set(group!.items.map((i) => i.section))]
    expect(sections).toEqual(['tabCustomers', 'tabVendors', 'tabAccounting', 'tabReview', 'tabReporting', 'tabConfiguration'])
  })

  it('keeps receivables, payables, budgets and cost centres inside the tabs on their old routes', () => {
    const items = accounting()!.items
    const at = (label: string) => items.find((i) => i.label === label)
    expect(at('Accounts Receivable')?.section).toBe('tabCustomers')
    expect(at('Accounts Payable')?.section).toBe('tabVendors')
    expect(at('Budget Management')?.section).toBe('tabAccounting')
    expect(at('Cost Centers')?.section).toBe('tabAccounting')
    expect(at('Accounting Settings')?.route).toBe('/accounting/configuration')
    expect(at('Trial Balance')?.route).toBe('/trial-balance')
    expect(at('General Ledger')?.route).toBe('/general-ledger')
  })

  it('shows the accountant every tab heading, in both languages', () => {
    window.localStorage.clear()
    renderWithProviders(<Sidebar />, { role: 'accountant' })
    const headings = [...document.querySelectorAll('[data-nav-section]')].map((el) => el.textContent)
    expect(headings).toContain(`${FINANCE_GLOSSARY.tabCustomers.en} · ${FINANCE_GLOSSARY.tabCustomers.ar}`)
    expect(headings).toContain(`${FINANCE_GLOSSARY.tabConfiguration.en} · ${FINANCE_GLOSSARY.tabConfiguration.ar}`)
  })

  it('leaves a cashier-only role without the Configuration tab', () => {
    const items = navFor('frontdesk').flatMap((g) => g.items)
    expect(items.some((i) => i.label === 'Accounting Settings')).toBe(false)
  })
})

interface Row {
  id: string
  name: string
  kind: 'sale' | 'bank'
}
const ROWS: Row[] = [
  { id: '1', name: 'Customer Invoices', kind: 'sale' },
  { id: '2', name: 'Bank', kind: 'bank' },
  { id: '3', name: 'Point of Sale', kind: 'sale' },
]

function renderList() {
  return renderWithProviders(
    <FinanceList<Row>
      listId="test-journals"
      caption="Journals"
      rows={ROWS}
      rowKey={(r) => r.id}
      searchText={(r) => r.name}
      columns={[{ header: 'Name', cell: (r) => r.name }]}
      filters={[{ id: 'bank', label: 'Bank only', test: (r) => r.kind === 'bank' }]}
      groupBys={[{ id: 'kind', label: 'Kind', key: (r) => r.kind }]}
      exportColumns={[{ header: 'Name', value: (r) => r.name }]}
    />,
  )
}

describe('FinanceList', () => {
  beforeEach(() => {
    window.localStorage.clear()
    downloadCsv.mockReset()
  })

  it('searches, filters and groups the rows it is given', async () => {
    const user = userEvent.setup()
    renderList()
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'point')
    expect(screen.queryAllByText('Customer Invoices')).toHaveLength(0)
    expect(screen.getAllByText('Point of Sale').length).toBeGreaterThan(0)
    await user.clear(screen.getByRole('searchbox', { name: 'Search' }))

    await user.click(screen.getByRole('checkbox', { name: 'Bank only' }))
    expect(screen.queryAllByText('Point of Sale')).toHaveLength(0)
    await user.click(screen.getByText('Clear filters'))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Group By' }), 'kind')
    expect(screen.getByRole('heading', { name: /sale \(2\)/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /bank \(1\)/ })).toBeInTheDocument()
  })

  it('keeps a favourite in this browser and applies it again', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('checkbox', { name: 'Bank only' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Banks')
    await user.click(screen.getByRole('button', { name: /Save/ }))
    const stored = JSON.parse(window.localStorage.getItem('salis.finance-list.test-journals') ?? '[]')
    expect(stored).toEqual([{ name: 'Banks', search: '', filters: ['bank'], groupBy: '' }])

    await user.click(screen.getByText('Clear filters'))
    expect(screen.getAllByText('Point of Sale').length).toBeGreaterThan(0)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Favorites' }), 'Banks')
    expect(screen.queryAllByText('Point of Sale')).toHaveLength(0)
  })

  it('exports only the rows it shows', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('checkbox', { name: 'Bank only' }))
    await user.click(screen.getByRole('button', { name: /Export CSV/ }))
    expect(downloadCsv).toHaveBeenCalledTimes(1)
    const [name, csv] = downloadCsv.mock.calls[0] as [string, string]
    expect(name).toBe('test-journals.csv')
    expect(csv).toContain('Bank')
    expect(csv).not.toContain('Point of Sale')
  })
})

describe('FinanceForm', () => {
  it('lays out the status rail, the smart buttons and the notebook', async () => {
    const user = userEvent.setup()
    const open = vi.fn()
    renderWithProviders(
      <FinanceForm
        title="Customer Invoices"
        statuses={['Archived', 'Active']}
        status="Active"
        smartButtons={[{ id: 'items', icon: 'BookOpen', label: 'Journal items', value: 4, onClick: open }]}
        pages={[
          { id: 'main', label: 'Main', content: <p>main page</p> },
          { id: 'lines', label: 'Lines', content: <p>lines page</p> },
        ]}
      />,
    )
    expect(screen.getByRole('navigation', { name: 'Status' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Journal items/ }))
    expect(open).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('tab', { name: 'Lines' }))
    expect(screen.getByText('lines page')).toBeVisible()
  })
})

describe('Accounting → Configuration', () => {
  it('is tabs over the configuration records, with the Odoo import one link away', () => {
    window.localStorage.clear()
    renderWithProviders(<AccountingConfig />, { role: 'accountant', route: '/accounting/configuration' })
    for (const term of ['journals', 'taxes', 'paymentTerms', 'partners', 'defaultAccounts', 'accountGroups'] as const) {
      expect(screen.getByRole('tab', { name: FINANCE_GLOSSARY[term].en })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: /Import from Odoo/ })).toHaveAttribute('href', '/accounting/configuration/import-odoo')
  })
})
