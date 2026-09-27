/** Deterministic recommenders and statistical predictors (AI2), as pure
 *  functions.
 *
 *  Nothing here calls a model, reads a clock it was not handed, or touches the
 *  database: every function takes the rows it needs and returns a result, so
 *  the same input always yields the same output and `tests/ai-algorithms.test.ts`
 *  can pin the arithmetic. The routes in `routes/ai.ts` load the rows under the
 *  caller's tenant context and call these. A model is involved only afterwards,
 *  if the user asks for an explanation (`./explain.ts`).
 *
 *  Every result says what it was computed from (`basis`, sample sizes) and how
 *  far to trust it (`confidence`), because a ranking from three data points and
 *  one from three hundred look identical on a screen otherwise.
 */

export type Confidence = 'low' | 'medium' | 'high'

export function confidenceFor(sample: number): Confidence {
  if (sample >= 30) return 'high'
  if (sample >= 8) return 'medium'
  return 'low'
}

const round = (value: number, places = 3) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

/** Sample standard deviation (n − 1); 0 for fewer than two values. */
export function stddev(values: readonly number[]): number {
  if (values.length < 2) return 0
  const m = mean(values)
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1))
}

/* ------------------------------------------------------------------ parts */

export interface PartUsage {
  sku: string
  /** Estimates for the same service that included this part. */
  serviceHits: number
  /** Estimates for the same make/model that included this part. */
  makeHits: number
}

export interface StockLevel {
  sku: string
  name: string
  onHand: number
  reserved: number
  priceHalalas: number
}

export interface PartRecommendation {
  sku: string
  name: string
  score: number
  serviceSupport: number
  makeSupport: number
  available: number
  inStock: boolean
  priceHalalas: number | null
}

export interface PartsResult {
  service: string
  makeModel: string | null
  basis: { serviceEstimates: number; makeEstimates: number }
  confidence: Confidence
  recommendations: PartRecommendation[]
}

/** Support-weighted co-occurrence: how often this workshop's own estimates
 *  for the same service (70%) and the same make/model (30%) included a part.
 *  Ties break by SKU so the order is stable. */
export function rankParts(args: {
  service: string
  makeModel: string | null
  serviceEstimates: number
  makeEstimates: number
  usage: readonly PartUsage[]
  stock: ReadonlyMap<string, StockLevel>
  limit?: number
}): PartsResult {
  const recommendations = args.usage
    .map((u) => {
      const serviceSupport = args.serviceEstimates > 0 ? u.serviceHits / args.serviceEstimates : 0
      const makeSupport = args.makeEstimates > 0 ? u.makeHits / args.makeEstimates : 0
      const stock = args.stock.get(u.sku)
      const available = stock ? Math.max(0, stock.onHand - stock.reserved) : 0
      return {
        sku: u.sku,
        name: stock?.name ?? u.sku,
        score: round(0.7 * serviceSupport + 0.3 * makeSupport),
        serviceSupport: round(serviceSupport),
        makeSupport: round(makeSupport),
        available,
        inStock: available > 0,
        priceHalalas: stock ? stock.priceHalalas : null,
      }
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.sku.localeCompare(b.sku))
    .slice(0, args.limit ?? 10)
  return {
    service: args.service,
    makeModel: args.makeModel,
    basis: { serviceEstimates: args.serviceEstimates, makeEstimates: args.makeEstimates },
    confidence: confidenceFor(args.serviceEstimates),
    recommendations,
  }
}

/* ------------------------------------------------------------- assignment */

/** Words a technician's free-text specialty is matched against, per service. */
export const SERVICE_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  maintenance: ['maint', 'service', 'general'],
  repair: ['repair', 'mechanic', 'engine'],
  diagnostic: ['diagnos', 'electric', 'engine', 'obd'],
  inspection: ['inspect', 'qc', 'quality'],
  tire_service: ['tire', 'tyre', 'wheel', 'alignment'],
  body_paint: ['body', 'paint', 'panel'],
  ac_service: ['ac', 'a/c', 'air', 'hvac', 'climate'],
  oil_change: ['oil', 'lube', 'maint', 'service'],
}

export interface TechnicianInput {
  id: string
  name: string
  specialty: string | null
  openJobs: number
  /** Completed jobs of this service type. */
  serviceHistory: number
}

export interface TechnicianRanking {
  techId: string
  name: string
  score: number
  specialtyMatch: boolean
  serviceHistory: number
  openJobs: number
}

export interface AssignmentResult {
  jobCardId: string
  service: string
  confidence: Confidence
  ranking: TechnicianRanking[]
}

export function specialtyMatches(service: string, specialty: string | null): boolean {
  if (!specialty) return false
  const text = specialty.toLowerCase()
  return (SERVICE_KEYWORDS[service] ?? [service]).some((word) => text.includes(word))
}

/** Score = skill − load. Skill is a specialty keyword match (0.5) plus a
 *  saturating share of this service's past completions (up to 0.5); load
 *  costs 0.15 per open job. Deterministic: ties break by name, then id. */
