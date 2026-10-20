/** Per-vehicle cost of ownership (MM-05) — what keeping a vehicle running has
 *  actually cost, per vehicle and per fleet.
 *
 *  A cost of ownership report is a sum, and a sum is where reports go wrong.
 *  Two traps sit in this one, and both are rules rather than opinions:
 *
 *  1. **Parts are inside the work total, not beside it.** The work a workshop
 *     did for a vehicle is one invoice: its lines are parts and labour, and
 *     the invoice's own total is the sum of them plus VAT less discount. A
 *     report that adds "parts" on top of "work" counts every part twice and
 *     reports a number no invoice supports. So the four buckets here are
 *     **disjoint** — each halala lands in exactly one of them — and `parts` and
 *     `labour` are a *breakdown of* `work`, never an addition to it.
 *
 *     The breakdown is read off the invoice **lines**, and the lines are
 *     rounded per invoice the way `computeInvoiceTotals` rounds them: the
 *     thousandths are summed first and divided once, half-up. Splitting that
 *     sum into two buckets and rounding each separately can land a halala away
 *     from the invoice's own subtotal, so the difference is **reported**, not
 *     absorbed: `unallocatedHalalas` is the halala the split could not place,
 *     and it is usually zero. A report that hid it would be inventing a tie
 *     the arithmetic does not have.
 *
 *  2. **A figure nobody measured is not zero.** A vehicle with no odometer
 *     reading in the period has no cost per kilometre; the report says
 *     `null` (unmeasured) and never `0` (free to drive). The same holds for a
 *     fuel price nobody recorded: the litres are counted, the money is not
 *     guessed from them.
 *
 *  Every amount here is an integer count of **halalas**, like every other
 *  amount in this system. Nothing in this file divides by 100.
 */
import { z } from 'zod'

/** The four buckets of money a vehicle's ownership falls into.
 *
 *  They are disjoint by rule, and that is the whole point: `work` is what the
 *  workshop billed, `fuel` is what the pumps billed, `insurance` is what the
 *  insurer charged and `towing` is what the tow truck charged. No record is
 *  counted in two of them, so the four can be added to a total. */
export const vehicleCostBucket = z.enum(['work', 'fuel', 'insurance', 'towing'])
export type VehicleCostBucket = z.infer<typeof vehicleCostBucket>

/** The order the buckets are reported in: the largest source first is not the
 *  rule — the rule is that the order is fixed, so a reader learns where to
 *  look. Work, then fuel, then insurance, then towing. */
export const VEHICLE_COST_BUCKETS: readonly VehicleCostBucket[] = ['work', 'fuel', 'insurance', 'towing']

/** What the work money was spent on. Read off the invoice's own lines, which
 *  carry `kind` — the same two kinds the estimate and invoice bodies use. */
export const vehicleWorkKind = z.enum(['parts', 'labour'])
export type VehicleWorkKind = z.infer<typeof vehicleWorkKind>

export const VEHICLE_WORK_KINDS: readonly VehicleWorkKind[] = ['parts', 'labour']

/** The four disjoint buckets, in halalas. */
export interface VehicleCostBuckets {
  /** What the workshop billed for the vehicle's work: the invoices' own
   *  totals, net of the credits applied to them. */
  workHalalas: number
  /** What the fuel cost: the receipts' own totals. */
  fuelHalalas: number
  /** What the insurance premiums cost: the policies' own premiums. */
  insuranceHalalas: number
  /** What the tow trucks charged: the requests' own fees. */
  towingHalalas: number
}

/** The total cost of ownership — the four buckets, and nothing else.
 *
 *  Deliberately not derived from the work *breakdown*: `parts` and `labour`
 *  are already inside `work`, so adding them here would double-count every
 *  part. A caller that has the breakdown and wants the total calls this with
 *  the work total it already has. */
export function vehicleTotalCostHalalas(buckets: VehicleCostBuckets): number {
  return buckets.workHalalas + buckets.fuelHalalas + buckets.insuranceHalalas + buckets.towingHalalas
}

/** The work breakdown against the invoice subtotals it came from.
 *
 *  `unallocatedHalalas` is the halala the two-way split could not place: the
 *  invoice's subtotal is rounded once, over all of its lines, while the split
 *  rounds each bucket once, so the two can differ by a halala per invoice. It
 *  is reported rather than absorbed — a report that hid it would be claiming a
 *  tie the arithmetic does not have. It is zero for every invoice whose lines
 *  divide exactly, which is nearly all of them.
 *
 *  `ties` says whether the split accounts for the whole subtotal. */
export interface VehicleWorkTie {
  partsHalalas: number
  labourHalalas: number
  subtotalHalalas: number
  unallocatedHalalas: number
  ties: boolean
}

export function vehicleWorkTie(
  partsHalalas: number,
  labourHalalas: number,
  subtotalHalalas: number,
): VehicleWorkTie {
  const unallocatedHalalas = subtotalHalalas - partsHalalas - labourHalalas
  return {
    partsHalalas,
    labourHalalas,
    subtotalHalalas,
    unallocatedHalalas,
    ties: unallocatedHalalas === 0,
  }
}

/** The cost of a kilometre.
 *
 *  `null` when the distance is not known — a vehicle with no odometer reading
 *  in the period was not measured, and reporting `0` would say it was free to
 *  drive. The divisor is the distance *covered in the period*, so the figure
 *  answers "what did this cost per kilometre in this window", not "what does
 *  this vehicle cost per kilometre ever". */
export function vehicleCostPerKmHalalas(totalHalalas: number, km: number | null): number | null {
  if (km === null || !Number.isFinite(km) || km <= 0) return null
  /* Halalas per kilometre, to the nearest whole halala. Integer arithmetic:
   * a float division would be the only float in a money path. */
  return Math.round(totalHalalas / km)
}

/** The date window a cost report covers. Either bound may be absent, and an
 *  absent bound means "no bound" — not "today". */
export const vehicleCostRange = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .strict()
export type VehicleCostRange = z.infer<typeof vehicleCostRange>
