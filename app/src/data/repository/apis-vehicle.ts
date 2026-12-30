import * as T from '../generated/tables'
import { type EntityMeta, type Query, RepositoryError, type RepositoryErrorCode } from './types'
import type { WithMeta } from './rows'
import { errorWording, accessToken, apiUrl, buildUrl, type ErrorBody, request } from './http'
import { API_URL } from './active'
import type { VinServiceLookup } from '@contract'

/* One slice of `../repository.ts`, the module every importer uses. BLK-013
 * wave 2 packs AD and AH2: VIN, appointments, public plane, towing, vehicle
 * health, video estimates, OEM, admin remainder. */

// ── BLK-013 wave 2 · pack AD ──
/* Workshop ops B: VIN Decoder, Vehicle Health Monitoring, Diagnostics & OBD
 * Hub, Towing (Assistance + Services), Video Estimates, OEM Software
 * Subscriptions and Routing Optimizer. The collections above are generic; the
 * aggregates and actions below are live-only, `null` on a fixture build, for
 * the reason every sibling above gives: a count over the whole tenant, a
 * decode log entry or an uploaded clip invented locally would be the
 * fabrication this seam refuses. */

/** `oemTools` plus the subscription terms `drizzle/0043` added. Null is "not
 *  recorded", never zero; the design fixture carries none of them. */
export type OemToolRow = WithMeta<(typeof T.OEM_TOOLS)[number]> & {
  seats?: number | null
  seatsInUse?: number | null
  annualCostHalalas?: number | null
  subscriptionStatus?: 'active' | 'trial' | 'expired' | 'cancelled' | null
  renewsOn?: string | null
}

/** One logged VIN decode (`GET /vin/decodes`). */
export interface VinDecodeRow extends EntityMeta {
  vin: string
  wmi: string
  valid: boolean
  matched: boolean
  manufacturer: string | null
  make: string | null
  country: string | null
  modelYear: number | null
  checkDigit: 'valid' | 'invalid' | 'not_applicable'
  vehicleId: string | null
  savedAt: string | null
  decodedAt: string
}

export interface VinDecodeSummary {
  total: number
  today: number
  matched: number
  unmatched: number
  invalid: number
  saved: number
}

/** What the server's offline decoder (`decodeVin` in `@salis/contract`)
 *  returned. The VDS is raw by design — no model name is invented from it. */
export interface VinDecodeResult {
  vin: string
  valid: boolean
  problems: ('length' | 'characters')[]
  wmi: string
  vds: string
  vis: string
  region: string | null
  country: string | null
  manufacturer: string | null
  make: string | null
  matched: boolean
  checkDigit: { required: boolean; status: 'valid' | 'invalid' | 'not_applicable'; expected: string | null; actual: string | null }
  modelYear: number | null
  modelYearCandidates: number[]
  modelYearBasis: 'position_7_rule' | 'latest_plausible' | 'none'
  plantCode: string | null
  serial: string | null
}

export interface VinApi {
  /** `service` is what the deployment's VIN service added (model, body,
   *  engine); absent from an API that predates it. */
  decode(vin: string): Promise<{ log: VinDecodeRow; decode: VinDecodeResult; service?: VinServiceLookup }>
  summary(): Promise<VinDecodeSummary>
  saveToVehicle(decodeId: string, vehicleId: string): Promise<{ log: VinDecodeRow }>
}

export function createVinApi(baseUrl: string): VinApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async decode(vin) {
      return request(`${root}/vin/decode`, { method: 'POST', body: JSON.stringify({ vin }) })
    },
    async summary() {
      return request<VinDecodeSummary>(`${root}/vin/decodes/summary`)
    },
    async saveToVehicle(decodeId, vehicleId) {
      return request(`${root}/vin/decodes/${encodeURIComponent(decodeId)}/save-to-vehicle`, {
        method: 'POST',
        body: JSON.stringify({ vehicleId }),
      })
    },
  }
}

export const vinApi: VinApi | null = API_URL ? /* @__PURE__ */ createVinApi(API_URL) : null

/** `POST /appointments/:id/job-card` (DF-007): a kept booking becomes a job
 *  card. The server copies the customer, the vehicle and the booked
 *  technician from the appointment and marks it completed; only the job-card
 *  service (an enum the free-text booking label cannot be mapped to), the
 *  priority and the complaint come from the caller. Answers the job card as
 *  `GET /jobs` presents it. */
/** `GET /appointments/counts`: how many bookings each status has, for the
 *  same search and date filter as the list. */
