import { parseSar } from '@/components/ui/Money'
import { type RowOf } from '@/data/useCollection'

export type Part = RowOf<'parts'>

/* ═══════════════════════════════════════════════ the order, as arithmetic */

/** One line of the order being built. Money is integer halalas throughout;
 *  SAR appears only at the formatting boundary. */
export interface DraftLine {
  sku: string | null
  description: string
  /** On-hand at the time the line was added — the design's "Current" column. */
  stock: number | null
  reorder: number | null
  qty: number
  unitPriceHalalas: number
}

/** VAT at the KSA standard rate the design shows. This is a **display preview**
 *  only: the server recomputes subtotal + VAT from the lines and the purchase
 *  order's total is read back from its row, never computed here for the wire. */
export const VAT_RATE = 0.15

export function poTotals(lines: readonly { qty: number; unitPriceHalalas: number }[]): {
  subtotalHalalas: number
  vatHalalas: number
  totalHalalas: number
} {
  const subtotalHalalas = lines.reduce((sum, line) => sum + line.qty * line.unitPriceHalalas, 0)
  const vatHalalas = Math.round(subtotalHalalas * VAT_RATE)
  return { subtotalHalalas, vatHalalas, totalHalalas: subtotalHalalas + vatHalalas }
}

/** The receiving invariant: received quantity never exceeds ordered quantity
 *  silently. `over` is not a refusal — it is the explicit route to approval,
 *  and the caller decides whether an approver is present to take it. The server
 *  runs the same check and owns the boundary. */
export type ReceiveOutcome =
  | { kind: 'invalid'; message: string }
  | { kind: 'ok' }
  | { kind: 'over'; overBy: number }

export function checkReceive(args: {
  ordered: number
  received: number
  qty: number
}): ReceiveOutcome {
  if (!Number.isInteger(args.qty) || args.qty <= 0) {
    return { kind: 'invalid', message: 'Receive a positive whole number of units.' }
  }
  const after = args.received + args.qty
  if (after > args.ordered) {
    return { kind: 'over', overBy: after - args.ordered }
  }
  return { kind: 'ok' }
}

/* ─────────────────────────────────────────────────────── reading a part row */

/** `priceHalalas`/`costHalalas` and entity metadata are typed on `Repository`
 *  itself now (F-020). */

/** The purchase cost to prefill: the recorded cost where the role may see it,
 *  the sell price otherwise — clearly editable either way. Null when neither
 *  is given to the role, so the cost is left to be typed. */
export function defaultUnitCostHalalas(part: Part, costHidden: boolean): number | null {
  const cost = part.costHalalas
  if (!costHidden && typeof cost === 'number') return cost
  const price = part.priceHalalas
  if (typeof price === 'number') return price
  return part.price === null ? null : Math.round(parseSar(part.price) * 100)
}

export function isLowStock(part: Part): boolean {
  return part.stock <= part.reorder
}
