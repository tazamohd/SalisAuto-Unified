import { describe, expect, it } from 'vitest'
import {
  PARTS_NETWORK_MAX_LINES,
  acceptQuotationBody,
  partsNetworkQuotationCoverage,
  partsNetworkQuotationCreate,
  partsNetworkQuotationUpdate,
  partsNetworkRequestCreate,
  partsNetworkRequestLinesOf,
  partsNetworkRequestSummary,
  partsNetworkRequestUpdate,
} from '../src'

const LINE_A = '01JPN0A0000000000000000A0A'
const LINE_B = '01JPN0B0000000000000000B0B'
const LINE_C = '01JPN0C0000000000000000C0C'
const REQUEST = '01JPNREQ000000000000000001'

describe('partsNetworkRequestCreate', () => {
  it('takes several part lines', () => {
    const parsed = partsNetworkRequestCreate.parse({
      lines: [
        { partName: 'Rear brake pads', partSku: 'BP-RR-221', qty: 1 },
        { partName: 'Cabin filter', qty: 2, notes: 'OEM only' },
      ],
    })
    expect(parsed.lines).toHaveLength(2)
  })

  it('still takes the single-part fields, as one line', () => {
    const parsed = partsNetworkRequestCreate.parse({ partName: 'Spark Plug Set', qty: 8 })
    expect(partsNetworkRequestLinesOf(parsed)).toEqual([{ partName: 'Spark Plug Set', qty: 8 }])
  })

  it('defaults the single-part quantity to one', () => {
    expect(partsNetworkRequestLinesOf({ partName: 'Fan belt' })).toEqual([{ partName: 'Fan belt', qty: 1 }])
  })

  it('refuses a request that names no part', () => {
    const result = partsNetworkRequestCreate.safeParse({ urgency: 'high' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['lines'])
  })

  it('refuses an empty line list and one over the ceiling', () => {
    expect(partsNetworkRequestCreate.safeParse({ lines: [] }).success).toBe(false)
    const tooMany = Array.from({ length: PARTS_NETWORK_MAX_LINES + 1 }, (_, i) => ({ partName: `P${i}`, qty: 1 }))
    expect(partsNetworkRequestCreate.safeParse({ lines: tooMany }).success).toBe(false)
  })

  it('refuses lines and the single-part fields together', () => {
    const result = partsNetworkRequestCreate.safeParse({
      partName: 'Brake pads',
      lines: [{ partName: 'Brake pads', qty: 1 }],
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['partName'])
  })

  it('refuses a line with no name or a quantity below one', () => {
    expect(partsNetworkRequestCreate.safeParse({ lines: [{ partName: '', qty: 1 }] }).success).toBe(false)
    expect(partsNetworkRequestCreate.safeParse({ lines: [{ partName: 'X', qty: 0 }] }).success).toBe(false)
    expect(partsNetworkRequestCreate.safeParse({ lines: [{ partName: 'X', qty: 1.5 }] }).success).toBe(false)
  })
})

describe('partsNetworkRequestUpdate', () => {
  it('takes an edit that names no part', () => {
    expect(partsNetworkRequestUpdate.safeParse({ status: 'cancelled' }).success).toBe(true)
  })

  it('takes a replacement line list, but not with the single-part fields', () => {
    expect(partsNetworkRequestUpdate.safeParse({ lines: [{ partName: 'X', qty: 2 }] }).success).toBe(true)
    expect(partsNetworkRequestUpdate.safeParse({ qty: 3, lines: [{ partName: 'X', qty: 2 }] }).success).toBe(false)
  })

  it('cannot relabel the direction', () => {
    const parsed = partsNetworkRequestUpdate.parse({ direction: 'incoming', notes: 'x' } as never)
    expect(parsed).not.toHaveProperty('direction')
  })
})

describe('partsNetworkRequestSummary', () => {
  it("is line 1's part and the quantity summed", () => {
    expect(
      partsNetworkRequestSummary([
        { partName: 'Rear brake pads', partSku: 'BP-RR-221', partNumber: '04466-33200', qty: 4 },
        { partName: 'Cabin filter', partSku: 'CF-TY-07', qty: 1 },
        { partName: 'Brake cleaner', qty: 2 },
      ]),
    ).toEqual({ partSku: 'BP-RR-221', partName: 'Rear brake pads', partNumber: '04466-33200', qty: 7 })
  })

  it('is null-filled for a line with no SKU or number', () => {
    expect(partsNetworkRequestSummary([{ partName: 'Wiper', qty: 2 }])).toEqual({
      partSku: null,
      partName: 'Wiper',
      partNumber: null,
      qty: 2,
    })
  })

  it('refuses no lines at all', () => {
    expect(() => partsNetworkRequestSummary([])).toThrow()
  })
})

describe('partsNetworkQuotationCreate', () => {
  it('prices the lines it can supply', () => {
    const parsed = partsNetworkQuotationCreate.parse({
      requestId: REQUEST,
      memberName: 'Al Jazira Auto Parts',
      lines: [
        { requestLineId: LINE_A, unitPriceHalalas: 18_500, qtyAvailable: 4 },
        { requestLineId: LINE_C, unitPriceHalalas: 2_200, qtyAvailable: 10 },
      ],
    })
    expect(parsed.lines).toHaveLength(2)
  })

  it('still takes a single price', () => {
    expect(
      partsNetworkQuotationCreate.safeParse({ requestId: REQUEST, memberName: 'M', unitPriceHalalas: 100 }).success,
    ).toBe(true)
  })

  it('refuses a quotation that prices nothing', () => {
    const result = partsNetworkQuotationCreate.safeParse({ requestId: REQUEST, memberName: 'M' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['lines'])
    expect(partsNetworkQuotationCreate.safeParse({ requestId: REQUEST, memberName: 'M', lines: [] }).success).toBe(false)
  })

  it('refuses the same line priced twice', () => {
    const result = partsNetworkQuotationCreate.safeParse({
      requestId: REQUEST,
      memberName: 'M',
      lines: [
        { requestLineId: LINE_A, unitPriceHalalas: 100, qtyAvailable: 1 },
        { requestLineId: LINE_A, unitPriceHalalas: 90, qtyAvailable: 1 },
      ],
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['lines', 1, 'requestLineId'])
  })

  it('refuses lines with a single price, a negative or fractional price, and a negative availability', () => {
    const line = { requestLineId: LINE_A, unitPriceHalalas: 100, qtyAvailable: 1 }
    const base = { requestId: REQUEST, memberName: 'M' }
    expect(partsNetworkQuotationCreate.safeParse({ ...base, lines: [line], unitPriceHalalas: 100 }).success).toBe(false)
    expect(partsNetworkQuotationCreate.safeParse({ ...base, lines: [{ ...line, unitPriceHalalas: -1 }] }).success).toBe(false)
    expect(partsNetworkQuotationCreate.safeParse({ ...base, lines: [{ ...line, unitPriceHalalas: 10.5 }] }).success).toBe(false)
    expect(partsNetworkQuotationCreate.safeParse({ ...base, lines: [{ ...line, qtyAvailable: -1 }] }).success).toBe(false)
  })

  it('takes no total and no status', () => {
    const parsed = partsNetworkQuotationCreate.parse({
      requestId: REQUEST,
      memberName: 'M',
      unitPriceHalalas: 100,
      totalHalalas: 1,
      status: 'accepted',
    } as never)
    expect(parsed).not.toHaveProperty('totalHalalas')
    expect(parsed).not.toHaveProperty('status')
  })
})

describe('partsNetworkQuotationUpdate', () => {
  it('can reject, withdraw or reprice, never accept', () => {
    expect(partsNetworkQuotationUpdate.safeParse({ status: 'rejected' }).success).toBe(true)
    expect(
      partsNetworkQuotationUpdate.safeParse({ lines: [{ requestLineId: LINE_B, unitPriceHalalas: 1, qtyAvailable: 1 }] })
        .success,
    ).toBe(true)
    expect(partsNetworkQuotationUpdate.safeParse({ status: 'accepted' }).success).toBe(false)
  })
})

describe('partsNetworkQuotationCoverage — the quotation-total rule', () => {
  const request = [
    { id: LINE_A, qty: 4 },
    { id: LINE_B, qty: 2 },
    { id: LINE_C, qty: 10 },
  ]

  it('totals min(requested, available) × price over the priced lines', () => {
    const coverage = partsNetworkQuotationCoverage(request, [
      { requestLineId: LINE_A, unitPriceHalalas: 18_500, qtyAvailable: 6 },
      { requestLineId: LINE_C, unitPriceHalalas: 2_200, qtyAvailable: 3 },
    ])
    /* A covered: 4 × 185. C short: 3 of 10 × 22. B not quoted: nothing. */
    expect(coverage.totalHalalas).toBe(4 * 18_500 + 3 * 2_200)
    expect(coverage.lines.map((l) => l.state)).toEqual(['quoted', 'not_quoted', 'short'])
    expect(coverage.lines.map((l) => l.orderableQty)).toEqual([4, 0, 3])
    expect(coverage).toMatchObject({ quotedLines: 2, shortLines: 1, missingLines: 1 })
  })

  it('reports a line priced at zero available as short, ordering none', () => {
    const coverage = partsNetworkQuotationCoverage([{ id: LINE_A, qty: 2 }], [
      { requestLineId: LINE_A, unitPriceHalalas: 500, qtyAvailable: 0 },
    ])
    expect(coverage.totalHalalas).toBe(0)
    expect(coverage.lines[0]).toMatchObject({ state: 'short', orderableQty: 0, unitPriceHalalas: 500 })
  })

  it('keeps the request line order and ignores a priced line naming no request line', () => {
    const coverage = partsNetworkQuotationCoverage(request, [
      { requestLineId: '01JPNSTRANGER0000000000000', unitPriceHalalas: 999, qtyAvailable: 9 },
      { requestLineId: LINE_B, unitPriceHalalas: 100, qtyAvailable: 2 },
    ])
    expect(coverage.lines.map((l) => l.requestLineId)).toEqual([LINE_A, LINE_B, LINE_C])
    expect(coverage.totalHalalas).toBe(200)
  })
})

describe('acceptQuotationBody', () => {
  it('takes no money', () => {
    const parsed = acceptQuotationBody.parse({ unitPriceHalalas: 1, totalHalalas: 1 } as never)
    expect(parsed).toEqual({})
  })

  it('takes one quantity or quantities per line, not both, and each line once', () => {
    expect(acceptQuotationBody.safeParse({ qty: 2 }).success).toBe(true)
    expect(acceptQuotationBody.safeParse({ lines: [{ requestLineId: LINE_A, qty: 2 }] }).success).toBe(true)
    expect(acceptQuotationBody.safeParse({ qty: 2, lines: [{ requestLineId: LINE_A, qty: 2 }] }).success).toBe(false)
    expect(
      acceptQuotationBody.safeParse({
        lines: [
          { requestLineId: LINE_A, qty: 2 },
          { requestLineId: LINE_A, qty: 1 },
        ],
      }).success,
    ).toBe(false)
    expect(acceptQuotationBody.safeParse({ lines: [{ requestLineId: LINE_A, qty: 0 }] }).success).toBe(false)
  })
})
