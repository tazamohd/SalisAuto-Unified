/** Parts network lines, in demo mode (migration 0155).
 *
 *  On a live API the server owns the lines: it gives each request line an id,
 *  keeps the request, quotation and order headers as summaries of their lines,
 *  and totals a quotation by the contract's rule. The fixture backend stores a
 *  create input as it was sent, so without this a request created in demo mode
 *  would carry lines with no ids (nothing a quotation could name) and a header
 *  with no part name, and a row seeded with only the single-part fields would
 *  carry no `lines` at all. These functions shape a fixture row the way the
 *  server presents one, so every screen reads one row shape in both modes.
 *
 *  The repository layer does not import runtime values from `@salis/contract`
 *  (see `apis-customer.ts`), so the quotation-total rule is transcribed here
 *  from `partsNetworkQuotationCoverage`: Σ over the priced lines of
 *  min(requested, available) × unit price.
 *  `tests/unit/parts-network-shape-parity.test.ts` holds the two together. */
import type {
  PartsNetworkOrderLineRow,
  PartsNetworkOrderRow,
  PartsNetworkQuotationLineRow,
  PartsNetworkQuotationRow,
  PartsNetworkRequestLineRow,
  PartsNetworkRequestRow,
} from './rows'

type LineDraft = Partial<PartsNetworkRequestLineRow> & { partName?: string; qty?: number }

const SAR = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** `184000` → `"1,840 SAR"`, the contract's `formatSar`. */
function sarOf(halalas: number): string {
  return `${SAR.format(halalas / 100)} SAR`
}

/** A request row with ids on its lines and the header summarising them. The
 *  single-part fields stand for one line when no `lines` were sent. */
export function shapeRequest(
  row: PartsNetworkRequestRow,
  newId: () => string,
): PartsNetworkRequestRow {
  const drafts: LineDraft[] = Array.isArray(row.lines) && row.lines.length > 0
    ? row.lines
    : [{ partSku: row.partSku, partName: row.partName, partNumber: row.partNumber, qty: row.qty }]
  const lines = drafts.map((line, index): PartsNetworkRequestLineRow => ({
    id: line.id ?? newId(),
    lineNo: index + 1,
    partSku: line.partSku ?? null,
    partName: line.partName ?? '',
    partNumber: line.partNumber ?? null,
    qty: line.qty ?? 1,
    notes: line.notes ?? null,
  }))
  const first = lines[0]
  return {
    ...row,
    partSku: first?.partSku ?? null,
    partName: first?.partName ?? '',
    partNumber: first?.partNumber ?? null,
    qty: lines.reduce((sum, line) => sum + line.qty, 0),
    lines,
    lineCount: lines.length,
  }
}

/** The quotation total, by the contract's rule. A priced line naming no
 *  request line adds nothing. */
export function quotationTotalOf(
  requestLines: readonly { id: string; qty: number }[],
  quotationLines: readonly { requestLineId: string; unitPriceHalalas: number; qtyAvailable: number }[],
): number {
  const priced = new Map(quotationLines.map((line) => [line.requestLineId, line]))
  return requestLines.reduce((sum, requestLine) => {
    const quote = priced.get(requestLine.id)
    return quote ? sum + Math.min(requestLine.qty, quote.qtyAvailable) * quote.unitPriceHalalas : sum
  }, 0)
}

/** A quotation row with its priced lines and the summary header. A row given
 *  only the single price prices the request's one line, as the server does;
 *  `request` is null when the request is not in the fixtures, and then the
 *  single price names no line. */
export function shapeQuotation(
  row: PartsNetworkQuotationRow,
  request: PartsNetworkRequestRow | null,
  newId: () => string,
): PartsNetworkQuotationRow {
  const requestLines = request?.lines ?? []
  const sent = Array.isArray(row.lines) && row.lines.length > 0 ? row.lines : null
  const singleLine = requestLines.length === 1 ? requestLines[0] : undefined
  const lines: PartsNetworkQuotationLineRow[] = sent
    ? sent.map((line) => ({ ...line, id: line.id ?? newId() }))
    : singleLine
      ? [{ id: newId(), requestLineId: singleLine.id, unitPriceHalalas: row.unitPriceHalalas, qtyAvailable: row.qtyAvailable }]
      : []
  if (lines.length === 0) {
    return { ...row, lines, totalHalalas: row.totalHalalas ?? 0, total: sarOf(row.totalHalalas ?? 0) }
  }
  const totalHalalas = quotationTotalOf(requestLines, lines)
  /* The single-price form already is the header; only `lines` re-summarise. */
  if (!sent) return { ...row, lines, totalHalalas, total: sarOf(totalHalalas) }
  const lineNo = new Map(requestLines.map((line) => [line.id, line.lineNo]))
  const first = [...lines].sort(
    (a, b) => (lineNo.get(a.requestLineId) ?? Infinity) - (lineNo.get(b.requestLineId) ?? Infinity),
  )[0]!
  return {
    ...row,
    unitPriceHalalas: first.unitPriceHalalas,
    unitPrice: sarOf(first.unitPriceHalalas),
    qtyAvailable: lines.reduce((sum, line) => sum + line.qtyAvailable, 0),
    lines,
    totalHalalas,
    total: sarOf(totalHalalas),
  }
}

/** An order row with lines. One seeded with only the header is one line. */
export function shapeOrder(row: PartsNetworkOrderRow, newId: () => string): PartsNetworkOrderRow {
  if (Array.isArray(row.lines) && row.lines.length > 0) return row
  const line: PartsNetworkOrderLineRow = {
    id: newId(),
    requestLineId: null,
    lineNo: 1,
    partName: row.partName,
    qty: row.qty,
    unitPriceHalalas: row.unitPriceHalalas,
    totalHalalas: row.qty * row.unitPriceHalalas,
  }
  return { ...row, lines: [line] }
}