export interface AppointmentCounts {
  total: number
  byStatus: Record<string, number>
}

export interface AppointmentsApi {
  counts(query: Query): Promise<AppointmentCounts>
  openJobCard(
    appointmentId: string,
    body: { service: string; priority?: string; complaint?: string },
  ): Promise<JobCardRowLike>
  /** `POST /appointment-series`: book a booking that repeats. The server
   *  materialises the dates the plan names, checks the bay for each of them
   *  and answers what it booked and what clashed. */
  createSeries(body: SeriesCreateBody): Promise<SeriesCreated>
  /** `GET /appointment-series/:id/occurrences`: the dates of a series and
   *  what stands against each of them. */
  seriesOccurrences(seriesId: string): Promise<SeriesOccurrences>
  /** `POST /appointment-series/:id/occurrences/skip` — the date is not
   *  booked; a booking that was made for it is called off. */
  skipOccurrence(seriesId: string, body: { date: string; reason?: string }): Promise<OccurrenceAction>
  /** `POST /appointment-series/:id/occurrences/cancel` — the date was booked
   *  and is now called off. */
  cancelOccurrence(seriesId: string, body: { date: string; reason?: string }): Promise<OccurrenceAction>
  /** `POST /appointment-series/:id/end` — the series stops after a date, and
   *  the bookings after it are called off. */
  endSeries(seriesId: string, body: { endDate: string }): Promise<{ id: string; endDate: string; status: string; cancelled: string[] }>
}

/** The booking a series repeats, plus how often and until when. */
export interface SeriesCreateBody {
  customerName: string
  vehicleLabel: string
  plate: string
  serviceLabel: string
  /** The services picked from the workshop's list, in order (0204). */
  serviceIds?: readonly string[]
  notes?: string | null
  bay: string
  timeLabel: string
  durationMins: number
  scheduledDate: string
  frequency: 'weekly' | 'monthly'
  endDate: string
  /** `skip` books the dates it can and reports the clashes; `fail` refuses
   *  the whole series before anything is written. */
  onConflict?: 'skip' | 'fail'
  status?: string
  customerId?: string | null
  vehicleId?: string | null
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
  vin?: string | null
  technicianId?: string | null
  technicianName?: string | null
}

/** What a series creation booked, and what it could not. */
export interface SeriesCreated {
  id: string
  frequency: string
  scheduledDate: string
  endDate: string
  status: string
  bay: string
  time: string
  cust: string
  plate: string
  svc: string
  firstAppointmentId: string | null
  /** How many dates were booked. */
  booked: number
  /** The dates whose slot was already taken, and why. */
  conflicts: { date: string; message: string }[]
}

/** One date of a series. */
export interface SeriesOccurrence {
  date: string
  /** `booked` · `cancelled` · `skipped` · `not-booked`. */
  state: string
  appointmentId: string | null
  status: string | null
  timeLabel: string
  reason: string | null
}

export interface SeriesOccurrences {
  id: string
  frequency: string
  scheduledDate: string
  endDate: string
  status: string
  bay: string
  time: string
  cust: string
  plate: string
  svc: string
  tech: string
  occurrences: SeriesOccurrence[]
}

export interface OccurrenceAction {
  date: string
  status: 'skipped' | 'cancelled'
  cancelledAppointmentId: string | null
}

/** The job card row as `GET /jobs` presents it — enough of it to land on the
 *  record (`id` is the human code the detail route takes). */
export interface JobCardRowLike extends EntityMeta {
  id: string
  cust: string
  veh: string
}

