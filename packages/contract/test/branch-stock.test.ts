import { describe, expect, it } from 'vitest'
import { branchStockQuery, movementCreate } from '../src/entities'
import { shelfDraw } from '../src/rules/inventory'

describe('shelfDraw', () => {
  it('takes from the branch shelf first, then from unallocated stock', () => {
    expect(shelfDraw({ qty: 3, branchHeld: 5, unallocated: 0, backorderable: false })).toEqual({
      fromBranch: 3,
      fromUnallocated: 0,
    })
    expect(shelfDraw({ qty: 7, branchHeld: 5, unallocated: 4, backorderable: false })).toEqual({
      fromBranch: 5,
      fromUnallocated: 2,
    })
  })

  it('refuses to reach another branch’s shelf', () => {
    const result = shelfDraw({ qty: 4, branchHeld: 1, unallocated: 2, backorderable: false })
    expect(result).toMatchObject({ code: 'rule_violated', field: 'qty' })
    expect('message' in result && result.message).toMatch(/Only 3 can be taken from here/)
  })

  it('lets a backorderable part run past zero into the unallocated remainder', () => {
    expect(shelfDraw({ qty: 4, branchHeld: 1, unallocated: 0, backorderable: true })).toEqual({
      fromBranch: 1,
      fromUnallocated: 3,
    })
  })

  it('uses only unallocated stock when no branch is named', () => {
    expect(shelfDraw({ qty: 2, branchHeld: null, unallocated: 2, backorderable: false })).toEqual({
      fromBranch: 0,
      fromUnallocated: 2,
    })
    expect(shelfDraw({ qty: 3, branchHeld: null, unallocated: 2, backorderable: false })).toMatchObject({
      code: 'rule_violated',
    })
  })
})

describe('movementCreate branch fields', () => {
  const branch = '01JBRANCH0000000000000000A'
  it('accepts a transfer from an explicit source or from unallocated stock', () => {
    expect(movementCreate.safeParse({ type: 'transfer', qty: 1, toBranchId: branch, fromBranchId: branch }).success).toBe(true)
    expect(movementCreate.safeParse({ type: 'transfer', qty: 1, toBranchId: branch, fromBranchId: null }).success).toBe(true)
  })

  it('keeps the source on transfers and the shelf on everything else', () => {
    const misplacedShelf = movementCreate.safeParse({ type: 'transfer', qty: 1, toBranchId: branch, branchId: branch })
    expect(misplacedShelf.success).toBe(false)
    const misplacedSource = movementCreate.safeParse({ type: 'in', qty: 1, fromBranchId: branch })
    expect(misplacedSource.success).toBe(false)
    expect(movementCreate.safeParse({ type: 'in', qty: 1, branchId: branch }).success).toBe(true)
  })
})

describe('branchStockQuery', () => {
  it('reads the low flag and pagination from query strings', () => {
    expect(branchStockQuery.parse({ low: 'true', limit: '20' })).toMatchObject({ low: true, limit: 20, offset: 0 })
    expect(branchStockQuery.parse({})).toMatchObject({ low: false, limit: 50 })
    expect(branchStockQuery.safeParse({ limit: '500' }).success).toBe(false)
  })
})
