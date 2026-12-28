import { describe, expect, it } from 'vitest'
import { nextMovingAverageCost, partRequestDescriptionMatches } from '../src/rules/inventory'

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
