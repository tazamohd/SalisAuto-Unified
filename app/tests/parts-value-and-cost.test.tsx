import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { InventoryReports } from '@/screens/feature/InventoryReports'
import { PricingTab } from '@/screens/feature/inventory/tabs'
import { IssuedPartRows } from '@/screens/workshop/issued-parts'
import type { Part } from '@/screens/feature/inventory/part-row'
import type { InventoryValuation } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** What the stock is worth, and what is said about a price below cost.
 *
 *  The pricing tab and the report used to multiply the sell price by the
 *  quantity and call it the stock value. It is the cost where the role may see
 *  it, unknown where no cost is on record, and "Retail value" otherwise. */

const part = (over: Record<string, unknown>): Part =>
  ({
    _id: String(over.sku),
    id: over.sku,
    name: over.sku,
    stock: 10,
    reorder: 2,
    price: '100.00 SAR',
    priceHalalas: 10_000,
    ...over,
  }) as unknown as Part

const PARTS = [
  part({ sku: 'WITH-COST', costHalalas: 6_000 }),
  part({ sku: 'NO-COST', costHalalas: null }),
  part({ sku: 'BELOW', costHalalas: 12_000, stock: 1 }),
]

const valuation = (over: Partial<InventoryValuation> = {}): InventoryValuation => ({
  asOf: '2026-12-28',
  trackedSkus: 3,
  unitsOnHand: 21,
  unitsReserved: 0,
  unitsAvailable: 21,
  lowCount: 0,
  outCount: 0,
  inStockCount: 3,
  costValueHalalas: 4_321_000,
  retailValueHalalas: 9_000_000,
  basis: 'cost',
  partsWithoutCost: 1,
  ...over,
})

const rowOf = (name: string) => screen.getAllByText(name)[0]!.closest('tr') as HTMLElement

describe('the prices tab', () => {
  const props = { parts: PARTS, loading: false, query: '', onQuery: () => {} }

  it('values each part at cost, leaves an unknown cost unknown, and warns below cost', () => {
    renderWithProviders(<PricingTab {...props} hidePrice={false} hideCost={false} />, { role: 'owner' })
    expect(screen.getByRole('columnheader', { name: 'Stock Value' })).toBeInTheDocument()
    expect(rowOf('WITH-COST')).toHaveTextContent('600.00')
    /* The sell-price product would have read 1,000.00. */
    expect(rowOf('NO-COST')).not.toHaveTextContent('1,000.00')
    expect(within(rowOf('BELOW')).getByText('This sell price is below the cost.')).toBeInTheDocument()
    expect(within(rowOf('WITH-COST')).queryByText('This sell price is below the cost.')).toBeNull()
  })

  it('says nothing about cost to a role that may not see it', () => {
    renderWithProviders(<PricingTab {...props} hidePrice={false} hideCost />, { role: 'advisor' })
    expect(screen.queryByText('This sell price is below the cost.')).toBeNull()
    expect(screen.queryByText('Stock Value')).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Retail value' })).toBeInTheDocument()
  })
})

describe('the inventory report total', () => {
  it("is the server's valuation at cost, and says which parts it leaves out", async () => {
    renderWithProviders(<InventoryReports api={null} reports={{ valuation: async () => valuation() }} />, { role: 'owner' })
    expect(await screen.findByText('43,210.00')).toBeInTheDocument()
    expect(screen.getByText('On hand at cost')).toBeInTheDocument()
    expect(screen.getByText(/The stock value leaves them out\./)).toBeInTheDocument()
  })

  it('is unknown, not zero, when no part has a cost', async () => {
    const read = vi.fn(async () => valuation({ costValueHalalas: 0, partsWithoutCost: 3 }))
    renderWithProviders(<InventoryReports api={null} reports={{ valuation: read }} />, { role: 'owner' })
    await screen.findByText(/The stock value leaves them out\./)
    expect(screen.getByText('Stock Value').closest('div')!.parentElement).toHaveTextContent('—')
    expect(screen.queryByText('0.00')).toBeNull()
  })
})

describe('issued parts on a job', () => {
  const issued = (over: Record<string, unknown>) =>
    ({ id: String(over.description), partSku: 'SKU', issuedPartSku: 'SKU', qty: 3, ...over }) as never

  it('labels a part no approved estimate covers, with how many units', () => {
    renderWithProviders(
      <IssuedPartRows
        rows={[
          issued({ description: 'Covered', notOnEstimateQty: 0 }),
          issued({ description: 'Partly', notOnEstimateQty: 1 }),
        ]}
      />,
    )
    const item = (name: string) => screen.getByText(name).closest('li') as HTMLElement
    expect(within(item('Partly')).getByText('Not on an estimate')).toBeInTheDocument()
    expect(within(item('Partly')).getByText('1 / 3')).toBeInTheDocument()
    expect(within(item('Covered')).queryByText('Not on an estimate')).toBeNull()
  })
})
