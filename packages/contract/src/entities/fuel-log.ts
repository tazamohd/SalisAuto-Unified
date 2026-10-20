/** Fuel log (MM-04) — what a vehicle was put in, when, at what price, and the
 *  two ways a fill-up fails to add up.
 *
 *  A fuel entry is a **receipt**, not a calculated record: litres, the price
 *  per litre, the odometer and the station are what the pump and the till said.
 *  The total is the one thing derived from them, in integer halalas, because
 *  the same receipt is what the garage spends and what it claims back.
 *
 *  **Money and quantity.** Litres are `numeric(12,3)` and cross the boundary at
 *  three decimals (`litres`, `primitives.ts`); the price is an integer count of
 *  **halalas per litre** — `235` is SAR 2.35 — because a price per litre is not
 *  an amount of money until it is multiplied by litres, and a float that
 *  multiplication runs on is how `2.35 × 41.5` becomes `97.52499999999999`.
 *  `fuelTotalHalalas` does the multiplication on thousandths of a litre and
 *  rounds half-up at the last halala, which is the same rounding
 *  `sarToHalalas` already applies everywhere else. It is stated rather than
 *  hidden because a halala of rounding on a 41-litre fill is a real halala.
 *
 *  **A fill is identified by its vehicle and its odometer, not by its row.**
 *  The same car refuelled twice records two entries, so there is no unique key
 *  on (vehicle, date) — two pumps at one station on one afternoon are two
 *  facts. What makes a re-import idempotent is refused at the boundary instead:
 *  see `FUEL_LOG_IMPORT_SPEC`.
 *
 *  **Reconciliation is a flag, never a refusal.** `reconcileFuelLog` reports
 *  what does not add up; it never says a row is invalid. A receipt that
 *  contradicts the previous fill is exactly the receipt a garage needs to have
 *  recorded — an odometer typed low, a 200-litre fill into a 60-litre tank, a
 *  stolen fuel card. Refusing those rows at import would hide them, and the
 *  whole point of the screen is to see them. So the importer checks the *shape*
 *  of a row (numbers, a resolvable plate, a real date) and the reconciliation
 *  view checks the *arithmetic*, and neither of them refuses the other's work.
 *
 *  **What is not measured, and is named rather than zeroed.** A vehicle whose
 *  tank size was never recorded (`vehicles.tank_capacity_milli_litres` is null)
 *  cannot be judged on litres at all, so the entry reports `tankSizeRecorded:
 *  false` and the summary counts those vehicles separately. It is not reported
 *  as passing: an unmeasured fill is unmeasured. The same goes for an entry
 *  with no odometer — there is nothing to compare it to, so no backwards
 *  verdict is claimed in either direction. There is no consumption figure
 *  (litres per 100 km) anywhere in this entity, because that needs a full tank
 *  on both fills and nothing here records when a tank was last full.
 */
import { z } from 'zod'
import { halalas, isoDateTime, litres, nonEmpty, plate, QTY_SCALE, ulid } from '../primitives'
import type { ImportSpec } from './data-import'

/** A price per litre, in halalas. SAR 50.00 a litre is above every grade Saudi
 *  Arabia sells and is the ceiling rather than a judgement about fuel. */
export const fuelPriceHalalas = halalas.refine(
  (v) => v <= 5_000,
  'a price above SAR 50.00 a litre is not a price this system accepts',
)

/** Litres × price per litre, in halalas, computed on thousandths and rounded
 *  half-up at the last halala. `fuelTotalHalalas(235, 41_500)` is 9_753
 *  halalas — SAR 97.53 for 41.5 litres at SAR 2.35. */
export function fuelTotalHalalas(priceHalalasPerLitre: number, litresMilli: number): number {
  return Math.round((priceHalalasPerLitre * litresMilli) / QTY_SCALE)
}

