import { describe, expect, it } from 'vitest'
import { nextMovingAverageCost } from '../src/rules/inventory'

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
