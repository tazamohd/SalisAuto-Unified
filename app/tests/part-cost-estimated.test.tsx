import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { type Part } from '@/screens/feature/inventory/part-row'
import { PricingTab } from '@/screens/feature/inventory/tabs'

/** Task 3.3.1, decision D2. A part whose cost was filled from the last
 *  purchase price carries the server's flag, and the screen says so.
 *
 *  The number is not the point: a last price is not a current price, and a
 *  reader who took the figure for the books' cost would be misled. So the
 *  marker has to be there exactly when the server says it is an estimate —
 *  and in the reader's language. */
function partRow(overrides: Record<string, unknown> = {}): Part {
  return {
    _id: '01JPARTULID00000000000001',
    _version: 1,
    name: 'Oil filter',
    sku: 'OF-1',
    stock: 4,
    reorder: 10,
    price: '45 SAR',
    priceHalalas: 4500,
    costHalalas: 2750,
    reserved: 0,
    available: 4,
    ...overrides,
  } as unknown as Part
}

function renderPricing(parts: Part[], language?: 'en' | 'ar') {
  return renderWithProviders(
    <PricingTab
      parts={parts}
      loading={false}
      hidePrice={false}
      hideCost={false}
      query=""
      onQuery={() => {}}
    />,
    { role: 'owner', ...(language ? { language } : {}) },
  )
}

describe('the estimated-cost marker', () => {
  it('marks a cost that is an estimate', async () => {
    renderPricing([partRow({ costIsEstimated: true })])
    expect((await screen.findAllByText('Estimated')).length).toBeGreaterThan(0)
  })

  it('does not mark a cost the books carry', async () => {
    renderPricing([partRow({ costIsEstimated: false })])
    expect(screen.queryByText('Estimated')).toBeNull()
  })

  it('does not mark a part whose row does not say', async () => {
    renderPricing([partRow()])
    expect(screen.queryByText('Estimated')).toBeNull()
  })

  it('says it in Arabic too', async () => {
    renderPricing([partRow({ costIsEstimated: true })], 'ar')
    expect((await screen.findAllByText('تقديري')).length).toBeGreaterThan(0)
  })
})
