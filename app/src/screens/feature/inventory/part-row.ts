import { parseSar } from '@/components/ui/Money'
import { type RowOf } from '@/data/useCollection'

export type Part = RowOf<'parts'>

/* ══════════════════════════════════════════════════════ reading a part's row */

/** The API row carries columns the design fixture never had — `reserved`,
 *  `available`, `priceHalalas`, `costHalalas`, `backorderable` and entity
 *  metadata, all typed on `Repository` itself now (F-020). These accessors
 *  stay because a fixture row genuinely lacks the values, and `null`/absent
 *  means "this dataset does not say", which is not the same as zero. */

/** How the movement endpoints address this part. Both accept the ULID or the
 *  SKU, and the SKU is the only one the fixtures have. */
export function partRef(part: Part): string {
  return part._id ?? part.sku
}

export function reservedOf(part: Part): number | null {
  const value = part.reserved
  return typeof value === 'number' ? value : null
}

export function availableOf(part: Part): number | null {
  const value = part.available
  return typeof value === 'number' ? value : part.stock - (reservedOf(part) ?? 0)
}

/** Null when the server withheld the price from this role: a dash, never 0. */
export function priceHalalasOf(part: Part): number | null {
  const value = part.priceHalalas
  if (typeof value === 'number') return value
  return part.price == null ? null : Math.round(parseSar(part.price) * 100)
}

export function costHalalasOf(part: Part): number | null {
  const value = part.costHalalas
  return typeof value === 'number' ? value : null
}

/** What the stock on hand is valued at: cost whenever the role may see it,
 *  else the sell price, else nothing. The server's own rule
 *  (`stockValuationReport`), so a row and the total above it agree. */
export type ValueBasis = 'cost' | 'retail' | 'units'

export function valueBasisOf(hidePrice: boolean, hideCost: boolean): ValueBasis {
  return !hideCost ? 'cost' : !hidePrice ? 'retail' : 'units'
}

/** The name of the figure on each basis. A value at the sell price is never
 *  called the stock value: it is what the shelf would sell for. */
export const VALUE_LABEL: Record<Exclude<ValueBasis, 'units'>, string> = {
  cost: 'Stock Value',
  retail: 'Retail value',
}

/** One part's stock on hand on that basis, or null when it is not known: no
 *  cost on record is unknown, not zero. */
export function stockValueOf(part: Part, basis: ValueBasis): number | null {
  const unit = basis === 'cost' ? costHalalasOf(part) : basis === 'retail' ? priceHalalasOf(part) : null
  return unit === null ? null : unit * part.stock
}

export function backorderableOf(part: Part): boolean {
  return part.backorderable === true
}