export function createAppointmentsApi(baseUrl: string): AppointmentsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async counts(query) {
      return request<AppointmentCounts>(buildUrl(root, 'appointments/counts', query))
    },
    async openJobCard(appointmentId, body) {
      return request<JobCardRowLike>(
        `${root}/appointments/${encodeURIComponent(appointmentId)}/job-card`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async createSeries(body) {
      return request<SeriesCreated>(`${root}/appointment-series`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async seriesOccurrences(seriesId) {
      return request<SeriesOccurrences>(
        `${root}/appointment-series/${encodeURIComponent(seriesId)}/occurrences`,
      )
    },
    async skipOccurrence(seriesId, body) {
      return request<OccurrenceAction>(
        `${root}/appointment-series/${encodeURIComponent(seriesId)}/occurrences/skip`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async cancelOccurrence(seriesId, body) {
      return request<OccurrenceAction>(
        `${root}/appointment-series/${encodeURIComponent(seriesId)}/occurrences/cancel`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
    async endSeries(seriesId, body) {
      return request<{ id: string; endDate: string; status: string; cancelled: string[] }>(
        `${root}/appointment-series/${encodeURIComponent(seriesId)}/end`,
        { method: 'POST', body: JSON.stringify(body) },
      )
    },
  }
}

export const appointmentsApi: AppointmentsApi | null = API_URL ? /* @__PURE__ */ createAppointmentsApi(API_URL) : null

/* ------------------------------------------------------- public plane */

/** A listed garage branch, as `GET /public/garages` presents it — the shop
 *  front only. `garageId` is what registration takes. */
export interface PublicGarage {
  garageId: string
  branchId: string
  name: string
  nameAr: string | null
  branchName: string
  branchNameAr: string | null
  city: string | null
  address: string | null
  phone: string | null
  lat: number
  lng: number
  distanceKm: number | null
}

/** The unauthenticated routes a visitor uses before they have an account:
 *  the garage directory, and registering with the garage they picked. The
 *  server answers registration with 202 and nothing identifying; the account
 *  is usable once the SMS code is verified. */
/** The answer to `POST /public/customers/verify-otp`. The session fields are
 *  present only when the request asked for them. */
export interface VerifiedCustomer {
  verified: boolean
  accessToken?: string
  refreshToken?: string
  expiresIn?: number
  tokenType?: string
  user?: { id: string; email: string; name: string; role: string; orgId: string; branchId: string | null }
  pinDevice?: { deviceToken: string; deviceExpiresAt: string }
}

export interface PublicApi {
  garages(query: { lat?: number; lng?: number; q?: string; limit?: number }): Promise<PublicGarage[]>
  registerCustomer(input: {
    garageId: string
    name: string
    phone: string
    email: string
    password: string
  }): Promise<{ status: 'pending'; message: string; expiresAt: string; cooldownSeconds?: number }>
  /** With `signIn` (or a `pin`) the server also opens the session and, for a
   *  `pin`, trusts this device for PIN sign-in; the PIN is stored only when the
   *  code verifies. Without either it answers `{ verified: true }` as before. */
  verifyCustomer(input: { phone: string; code: string; signIn?: boolean; pin?: string }): Promise<VerifiedCustomer>
  /** `cooldownSeconds` is the server's resend window, so the form counts down
   *  the real wait rather than a guess that runs out before it. */
  resendCustomerCode(input: { phone: string }): Promise<{ message?: string; cooldownSeconds?: number }>
}

export function createPublicApi(baseUrl: string): PublicApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async garages(query) {
      const url = apiUrl(`${root}/public/garages`)
      if (query.lat !== undefined) url.searchParams.set('lat', String(query.lat))
      if (query.lng !== undefined) url.searchParams.set('lng', String(query.lng))
      if (query.q) url.searchParams.set('q', query.q)
      if (query.limit) url.searchParams.set('limit', String(query.limit))
      const body = await request<{ garages: PublicGarage[] }>(url.toString())
      return body.garages
    },
    async registerCustomer(input) {
      return request(`${root}/public/customers/register`, { method: 'POST', body: JSON.stringify(input) })
    },
    async verifyCustomer(input) {
      return request(`${root}/public/customers/verify-otp`, { method: 'POST', body: JSON.stringify(input) })
    },
    async resendCustomerCode(input) {
      return request(`${root}/public/customers/resend-otp`, { method: 'POST', body: JSON.stringify(input) })
    },
  }
}

export const publicApi: PublicApi | null = API_URL ? /* @__PURE__ */ createPublicApi(API_URL) : null

export type TowRequestStatus = 'requested' | 'dispatched' | 'en_route' | 'arrived' | 'towing' | 'delivered' | 'cancelled'

export interface TowProviderRow extends EntityMeta {
  name: string
  phone: string
  status: 'active' | 'inactive'
  notes: string
}

export interface TowTruckRow extends EntityMeta {
  providerId: string
  plate: string
  kind: 'flatbed' | 'wheel_lift' | 'heavy_duty'
  status: 'available' | 'busy' | 'out_of_service'
  driverName: string
}

/** A tow request (`GET /towing/requests`). Coordinates are integer
 *  micro-degrees or null; the status timestamps are stamped by the server. */
export interface TowRequestRow extends EntityMeta {
  code: string
  customerId: string | null
  vehicleId: string | null
  vehicleLabel: string
  contactName: string
  contactPhone: string
  pickupLocation: string
  pickupLatMicro: number | null
  pickupLngMicro: number | null
  dropLocation: string
  dropLatMicro: number | null
  dropLngMicro: number | null
  status: TowRequestStatus
  providerId: string | null
  truckId: string | null
  feeHalalas: number | null
  fee: string | null
  requestedAt: string
  etaAt: string | null
  dispatchedAt: string | null
  arrivedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  notes: string
}

export interface TowingSummary {
  total: number
  active: number
  dispatched: number
  delayed: number
  completedThisMonth: number
  completedToday: number
  cancelled: number
  withCoordinates: number
  /** Request → arrival over requests that have arrived; null until one has. */
  avgResponseMinutes: number | null
  responseSample: number
  feesThisMonthHalalas: number
  byStatus: { status: string; requests: number }[]
}

export interface RoutePlanStop {
  requestId: string
  code: string
  status: string
  vehicleLabel: string
  pickupLocation: string
  latMicro: number
  lngMicro: number
  legMetres: number
}

/** `GET /towing/route-plan`. Distances are straight-line (great-circle), never
 *  road distance — `distanceBasis` says so on the wire. */
export interface RoutePlan {
  distanceBasis: 'straight_line'
  method: 'exact' | 'heuristic' | 'trivial'
  exactLimit: number
  totalMetres: number
  stops: RoutePlanStop[]
  withoutCoordinates: { requestId: string; code: string; pickupLocation: string }[]
  truncated: boolean
  maxStops: number
}

export interface TowingApi {
  summary(): Promise<TowingSummary>
  routePlan(startId?: string): Promise<RoutePlan>
}

export function createTowingApi(baseUrl: string): TowingApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<TowingSummary>(`${root}/towing/summary`)
    },
    async routePlan(startId) {
      const url = apiUrl(`${root}/towing/route-plan`)
      if (startId) url.searchParams.set('startId', startId)
      return request<RoutePlan>(url.toString())
    },
  }
}

export const towingApi: TowingApi | null = API_URL ? /* @__PURE__ */ createTowingApi(API_URL) : null

export type VehicleHealthBand = 'critical' | 'attention' | 'watch' | 'good' | 'unknown'

export interface VehicleHealthRow {
  vehicleId: string
  plate: string
  makeModel: string
  band: VehicleHealthBand
  inspectedJobCode: string | null
  findings: number
  flaggedFindings: number
  worstFinding: string | null
  openDtcs: number
  highDtcs: number
  lastServiceAt: string | null
  daysSinceService: number | null
}

/** `GET /vehicle-health`. The three `*Tracked`/telemetry flags are false:
 *  service due-ness, continuous telemetry and a percentage score are measured
 *  nowhere, and the screen names them rather than showing zeros. */
export interface VehicleHealthOverview {
  vehicles: number
  byBand: Record<VehicleHealthBand, number>
  rows: VehicleHealthRow[]
  truncated: boolean
  serviceDueTracked: boolean
  continuousTelemetry: boolean
  scoreTracked: boolean
}

export interface VehicleHealthApi {
  overview(): Promise<VehicleHealthOverview>
}

export function createVehicleHealthApi(baseUrl: string): VehicleHealthApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<VehicleHealthOverview>(`${root}/vehicle-health`)
    },
  }
}