/** Litres as an exact integer count of thousandths. The database stores
 *  `numeric(12,3)`, which reads back as a number; every comparison that has to
 *  be exact (the tank-capacity rule) is made on this integer rather than on the
 *  float. */
export function toLitresMilli(value: number): number {
  return Math.round(value * QTY_SCALE)
}

export function fromLitresMilli(milli: number): number {
  return milli / QTY_SCALE
}

/** The odometer as recorded. A fill with no odometer is accepted — a receipt
 *  from a station that did not ask — and simply cannot be judged against the
 *  previous fill. */
export const fuelOdometerKm = z.number().int().min(0).max(10_000_000)

/** A receipt's date as a person or a spreadsheet writes it.
 *
 *  `2026-01-15` is accepted and becomes the start of that UTC day, because a
 *  fuel receipt very often carries a date and no time. `2026-01-15T04:30:00Z`
 *  and `2026-01-15T07:30:00+03:00` are accepted as written. `2026-01-15T04:30`
 *  — an instant with **no zone** — is refused rather than assumed: the stations
 *  this product serves are on more than one clock, and quietly reading a Riyadh
 *  afternoon as UTC would move a fill across a day boundary and turn a correct
 *  file into a wrong one. The message says which two forms are accepted. */
export const fuelFilledAt = z
  .string()
  .trim()
  .min(1, 'the fill date is empty')
  .transform((raw, ctx) => {
    const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/
    const ZONED = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/
    const match = DATE_ONLY.exec(raw) ?? ZONED.exec(raw)
    if (!match) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `expected YYYY-MM-DD or an ISO instant with a zone (2026-01-15T07:30:00+03:00), not "${raw}"`,
      })
      return z.NEVER
    }
    const iso = DATE_ONLY.test(raw) ? `${raw}T00:00:00.000Z` : raw
    const parsed = new Date(iso)
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `"${raw}" is not a date` })
      return z.NEVER
    }
    return parsed.toISOString()
  })
  .pipe(isoDateTime)

/** One fill, as `POST /fuel-logs` accepts it: the vehicle is already resolved
 *  (the caller posts the id it read), and everything else is on the receipt. */
export const fuelLogCreate = z
  .object({
    vehicleId: ulid,
    litres,
    priceHalalasPerLitre: fuelPriceHalalas,
    odometerKm: fuelOdometerKm.optional(),
    /** Kept denormalised the way every other employee reference in this schema
     *  is (`timesheets`, `leave_requests`): a driver who has no employee record
     *  can still be named on the row. */
    driverId: ulid.optional(),
    driverName: nonEmpty.max(200).optional(),
    station: nonEmpty.max(200),
    filledAt: fuelFilledAt.optional(),
    notes: z.string().max(2000).optional(),
  })
  .strict()
export type FuelLogCreate = z.infer<typeof fuelLogCreate>

/** One row of a fuel CSV. Different from `fuelLogCreate` in exactly the two ways
 *  a spreadsheet forces: the vehicle is a **plate** (a person reads a plate off
 *  a car, nobody has a ULID on a receipt) and the date is mandatory (an
 *  imported file is history, so "when you did not say" cannot mean "now").
 *  Everything numeric is a string the contract coerces, exactly as the generic
 *  importer's three entities do. */
export const fuelLogImportRow = z
  .object({
    plate,
    filledAt: fuelFilledAt,
    litres,
    priceHalalasPerLitre: fuelPriceHalalas,
    odometerKm: fuelOdometerKm.optional(),
    driverName: nonEmpty.max(200).optional(),
    station: nonEmpty.max(200),
    notes: z.string().max(2000).optional(),
  })
  .strict()
export type FuelLogImportRow = z.infer<typeof fuelLogImportRow>

