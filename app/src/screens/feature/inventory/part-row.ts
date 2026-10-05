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

export function priceHalalasOf(part: Part): number {
  const value = part.priceHalalas
  return typeof value === 'number' ? value : Math.round(parseSar(part.price) * 100)
}

export function costHalalasOf(part: Part): number | null {
  const value = part.costHalalas
  return typeof value === 'number' ? value : null
}

export function backorderableOf(part: Part): boolean {
  return part.backorderable === true
}