export const vehicleHealthApi: VehicleHealthApi | null = API_URL ? /* @__PURE__ */ createVehicleHealthApi(API_URL) : null

/** `GET /diagnostics/hub-summary`. Live and mock readings are separate counts
 *  on purpose; `onlineTracked` is false because nothing observes a device's
 *  connection while the bridge is not live. */
export interface DiagnosticsHubSummary {
  bridge: { configured: boolean; state: string; requires: string[]; transport: string }
  devices: number
  devicesWithCodes: number
  devicesByStatus: { status: string; devices: number }[]
  readings: number
  openCodes: number
  liveReadings: number
  mockReadings: number
  readingsToday: number
  lastReadAt: string | null
  openCodesBySeverity: { severity: string; readings: number }[]
  onlineTracked: boolean
}

export interface DiagnosticsHubApi {
  summary(): Promise<DiagnosticsHubSummary>
}

export function createDiagnosticsHubApi(baseUrl: string): DiagnosticsHubApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<DiagnosticsHubSummary>(`${root}/diagnostics/hub-summary`)
    },
  }
}

export const diagnosticsHubApi: DiagnosticsHubApi | null = API_URL ? /* @__PURE__ */ createDiagnosticsHubApi(API_URL) : null

/** One walkthrough clip (`GET /estimate-videos`). `url` is the authenticated
 *  byte route relative to the API root; the storage key never reaches here. */
