import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen } from './helpers/render'

/** The invoice line editor names a tax and, for a role that may see the ledger,
 *  an income account per line (finance F1-06). The default sale tax is
 *  preselected, so a line left alone goes out taxed as it always was. */

const spies = vi.hoisted(() => ({ createInvoice: vi.fn(), issueInvoice: vi.fn() }))

vi.mock('@/screens/finance/api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/finance/api')>('@/screens/finance/api')
  return { ...actual, ...spies }
})

const rows = vi.hoisted(() => ({
  accountTaxes: [] as Record<string, unknown>[],
  chartOfAccounts: [] as Record<string, unknown>[],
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
  _id: 'TAX-STD',
  code: 'VAT15S',
  name: 'VAT 15% (Sales)',
  nameAr: null,
  typeTaxUse: 'sale',
  amountType: 'percent',
  amountBps: 1500,
  active: true,
  ...over,
})

beforeEach(() => {
  rows.accountTaxes = [
    tax({ _id: 'TAX-OTHER', code: 'AAA15', name: 'Another 15% sale tax' }),
    tax({}),
    tax({ _id: 'TAX-P', code: 'VAT15P', typeTaxUse: 'purchase' }),
    tax({ _id: 'TAX-5', code: 'VAT5', amountBps: 500 }),
  ]
  rows.chartOfAccounts = [
    { _id: 'ACC-4000', code: '4000', name: 'Labour Revenue', nameAr: 'إيرادات العمالة', type: 'Revenue', accountType: 'income' },
    { _id: 'ACC-1100', code: '1100', name: 'Receivables', type: 'Assets', accountType: 'asset_receivable' },
  ]
  spies.createInvoice.mockResolvedValue({ _id: 'X', id: 'INV-1', subtotalHalalas: 1, taxHalalas: 0, discountHalalas: 0, totalHalalas: 1 })
})

afterEach(() => vi.clearAllMocks())

describe('the invoice line editor', () => {
  it('offers only the 15% sale taxes the server accepts, with the default preselected on every line', async () => {
    const user = userEvent.setup()
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderScreen(InvoiceCreate, { role: 'accountant' })

    // A new invoice starts with one empty line; add a second so "every line"
    // covers a freshly added one too.
    await user.click(screen.getByRole('button', { name: /Add Line/ }))
    const selects = screen.getAllByRole('combobox', { name: 'Tax' })
    expect(selects.length).toBe(2)
    for (const select of selects) {
      expect(select).toHaveValue('TAX-STD')
      const options = Array.from((select as HTMLSelectElement).options).map((o) => o.textContent)
      expect(options).toEqual(['AAA15 · Another 15% sale tax', 'VAT15S · VAT 15% (Sales)'])
    }
  })

  it('sends the default tax with each line, and an income account only when one is chosen', async () => {
    const user = userEvent.setup()
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    renderScreen(InvoiceCreate, { role: 'accountant' })

    await user.type(screen.getByLabelText(/Customer/), 'Ahmed Al-Rashid')
    // Fill the opening empty line, choose its income account, then add and
    // fill a second line that keeps the defaults.
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Front brake pads')
    await user.type(screen.getByRole('textbox', { name: 'Unit Price' }), '310')
    await user.selectOptions(screen.getAllByRole('combobox', { name: 'Income account' })[0]!, 'ACC-4000')
    await user.click(screen.getByRole('button', { name: /Add Line/ }))
    await user.type(screen.getAllByRole('textbox', { name: 'Description' })[1]!, 'Diagnostics')
    await user.type(screen.getAllByRole('textbox', { name: 'Unit Price' })[1]!, '225')
    await user.click(screen.getByRole('button', { name: /Save Draft/ }))

    await waitFor(() => expect(spies.createInvoice).toHaveBeenCalledTimes(1))
    const [input] = spies.createInvoice.mock.calls[0]
    expect(input.lines[0]).toMatchObject({ taxId: 'TAX-STD', incomeAccountId: 'ACC-4000' })
    expect(input.lines[1]).toMatchObject({ taxId: 'TAX-STD' })
    expect(input.lines[1]).not.toHaveProperty('incomeAccountId')
  })

  it('lists income accounts only, and hides the choice from a role that cannot view the ledger', async () => {
    const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')
    const first = renderScreen(InvoiceCreate, { role: 'accountant' })
    const income = screen.getAllByRole('combobox', { name: 'Income account' })[0] as HTMLSelectElement
    expect(Array.from(income.options).map((o) => o.textContent)).toEqual([
      'Income account: by line kind',
      '4000 · Labour Revenue',
    ])
    first.unmount()

    renderScreen(InvoiceCreate, { role: 'advisor' })
    expect(screen.queryByRole('combobox', { name: 'Income account' })).not.toBeInTheDocument()
  })
})
