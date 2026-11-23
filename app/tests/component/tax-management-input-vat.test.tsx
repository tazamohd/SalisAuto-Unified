import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { TaxManagement } from '@/screens/finance/TaxManagement'

/** TaxManagement's input-VAT card once the server records input VAT
 *  (BLK-013, Batch 4 pack S). `GET /accounting/tax/return` now reports
 *  `inputVatStatus: 'recorded'` with the VAT on posted supplier bills and a net
 *  payable. The screen shows those figures; against a payload that still says
 *  not modelled, the old card (pinned in finance-report-wiring.test.tsx) stays. */

const flags = vi.hoisted(() => ({ live: true }))
const finance = vi.hoisted(() => ({ tax: null as Record<string, unknown> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return flags.live
    },
    get financeReports() {
      return flags.live ? ({} as unknown) : null
    },
  }
})

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useInvoicesSummary: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
  useTaxReturn: () => ({ data: finance.tax, isLoading: false, error: null, refetch: () => undefined }),
  useTrialBalance: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
}))

beforeEach(() => {
  flags.live = true
  finance.tax = {
    range: { from: null, to: null },
    rateBps: 1500,
    invoiceCount: 3,
    taxableSalesHalalas: 500_000,
    grossSalesHalalas: 575_000,
    outputVatHalalas: 75_000,
    inputVatModelled: true,
    inputVatStatus: 'recorded',
    inputVatHalalas: 12_345,
    netVatPayableHalalas: 62_655,
  }
})

describe('TaxManagement — recorded input VAT', () => {
  it('shows the input VAT and the net payable the server computed', async () => {
    const { TaxManagement } = await import('@/screens/finance/TaxManagement')
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(screen.getByText('123.45 SAR')).toBeInTheDocument()
    expect(screen.getByText('626.55 SAR')).toBeInTheDocument()
    expect(screen.queryByText('Not modelled')).not.toBeInTheDocument()
  })
})
