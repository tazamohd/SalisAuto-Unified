import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderScreen } from './helpers/render'

/** Tax Management lists the organization's taxes (`accounting/taxes`, finance
 *  F1-06) above the output-VAT report, and lets a role with accounting create
 *  and edit them. The collection is substituted so the rows are the ones the
 *  server would send. */

const rows = vi.hoisted(() => ({
  accountTaxes: [] as Record<string, unknown>[],
  chartOfAccounts: [] as Record<string, unknown>[],
  invoices: [] as Record<string, unknown>[],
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

const tax = (over: Record<string, unknown>) => ({
  _id: 'T1',
  _version: 1,
  code: 'VAT15S',
  name: 'VAT 15% (Sales)',
  nameAr: 'ضريبة القيمة المضافة 15% (المبيعات)',
  typeTaxUse: 'sale',
  amountType: 'percent',
  amountBps: 1500,
  treatment: 'standard',
  accountId: 'A1',
  accountCode: '2100',
  refundAccountId: null,
  refundAccountCode: null,
  priceInclude: false,
  sequence: 0,
  active: true,
  ...over,
})

beforeEach(() => {
  rows.accountTaxes = [
    tax({}),
    tax({ _id: 'T2', code: 'VAT15P', name: 'VAT 15% (Purchases)', nameAr: 'ضريبة القيمة المضافة 15% (المشتريات)', typeTaxUse: 'purchase', accountCode: '1400' }),
    tax({ _id: 'T3', code: 'OLD5', name: 'Old five percent', nameAr: null, amountBps: 500, active: false, accountCode: null }),
  ]
})

afterEach(() => vi.clearAllMocks())

describe('the tax rates list', () => {
  it('shows each tax with its rate, what it applies to, its account and its state', async () => {
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant' })

    const table = screen.getByRole('table', { name: 'Tax rates' })
    const sale = within(table).getByRole('row', { name: /VAT15S/ })
    expect(within(sale).getByText('VAT 15% (Sales)')).toBeInTheDocument()
    expect(within(sale).getByText('15%')).toBeInTheDocument()
    expect(within(sale).getByText('Sales')).toBeInTheDocument()
    expect(within(sale).getByText('2100')).toBeInTheDocument()
    expect(within(sale).getByText('Active')).toBeInTheDocument()

    const archived = within(table).getByRole('row', { name: /OLD5/ })
    expect(within(archived).getByText('5%')).toBeInTheDocument()
    expect(within(archived).getByText('Archived')).toBeInTheDocument()
  })

  it('offers adding a tax to a role with accounting create, and opens the bilingual form', async () => {
    const user = userEvent.setup()
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant' })

    await user.click(screen.getByRole('button', { name: /Add Tax/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText(/Tax Name \(English\)/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Tax Name \(Arabic\)/)).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: /^Rate/ })).toHaveValue('15')
  })

  it('offers no way to add a tax to a role that cannot create in accounting', async () => {
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'callcenter' })
    expect(screen.queryByRole('button', { name: /Add Tax/ })).not.toBeInTheDocument()
  })

  it('shows the Arabic names and labels in Arabic mode', async () => {
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant', language: 'ar' })
    expect(screen.getByText('ضريبة القيمة المضافة 15% (المبيعات)')).toBeInTheDocument()
    expect(screen.getAllByText(arabic('Active')).length).toBeGreaterThan(0)
    expect(screen.getByRole('table', { name: arabic('Tax rates') })).toBeInTheDocument()
  })
})
