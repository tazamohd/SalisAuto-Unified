/** How a document's header figures spread over its lines (finance F1-06).
 *
 *  An invoice stores its subtotal rounded once from the exact sum of
 *  `qty × price` (`computeInvoiceTotals`). A posting that writes one income
 *  line per document line must still add up to that subtotal to the halala, so
 *  each line's amount is the difference of two running roundings: line `i` is
 *  `round(cumulative exact value through i) − round(cumulative through i−1)`.
 *  The last cumulative value is the subtotal itself, so the lines always sum
 *  to it, and each line is within one halala of its own exact value.
 *
 *  Pure integer arithmetic (BigInt), as `money.ts`.
 */
import { QTY_SCALE } from '../primitives'
import { quantityToMilli, type LineInput } from './money'

function divHalfUp(n: bigint, d: bigint): bigint {
  const negative = n < 0n
  const abs = negative ? -n : n
  const q = (abs + d / 2n) / d
  return negative ? -q : q
}

/** Each line's gross amount in halalas (before the header discount), summing
 *  exactly to the subtotal `computeInvoiceTotals` reports for the same lines.
 *
 *  `subtotalHalalas`, when given, is the figure the document stored; the last
 *  line absorbs any difference (a credit note's subtotal is the difference of
 *  two cumulative roundings over the invoice's lines, so it can sit a halala
 *  from the rounding of its own lines). For an invoice there is none. */
export function allocateLineAmounts(lines: readonly LineInput[], subtotalHalalas?: number): number[] {
  let milli = 0n
  let allocated = 0n
  const out: number[] = []
  for (const line of lines) {
    milli += BigInt(quantityToMilli(line.qty)) * BigInt(line.unitPriceHalalas)
    const cumulative = divHalfUp(milli, BigInt(QTY_SCALE))
    out.push(Number(cumulative - allocated))
    allocated = cumulative
  }
  if (subtotalHalalas !== undefined && out.length > 0) {
    out[out.length - 1] = (out[out.length - 1] as number) + (subtotalHalalas - Number(allocated))
  }
  return out
}

/** Splits `total` over `weights` in proportion so the parts add up to `total`
 *  exactly: each part is the half-up rounding of the cumulative share minus
 *  what was given before, as `allocateLineAmounts` does, so no part can go
 *  negative however many weights there are. Used to spread a header's tax
 *  over the distinct taxes its lines name. All-zero weights put everything on
 *  the first part. */
export function allocateProportionally(total: number, weights: readonly number[]): number[] {
  if (weights.length === 0) return []
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0) return weights.map((_, i) => (i === 0 ? total : 0))
  const out: number[] = []
  let cumulativeWeight = 0n
  let given = 0n
  for (const w of weights) {
    cumulativeWeight += BigInt(w)
    const cumulative = divHalfUp(BigInt(total) * cumulativeWeight, BigInt(sum))
    out.push(Number(cumulative - given))
    given = cumulative
  }
  return out
}
