import { describe, expect, it } from 'vitest'
import { partsNetworkQuotationCoverage, partsNetworkRequestSummary } from '@contract'
import {
  quotationTotalOf,
  shapeQuotation,
  shapeRequest,
} from '@/data/repository/parts-network-shape'
import type { PartsNetworkQuotationRow, PartsNetworkRequestRow } from '@/data/repository'

/** `parts-network-shape.ts` transcribes the quotation-total rule and the
 *  request summary, because the repository layer imports no runtime values
 *  from the contract. These cases hold the copy to the contract, so demo mode
 *  cannot total a quotation differently from the server. */
let seq = 0
const newId = () => `demo_line_${++seq}`

const REQUEST_LINES = [
  { id: 'L1', qty: 4 },
  { id: 'L2', qty: 2 },
  { id: 'L3', qty: 10 },
  { id: 'L4', qty: 1 },
]

const QUOTES = [
  [],
  [{ requestLineId: 'L1', unitPriceHalalas: 18_500, qtyAvailable: 6 }],
  [
    { requestLineId: 'L1', unitPriceHalalas: 18_500, qtyAvailable: 4 },
    { requestLineId: 'L3', unitPriceHalalas: 2_200, qtyAvailable: 3 },
  ],
  [
    { requestLineId: 'L2', unitPriceHalalas: 999, qtyAvailable: 0 },
    { requestLineId: 'L4', unitPriceHalalas: 0, qtyAvailable: 9 },
    { requestLineId: 'STRANGER', unitPriceHalalas: 5_000, qtyAvailable: 5 },
  ],
]

describe('parts network demo shaping — contract parity', () => {
  it.each(QUOTES.map((lines, i) => [i, lines] as const))('totals quote %i as the contract does', (_, lines) => {
    expect(quotationTotalOf(REQUEST_LINES, lines)).toBe(
      partsNetworkQuotationCoverage(REQUEST_LINES, lines).totalHalalas,
    )
  })

  it('summarises a request header as the contract does', () => {
    const lines = [
      { partName: 'Rear pads', partSku: 'BP-RR-221', partNumber: '04466-33200', qty: 4 },
      { partName: 'Cabin filter', qty: 1 },
    ]
    const shaped = shapeRequest({ lines } as unknown as PartsNetworkRequestRow, newId)
    expect({
      partSku: shaped.partSku,
      partName: shaped.partName,
      partNumber: shaped.partNumber,
      qty: shaped.qty,
    }).toEqual(partsNetworkRequestSummary(lines))
    expect(shaped.lines.map((l) => [l.lineNo, typeof l.id])).toEqual([
      [1, 'string'],
      [2, 'string'],
    ])
    expect(shaped.lineCount).toBe(2)
  })

  it("prices a one-line request's line from the single-price form, as the server does", () => {
    const request = shapeRequest({ partName: 'Fan belt', qty: 3 } as unknown as PartsNetworkRequestRow, newId)
    const quote = shapeQuotation(
      { requestId: 'R', unitPriceHalalas: 4_000, unitPrice: '40 SAR', qtyAvailable: 2 } as unknown as PartsNetworkQuotationRow,
      request,
      newId,
    )
    expect(quote.lines).toEqual([
      { id: expect.any(String), requestLineId: request.lines[0]!.id, unitPriceHalalas: 4_000, qtyAvailable: 2 },
    ])
    expect(quote.totalHalalas).toBe(8_000)
    expect(quote.total).toBe('80 SAR')
  })
})