export interface EstimateVideoRow extends EntityMeta {
  estimateId: string
  mimeType: string
  sizeBytes: number
  caption: string
  uploadedBy: string | null
  uploadedAt: string
  url: string
}

export interface VideoEstimateEntry {
  estimateId: string
  code: string
  customerName: string
  vehicleLabel: string
  status: string
  totalHalalas: number
  videos: number
  lastUploadAt: string
}

/** `GET /video-estimates`. `customerViewingTracked` is false: no customer path
 *  serves these clips, so no view is ever recorded. */
export interface VideoEstimatesOverview {
  videos: number
  estimatesWithVideo: number
  byStatus: { status: string; estimates: number }[]
  estimates: VideoEstimateEntry[]
  truncated: boolean
  customerViewingTracked: boolean
}

export interface VideoEstimatesApi {
  overview(): Promise<VideoEstimatesOverview>
  /** Multipart — the one request shape `request()` does not send. */
  upload(estimateId: string, file: File, caption?: string): Promise<EstimateVideoRow>
}

export function createVideoEstimatesApi(baseUrl: string): VideoEstimatesApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async overview() {
      return request<VideoEstimatesOverview>(`${root}/video-estimates`)
    },
    async upload(estimateId, file, caption) {
      const url = apiUrl(`${root}/estimates/${encodeURIComponent(estimateId)}/videos`)
      if (caption) url.searchParams.set('caption', caption)
      const form = new FormData()
      form.append('file', file)
      const headers = new Headers({ accept: 'application/json' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(url.toString(), {
          method: 'POST',
          body: form,
          headers,
          credentials: 'include',
        })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      const body = text ? (JSON.parse(text) as unknown) : null
      if (!response.ok) {
        const envelope = (body ?? {}) as ErrorBody
        throw new RepositoryError(
          (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
          errorWording(envelope.error, `Request failed with status ${response.status}.`),
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId, messages: envelope.error?.messages },
        )
      }
      return body as EstimateVideoRow
    },
  }
}

export const videoEstimatesApi: VideoEstimatesApi | null = API_URL ? /* @__PURE__ */ createVideoEstimatesApi(API_URL) : null

/** `GET /integrations/oem-subscriptions/summary`. Every figure is counted
 *  over the tools that record it, and is null when none does. */
export interface OemSubscriptionSummary {
  tools: number
  withTerms: number
  active: number
  expiringSoon: number
  expiringWithinDays: number
  expired: number
  seats: number | null
  seatsRecorded: number
  seatsInUse: number | null
  seatsInUseRecorded: number
  annualCostHalalas: number | null
  annualCostRecorded: number
}

export interface OemSubscriptionTerms {
  seats?: number | null
  seatsInUse?: number | null
  annualCostHalalas?: number | null
  subscriptionStatus?: 'active' | 'trial' | 'expired' | 'cancelled' | null
  renewsOn?: string | null
}

export interface OemSubscriptionsApi {
  summary(): Promise<OemSubscriptionSummary>
  create(input: { brand: string; tool: string; protocol?: string } & OemSubscriptionTerms): Promise<OemToolRow>
  update(id: string, terms: OemSubscriptionTerms): Promise<OemToolRow>
}

export function createOemSubscriptionsApi(baseUrl: string): OemSubscriptionsApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async summary() {
      return request<OemSubscriptionSummary>(`${root}/integrations/oem-subscriptions/summary`)
    },
    async create(input) {
      return request<OemToolRow>(`${root}/integrations/oem-subscriptions`, {
        method: 'POST',
        body: JSON.stringify(input),
      })
    },
    async update(id, terms) {
      return request<OemToolRow>(`${root}/integrations/oem-subscriptions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(terms),
      })
    },
  }
}

export const oemSubscriptionsApi: OemSubscriptionsApi | null = API_URL ? /* @__PURE__ */ createOemSubscriptionsApi(API_URL) : null

/* ── BLK-013 wave 2 · pack AH2 — admin remainder: its own file for the same
 * 1,000-line budget. The names are unchanged for every importer. ── */
export * from './apis-admin-remainder'

/* ── MM-05: per-vehicle cost of ownership ── */
/* Its own file: `apis-vehicle.ts` had reached the 1,000-line budget the UX
 * ratchet enforces. The names are unchanged for every importer. */
export * from './apis-vehicle-cost'
/* ── MM-03: maintenance schedules — its own file for the same budget. ── */
export * from './apis-maintenance'
