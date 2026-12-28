import { describe, expect, it } from 'vitest'
import {
  nextMovingAverageCost,
  partRequestDescriptionMatches,
  sellsBelowCost,
  uncoveredIssuedQty,
} from '../src/rules/inventory'

describe('nextMovingAverageCost', () => {
  it('adopts the receipt cost when an empty part has no valuation basis', () => {
    expect(nextMovingAverageCost({
      onHand: 0,
      costHalalas: null,
      incomingQty: 3,
      incomingUnitCostHalalas: 1_250,
    })).toBe(1_250)
  })

  it('averages known existing stock and a stated inbound cost', () => {
    expect(nextMovingAverageCost({
      onHand: 2,
      costHalalas: 1_000,
      incomingQty: 2,
      incomingUnitCostHalalas: 2_000,
    })).toBe(1_500)
  })

  it('rounds a fractional halala to the nearest whole halala', () => {
    expect(nextMovingAverageCost({
      onHand: 1,
      costHalalas: 1_000,
      incomingQty: 2,
      incomingUnitCostHalalas: 1_250,
    })).toBe(1_167)
  })

  it('does not invent a cost for existing stock whose value is unknown', () => {
    expect(nextMovingAverageCost({
      onHand: 4,
      costHalalas: null,
      incomingQty: 3,
      incomingUnitCostHalalas: 1_250,
    })).toBeNull()
  })

  it('leaves the existing basis unchanged across a negative-stock receipt', () => {
    expect(nextMovingAverageCost({
      onHand: -2,
      costHalalas: 900,
      incomingQty: 3,
      incomingUnitCostHalalas: 1_250,
    })).toBe(900)
  })
})


describe('partRequestDescriptionMatches', () => {
  it('treats the same part name typed with different case, spacing or punctuation as a match', () => {
    expect(partRequestDescriptionMatches('Brake pads — front', 'Brake Pads (Front)')).toBe(true)
    expect(partRequestDescriptionMatches('BRAKE PADS FRONT', 'Brake Pads (Front)')).toBe(true)
    expect(partRequestDescriptionMatches('Brake Pads (Front)', 'Brake pads (front)')).toBe(true)
  })

  it('refuses a description that names a different part from the SKU it carries', () => {
    expect(partRequestDescriptionMatches('Air filter', 'Brake Pads (Front)')).toBe(false)
    expect(partRequestDescriptionMatches('Air filter', 'Oil Filter (Universal)')).toBe(false)
  })

  it('never matches an empty description or an empty part name', () => {
    expect(partRequestDescriptionMatches('   ', 'Brake Pads (Front)')).toBe(false)
    expect(partRequestDescriptionMatches('Air filter', '   ')).toBe(false)
  })
})

describe('uncoveredIssuedQty', () => {
  it('leaves nothing uncovered when the estimate quotes the part and the quantity', () => {
    expect(uncoveredIssuedQty([{ partSku: 'BP-1', qty: 2 }], [{ sku: 'bp-1 ', qty: 2 }])).toEqual([0])
  })

  it('counts only the units past the quoted quantity, on the last issue', () => {
    expect(uncoveredIssuedQty(
      [{ partSku: 'BP-1', qty: 2 }],
      [{ sku: 'BP-1', qty: 1 }, { sku: 'BP-1', qty: 2 }],
    )).toEqual([0, 1])
  })

  it('adds up the same part quoted on two lines', () => {
    expect(uncoveredIssuedQty(
      [{ partSku: 'BP-1', qty: 1 }, { partSku: 'BP-1', qty: 1 }],
      [{ sku: 'BP-1', qty: 2 }],
    )).toEqual([0])
  })

  it('covers nothing with a line or a part that names no SKU', () => {
    expect(uncoveredIssuedQty([{ partSku: null, qty: 5 }], [{ sku: null, qty: 1 }, { sku: 'X', qty: 1 }])).toEqual([1, 1])
  })
})

describe('sellsBelowCost', () => {
  it('is true only when the price is under a known cost', () => {
    expect(sellsBelowCost(999, 1_000)).toBe(true)
    expect(sellsBelowCost(1_000, 1_000)).toBe(false)
  })

  it('says nothing while either figure is unknown', () => {
    expect(sellsBelowCost(1, null)).toBe(false)
    expect(sellsBelowCost(undefined, 1_000)).toBe(false)
  })
})