export function rankTechnicians(args: {
  jobCardId: string
  service: string
  technicians: readonly TechnicianInput[]
}): AssignmentResult {
  const ranking = args.technicians
    .map((t) => {
      const specialtyMatch = specialtyMatches(args.service, t.specialty)
      const experience = t.serviceHistory / (t.serviceHistory + 5)
      const score = (specialtyMatch ? 0.5 : 0) + 0.5 * experience - 0.15 * t.openJobs
      return {
        techId: t.id,
        name: t.name,
        score: round(score),
        specialtyMatch,
        serviceHistory: t.serviceHistory,
        openJobs: t.openJobs,
      }
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.techId.localeCompare(b.techId))
  const history = args.technicians.reduce((sum, t) => sum + t.serviceHistory, 0)
  return {
    jobCardId: args.jobCardId,
    service: args.service,
    confidence: confidenceFor(history),
    ranking,
  }
}

/* -------------------------------------------------------------- scheduling */

export interface BookedSlot {
  bay: string
  technicianId: string | null
  startMinute: number
  durationMins: number
}

export interface FreeSlot {
  bay: string
  startMinute: number
  timeLabel: string
  freeTechnicianIds: string[]
}

export interface ScheduleResult {
  date: string
  durationMins: number
  bays: string[]
  confidence: Confidence
  slots: FreeSlot[]
}

export function timeLabelOf(minute: number): string {
  const h24 = Math.floor(minute / 60)
  const m = minute % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`
}

const overlaps = (start: number, end: number, slot: BookedSlot) =>
  start < slot.startMinute + slot.durationMins && slot.startMinute < end

/** Earliest free (bay, start) pairs on a 30-minute grid inside opening hours,
 *  with the technicians who have nothing booked across the same window. */
export function freeSlots(args: {
  date: string
  durationMins: number
  bays: readonly string[]
  technicianIds: readonly string[]
  booked: readonly BookedSlot[]
  openMinute?: number
  closeMinute?: number
  limit?: number
}): ScheduleResult {
  const open = args.openMinute ?? 8 * 60
  const close = args.closeMinute ?? 18 * 60
  const slots: FreeSlot[] = []
  for (let start = open; start + args.durationMins <= close; start += 30) {
    const end = start + args.durationMins
    for (const bay of [...args.bays].sort()) {
      if (args.booked.some((b) => b.bay === bay && overlaps(start, end, b))) continue
      const busy = new Set(
        args.booked.filter((b) => b.technicianId && overlaps(start, end, b)).map((b) => b.technicianId as string),
      )
      slots.push({
        bay,
        startMinute: start,
        timeLabel: timeLabelOf(start),
        freeTechnicianIds: args.technicianIds.filter((id) => !busy.has(id)),
      })
    }
  }
  return {
    date: args.date,
    durationMins: args.durationMins,
    bays: [...args.bays].sort(),
    confidence: args.bays.length > 0 ? 'high' : 'low',
    slots: slots.slice(0, args.limit ?? 12),
  }
}

/* ------------------------------------------------------------ maintenance */

export interface MaintenanceResult {
  vehicleId: string
  basis: 'vehicle' | 'fleet' | 'none'
  visits: number
  meanIntervalDays: number | null
  stddevDays: number | null
  lastVisit: string | null
  predictedNext: string | null
  /** An 80% band around the prediction, in ISO days. */
  window: { earliest: string; latest: string } | null
  confidence: Confidence
}

const DAY_MS = 86_400_000
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Next service = last visit + mean interval between this vehicle's visits,
 *  with a ±1.2816σ (80%) band. With fewer than two visits of its own the
 *  vehicle borrows the org-wide mean interval and says so (`basis: fleet`). */
export function predictMaintenance(args: {
  vehicleId: string
  visitDays: readonly string[]
  fleetIntervalsDays: readonly number[]
}): MaintenanceResult {
  const days = [...new Set(args.visitDays)].sort()
  const times = days.map((d) => Date.parse(`${d}T00:00:00Z`))
  const own: number[] = []
  for (let i = 1; i < times.length; i += 1) own.push(((times[i] as number) - (times[i - 1] as number)) / DAY_MS)

  const intervals = own.length >= 1 ? own : args.fleetIntervalsDays
  const basis: MaintenanceResult['basis'] = own.length >= 1 ? 'vehicle' : intervals.length > 0 ? 'fleet' : 'none'
  const last = times.length > 0 ? (times[times.length - 1] as number) : null
  if (basis === 'none' || last === null) {
    return {
      vehicleId: args.vehicleId,
      basis: last === null ? 'none' : basis,
      visits: days.length,
      meanIntervalDays: null,
      stddevDays: null,
      lastVisit: last === null ? null : isoDay(last),
      predictedNext: null,
      window: null,
      confidence: 'low',
    }
  }
  const m = mean(intervals)
  const s = stddev(intervals)
  const next = last + m * DAY_MS
  const band = 1.2816 * s * DAY_MS
  return {
    vehicleId: args.vehicleId,
    basis,
    visits: days.length,
    meanIntervalDays: round(m, 1),
    stddevDays: round(s, 1),
    lastVisit: isoDay(last),
    predictedNext: isoDay(next),
    window: { earliest: isoDay(Math.max(last, next - band)), latest: isoDay(next + band) },
    confidence: basis === 'fleet' ? 'low' : confidenceFor(intervals.length * 4),
  }
}

/* ------------------------------------------------------------ diagnostics */

export interface DtcHistory {
  code: string
  description: string | null
  reads: number
  /** Reads that followed a clear of the same code: it came back. */
  recurrences: number
  lastRead: string
}

export interface PeerCode {
  code: string
  description: string | null
  /** Peer vehicles (same make/model) that ever logged this code. */
  peers: number
}

export interface DiagnosticsResult {
  vehicleId: string
  makeModel: string | null
  peerVehicles: number
  confidence: Confidence
  recurring: DtcHistory[]
  likely: { code: string; description: string | null; probability: number; peers: number }[]
}

/** Two views of the same readings: the vehicle's own recurring codes, and
 *  the Laplace-smoothed share of same-make/model vehicles that logged each
 *  code — P ≈ (k + 1) / (n + 2). */
export function predictDiagnostics(args: {
  vehicleId: string
  makeModel: string | null
  history: readonly DtcHistory[]
  peerVehicles: number
  peerCodes: readonly PeerCode[]
  limit?: number
}): DiagnosticsResult {
  const recurring = [...args.history].sort(
    (a, b) => b.recurrences - a.recurrences || b.reads - a.reads || a.code.localeCompare(b.code),
  )
  const likely = args.peerCodes
    .map((p) => ({
      code: p.code,
      description: p.description,
      probability: round((p.peers + 1) / (args.peerVehicles + 2)),
      peers: p.peers,
    }))
    .sort((a, b) => b.probability - a.probability || a.code.localeCompare(b.code))
    .slice(0, args.limit ?? 10)
  return {
    vehicleId: args.vehicleId,
    makeModel: args.makeModel,
    peerVehicles: args.peerVehicles,
    confidence: confidenceFor(args.peerVehicles),
    recurring,
    likely,
  }
}

/* --------------------------------------------------------------- inventory */

export interface PartConsumption {
  partId: string
  sku: string
  name: string
  onHand: number
  reserved: number
  reorderLevel: number
  /** Units consumed per calendar day in the window, zeros included. */
  dailyUsage: readonly number[]
}

export interface InventoryForecastRow {
  partId: string
  sku: string
  name: string
  available: number
  meanDailyUsage: number
  stddevDailyUsage: number
  daysOfCover: number | null
  safetyStock: number
  reorderPoint: number
  suggestedOrderQty: number
  belowReorderPoint: boolean
  confidence: Confidence
}

export interface InventoryForecastResult {
  windowDays: number
  leadTimeDays: number
  horizonDays: number
  serviceLevel: 0.95
  rows: InventoryForecastRow[]
}

/** Classic reorder-point model on this workshop's own `out` movements:
 *  safety stock = z·σ·√L (z = 1.645 for 95%), reorder point = μ·L + SS, and a
 *  suggested order that brings available stock back to cover the lead time
 *  plus the horizon. The org's own `reorderLevel` is a floor, not replaced. */
export function forecastInventory(args: {
  parts: readonly PartConsumption[]
  leadTimeDays: number
  horizonDays: number
}): InventoryForecastResult {
  const z = 1.645
  const windowDays = args.parts[0]?.dailyUsage.length ?? 0
  const rows = args.parts.map((p) => {
    const mu = mean(p.dailyUsage)
    const sigma = stddev(p.dailyUsage)
    const available = Math.max(0, p.onHand - p.reserved)
    const safetyStock = Math.ceil(z * sigma * Math.sqrt(args.leadTimeDays))
    const reorderPoint = Math.max(p.reorderLevel, Math.ceil(mu * args.leadTimeDays) + safetyStock)
    const below = available <= reorderPoint
    const target = Math.ceil(mu * (args.leadTimeDays + args.horizonDays)) + safetyStock
    const activeDays = p.dailyUsage.filter((u) => u > 0).length
    return {
      partId: p.partId,
      sku: p.sku,
      name: p.name,
      available,
      meanDailyUsage: round(mu),
      stddevDailyUsage: round(sigma),
      daysOfCover: mu > 0 ? round(available / mu, 1) : null,
      safetyStock,
      reorderPoint,
      suggestedOrderQty: below ? Math.max(0, Math.max(target, reorderPoint) - available) : 0,
      belowReorderPoint: below,
      confidence: confidenceFor(activeDays),
    }
  })
  rows.sort(
    (a, b) =>
      Number(b.belowReorderPoint) - Number(a.belowReorderPoint) ||
      (a.daysOfCover ?? Number.POSITIVE_INFINITY) - (b.daysOfCover ?? Number.POSITIVE_INFINITY) ||
      a.sku.localeCompare(b.sku),
  )
  return { windowDays, leadTimeDays: args.leadTimeDays, horizonDays: args.horizonDays, serviceLevel: 0.95, rows }
}
