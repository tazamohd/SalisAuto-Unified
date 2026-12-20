import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { PartsWithoutCost, StockFigures, figuresFromCollection } from '@/screens/feature/inventory/stock-list'
import type { Part } from '@/screens/feature/inventory/part-row'
import { renderWithProviders } from './helpers/render'

/** The stock is valued at cost, and the parts nobody priced are counted
 *  (PP3).
 *
 *  The board used to move the valuation onto the sell price whenever any part
 *  had no cost on record, so the figure answered a different question from
 *  the one it was labelled with — and one unpriced part changed what the
 *  whole stock was worth. The stock is valued at cost now: a part with no
 *  cost counts as zero, and the count of those parts is reported so the
 *  screen can warn that the figure is a lower bound.
 */

function part(over: Partial<Part> = {}): Part {
  return {
    _id: 'part-ulid-1',
    id: 'PART-1',
    sku: 'SKU-1',
    name: 'Brake Pad Set',
    stock: 10,
    reorder: 2,
    price: '100.00 SAR',
    priceHalalas: 10_000,
    costHalalas: 5_000,
    reserved: 0,
    zoneCode: null,
    ...over,
  } as unknown as Part
}

describe('the stock valuation', () => {
  it('values the stock at cost, counting a part with no cost as zero', () => {
    const figures = figuresFromCollection(
      [part(), part({ sku: 'SKU-2', stock: 4, costHalalas: undefined })],
      false,
      false,
    )

    expect(figures.basis).toBe('cost')
    /* 10 units at 5 000 halalas, and the unpriced part's 4 units at nothing:
     * 50 000 halalas, not the 90 000 the sell price would have said. */
    expect(figures.valueHalalas).toBe(50_000)
    expect(figures.partsWithoutCost).toBe(1)
  })

  it('still keeps the cost away from a role that may not see it', () => {
    const figures = figuresFromCollection([part()], true, true)
    expect(figures.basis).toBe('units')
    expect(figures.valueHalalas).toBeNull()
    /* The count is not money, so it stays readable. */
    expect(figures.partsWithoutCost).toBe(0)
  })

  it('warns on the stock tile when a part carries no cost', () => {
    const figures = figuresFromCollection([part({ costHalalas: undefined })], false, false)

    renderWithProviders(
      <StockFigures
        figures={figures}
        hidePrice={false}
        filter="all"
        onFilter={() => {}}
        orders={{ count: 0, countIsLowerBound: false, totalHalalas: 0, isError: false }}
        ordersVisible
      />,
    )

    const tile = screen.getByRole('group', { name: 'Stock Value' })
    /* The warning names the count, so the reader knows how much of the stock
     * the figure says nothing about — one part, said in the singular. */
    expect(tile).toHaveTextContent('1 part has no cost on record')
    expect(tile).toHaveTextContent('At cost')
  })

  it('says nothing extra when every part carries a cost', () => {
    const figures = figuresFromCollection([part()], false, false)

    renderWithProviders(
      <StockFigures
        figures={figures}
        hidePrice={false}
        filter="all"
        onFilter={() => {}}
        orders={{ count: 0, countIsLowerBound: false, totalHalalas: 0, isError: false }}
        ordersVisible
      />,
    )

    const tile = screen.getByRole('group', { name: 'Stock Value' })
    expect(tile).toHaveTextContent('At cost')
    expect(tile).not.toHaveTextContent('no cost on record')
  })
})

/** The count of unpriced parts agrees with its number in both languages.
 *  English has one and many; Arabic has one, two, the plural for the CLDR
 *  "few" counts (3-10, 103-110) and the singular for "many" and "other"
 *  (11-99, 100-102). */
describe('the count of parts with no cost', () => {
  const said = (count: number, language: 'en' | 'ar') => {
    const { container, unmount } = renderWithProviders(<PartsWithoutCost count={count} />, { language })
    const text = container.textContent ?? ''
    unmount()
    return text
  }

  it('says one and many in English', () => {
    expect(said(1, 'en')).toBe('1 part has no cost on record')
    expect(said(2, 'en')).toBe('2 parts have no cost on record')
    expect(said(5, 'en')).toBe('5 parts have no cost on record')
    expect(said(12, 'en')).toBe('12 parts have no cost on record')
  })

  it('says one, two, few, many and other in Arabic', () => {
    expect(said(1, 'ar')).toBe('قطعة واحدة ليس لها تكلفة مسجّلة')
    expect(said(2, 'ar')).toBe('قطعتان ليس لهما تكلفة مسجّلة')
    expect(said(5, 'ar')).toBe('5 قطع ليس لها تكلفة مسجّلة')
    expect(said(10, 'ar')).toBe('10 قطع ليس لها تكلفة مسجّلة')
    expect(said(11, 'ar')).toBe('11 قطعة ليس لها تكلفة مسجّلة')
    expect(said(100, 'ar')).toBe('100 قطعة ليس لها تكلفة مسجّلة')
    expect(said(103, 'ar')).toBe('103 قطع ليس لها تكلفة مسجّلة')
  })
})