/** The columns `POST /fuel-logs/import` accepts — the **field names** of
 *  `fuelLogImportRow`, not the presented row's labels. The importer reuses the
 *  contract's RFC 4180 reader and its strict per-column coercion, so a quoted
 *  station name containing a comma survives and `"41,5"` is refused as the
 *  non-number it is rather than read as forty-one and a half.
 *
 *  Not part of `IMPORT_SPECS`: that table drives the generic
 *  `POST /data-import/:entity`, which writes a row through the generic router's
 *  writer and therefore cannot resolve a plate to a vehicle id under the
 *  caller's RLS. The helpers are shared; the route is not. */
export const FUEL_LOG_IMPORT_SPEC: ImportSpec = {
  entity: 'fuelLogs',
  module: 'vehicles',
  columns: [
    { name: 'plate', kind: 'text' },
    { name: 'filledAt', kind: 'text' },
    { name: 'litres', kind: 'text' },
    { name: 'priceHalalasPerLitre', kind: 'int' },
    { name: 'odometerKm', kind: 'int' },
    { name: 'driverName', kind: 'text' },
    { name: 'station', kind: 'text' },
    { name: 'notes', kind: 'text' },
  ],
  schema: fuelLogImportRow,
}

/** What the reconciliation view can say about one fill. `odometer_backwards` is
 *  a comparison with the previous fill on the **same vehicle** — an odometer
 *  that dropped between two fills of one car. `above_tank_capacity` is a
 *  comparison with that car's recorded tank size. */
export const fuelLogIssue = z.enum(['odometer_backwards', 'above_tank_capacity'])
export type FuelLogIssue = z.infer<typeof fuelLogIssue>

export const FUEL_LOG_ISSUES: readonly FuelLogIssue[] = ['odometer_backwards', 'above_tank_capacity']

export interface FuelLogReconciliationInput {
  /** The odometer this fill recorded, or null when it recorded none. */
  odometerKm: number | null
  /** This fill's litres as an exact integer count of thousandths. */
  litresMilli: number
  /** The vehicle's tank size in thousandths of a litre, or null when no tank
   *  size is recorded for the vehicle. */
  tankCapacityMilli: number | null
  /** The odometer of the previous fill on this vehicle, or null when this is
   *  the first fill, or when the previous fill recorded none. */
  previousOdometerKm: number | null
}

export interface FuelLogReconciliation {
  issues: FuelLogIssue[]
  /** How far the odometer dropped, in km. Null unless `odometer_backwards`. */
  odometerDropKm: number | null
  /** How much more was put in than the tank holds, in thousandths of a litre.
   *  Null unless `above_tank_capacity`. */
  overCapacityMilli: number | null
}

/** The two rules, and nothing else.
 *
 *  - An odometer lower than the previous fill's on the same vehicle. Equal is
 *    **not** a flag: two fills at one reading are ordinary (a car moved onto
 *    the ramp, refuelled, and the odometer was written twice), and calling that
 *    a drop would be a false alarm on the most common correction a garage makes.
 *  - More litres than the vehicle's recorded tank holds.
 *
 *  Absent inputs produce absent verdicts, never a pass: no odometer means no
 *  comparison, and no recorded tank size means no capacity comparison — both
 *  come back as an empty `issues` list with the caller told which input was
 *  missing, so a screen can count unmeasured vehicles instead of quietly
 *  showing them as clean. */
export function reconcileFuelLog(input: FuelLogReconciliationInput): FuelLogReconciliation {
  const issues: FuelLogIssue[] = []
  let odometerDropKm: number | null = null
  let overCapacityMilli: number | null = null

  if (input.odometerKm !== null && input.previousOdometerKm !== null && input.odometerKm < input.previousOdometerKm) {
    issues.push('odometer_backwards')
    odometerDropKm = input.previousOdometerKm - input.odometerKm
  }
  if (input.tankCapacityMilli !== null && input.litresMilli > input.tankCapacityMilli) {
    issues.push('above_tank_capacity')
    overCapacityMilli = input.litresMilli - input.tankCapacityMilli
  }

  return { issues, odometerDropKm, overCapacityMilli }
}