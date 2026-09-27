/** Vehicle Health Monitoring (BLK-013) — one health band per vehicle, derived
 *  only from what this system has actually recorded about it.
 *
 *  The screen used to promise "continuous health scoring from connected vehicle
 *  data" with an average percentage. There is no continuous feed and no scoring
 *  model; what exists is:
 *
 *  - **Inspection findings** (`inspection_findings`) on the vehicle's job cards,
 *    each on the DVHC ladder `ok · monitor · attention · urgent · unsafe`. Only
 *    the findings of the vehicle's **most recent inspected job card** count:
 *    an older inspection's `urgent` brake pad was, in all likelihood, replaced
 *    on that visit, and nothing records that it was.
 *  - **OBD trouble codes** (`obd_dtc_readings`) not yet cleared, on a device
 *    whose plate matches the vehicle's. A reading's severity is whatever the
 *    reading recorded (`low · medium · high`, from the DTC knowledge base).
 *
 *  The band is the worst signal present — a rule, not a weighted score, and the
 *  rule is stated here and on the screen:
 *
 *    critical   an `unsafe` or `urgent` finding, or an uncleared `high` DTC
 *    attention  an `attention` finding, or any other uncleared DTC
 *    watch      a `monitor` finding
 *    good       inspected, every finding `ok`, and no uncleared DTC
 *    unknown    no inspection finding and no DTC reading at all
 *
 *  `unknown` is not `good`. A vehicle nobody has inspected is not healthy; it is
 *  unmeasured, and it is counted as such.
 *
 *  **Not measured, and named as such:** service due-ness. `vehicles` records
 *  when a car was last serviced, but no service interval or schedule exists
 *  anywhere in this schema, so "overdue" has nothing to be measured against.
 *  Days since the last service are reported as a fact, never as a verdict. Nor
 *  is there a percentage score: averaging bands would invent a precision the
 *  inputs do not have.
 */
import { z } from 'zod'

export const inspectionSeverityRank = {
  ok: 0,
  monitor: 1,
  attention: 2,
  urgent: 3,
  unsafe: 4,
} as const

export const vehicleHealthBand = z.enum(['critical', 'attention', 'watch', 'good', 'unknown'])
export type VehicleHealthBand = z.infer<typeof vehicleHealthBand>

/** Worst first — the order the screen lists and counts bands in. */
export const VEHICLE_HEALTH_BANDS: readonly VehicleHealthBand[] = ['critical', 'attention', 'watch', 'good', 'unknown']

export interface VehicleHealthSignals {
  /** Findings on the most recent inspected job card; 0 when never inspected. */
  findings: number
  /** Worst DVHC severity among them, or null when there are none. */
  worstFinding: keyof typeof inspectionSeverityRank | null
  /** Uncleared DTC readings on a matching OBD device. */
  openDtcs: number
  /** Uncleared DTC readings recorded as `high`. */
  highDtcs: number
}

export function vehicleHealthBandOf(signals: VehicleHealthSignals): VehicleHealthBand {
  const worst = signals.worstFinding === null ? -1 : inspectionSeverityRank[signals.worstFinding]
  if (worst >= inspectionSeverityRank.urgent || signals.highDtcs > 0) return 'critical'
  if (worst === inspectionSeverityRank.attention || signals.openDtcs > 0) return 'attention'
  if (worst === inspectionSeverityRank.monitor) return 'watch'
  if (signals.findings > 0) return 'good'
  return 'unknown'
}
