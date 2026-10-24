import * as T from '../generated/tables'
import { type EntityMeta, RepositoryError, type RepositoryErrorCode } from './types'
import type { WithMeta } from './rows'
import { accessToken, apiUrl, type ErrorBody, request } from './http'
import { API_URL } from './active'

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
  decode(vin: string): Promise<{ log: VinDecodeRow; decode: VinDecodeResult }>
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

export const vinApi: VinApi | null = API_URL ? createVinApi(API_URL) : null

/** `POST /appointments/:id/job-card` (DF-007): a kept booking becomes a job
 *  card. The server copies the customer, the vehicle and the booked
 *  technician from the appointment and marks it completed; only the job-card
 *  service (an enum the free-text booking label cannot be mapped to), the
 *  priority and the complaint come from the caller. Answers the job card as
 *  `GET /jobs` presents it. */
export interface AppointmentsApi {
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

export const appointmentsApi: AppointmentsApi | null = API_URL ? createAppointmentsApi(API_URL) : null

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
export interface PublicApi {
  garages(query: { lat?: number; lng?: number; q?: string; limit?: number }): Promise<PublicGarage[]>
  registerCustomer(input: {
    garageId: string
    name: string
    phone: string
    email: string
    password: string
  }): Promise<{ status: 'pending'; message: string; expiresAt: string }>
  verifyCustomer(input: { phone: string; code: string }): Promise<{ verified: boolean }>
  resendCustomerCode(input: { phone: string }): Promise<unknown>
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

export const publicApi: PublicApi | null = API_URL ? createPublicApi(API_URL) : null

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

export const towingApi: TowingApi | null = API_URL ? createTowingApi(API_URL) : null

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

export const vehicleHealthApi: VehicleHealthApi | null = API_URL ? createVehicleHealthApi(API_URL) : null

/** `GET /vehicles/:id/maintenance` and the actions on a schedule (MM-03). The
 *  next-due figures are computed by the server from the vehicle's last service
 *  and odometer (`maintenanceNextDue` in `@salis/contract`); the client never
 *  derives a due date of its own. */
export type MaintenanceStatus = 'unknown' | 'ok' | 'due_soon' | 'due' | 'overdue'

/** Mirrors `MaintenanceScheduleRow` in `@salis/contract`, transcribed because
 *  the app's repository layer does not import the contract. */
export interface MaintenanceScheduleRow extends EntityMeta {
  _id: string
  vehicleId: string
  templateId: string
  templateName: string
  intervalKm: number | null
  intervalDays: number | null
  lastServiceKm: number | null
  lastServiceAt: string | null
  snoozedUntil: string | null
  currentKm: number | null
  dueKm: number | null
  dueDate: string | null
  kmRemaining: number | null
  daysRemaining: number | null
  status: MaintenanceStatus
  basis: 'km' | 'date' | null
  snoozed: boolean
}

export interface VehicleMaintenance {
  vehicleId: string
  vehicleType: string | null
  today: string
  rows: MaintenanceScheduleRow[]
}

export interface MaintenanceApi {
  forVehicle(vehicleId: string): Promise<VehicleMaintenance>
  snooze(scheduleId: string, until: string): Promise<MaintenanceScheduleRow>
  unsnooze(scheduleId: string): Promise<MaintenanceScheduleRow>
}

export function createMaintenanceApi(baseUrl: string): MaintenanceApi {
  const root = baseUrl.replace(/\/$/, '')
  const post = <T>(path: string, body?: unknown) =>
    request<T>(`${root}${path}`, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
  return {
    forVehicle: (vehicleId) => request<VehicleMaintenance>(`${root}/vehicles/${encodeURIComponent(vehicleId)}/maintenance`),
    snooze: (scheduleId, until) => post(`/maintenance-schedules/${encodeURIComponent(scheduleId)}/snooze`, { until }),
    unsnooze: (scheduleId) => post(`/maintenance-schedules/${encodeURIComponent(scheduleId)}/unsnooze`),
  }
}

export const maintenanceApi: MaintenanceApi | null = API_URL ? createMaintenanceApi(API_URL) : null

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

export const diagnosticsHubApi: DiagnosticsHubApi | null = API_URL ? createDiagnosticsHubApi(API_URL) : null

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
          envelope.error?.message ?? `Request failed with status ${response.status}.`,
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
        )
      }
      return body as EstimateVideoRow
    },
  }
}

export const videoEstimatesApi: VideoEstimatesApi | null = API_URL ? createVideoEstimatesApi(API_URL) : null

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

export const oemSubscriptionsApi: OemSubscriptionsApi | null = API_URL ? createOemSubscriptionsApi(API_URL) : null

// ── BLK-013 wave 2 · pack AH2 ──
/* ------------------------------------------------------ admin remainder rows
 * Templates, documents, franchise units, workshop tools and their checkout
 * log, and the sales playbook. No design fixture exists for any of them, so
 * the shapes are declared here like `BranchRow`, mirroring the presenters in
 * `server/src/registry.ts`. */

/** A document or message template. `placeholders` is computed by the server
 *  from the stored text, never stored beside it. */
export interface DocumentTemplateRow extends EntityMeta {
  name: string
  kind: 'estimate' | 'invoice' | 'job-card' | 'sms' | 'whatsapp' | 'email'
  locale: 'ar' | 'en'
  subject: string | null
  body: string
  status: 'draft' | 'active' | 'archived'
  placeholders: string[]
}

/** An uploaded document's metadata. `url` is the gated byte route
 *  (`documents/:id/file`); the storage key never reaches the client. */
export interface DocumentRow extends EntityMeta {
  title: string
  category: string
  entityType: string | null
  entityId: string | null
  fileName: string
  mimeType: string
  sizeBytes: number
  sha256: string
  uploadedBy: string | null
  uploadedAt: string
  url: string
}

/** A franchise unit: one of the org's branches under an agreement. The
 *  royalty *due* is not here — it is computed server-side from the branch's
 *  issued invoices (`GET /franchise/royalty-summary`). */
export interface FranchiseUnitRow extends EntityMeta {
  id: string
  code: string
  branchId: string
  franchiseeName: string
  franchiseeContact: string | null
  agreementStart: string
  agreementEnd: string | null
  royaltyRateBps: number
  feeHalalas: number
  fee: string
  status: 'prospect' | 'active' | 'suspended' | 'terminated'
  notes: string | null
}

/** A tool in the workshop register. `holder*` is who has it checked out now,
 *  written only by the checkout/return routes. */
export interface WorkshopToolRow extends EntityMeta {
  id: string
  code: string
  name: string
  category: string
  serialNumber: string | null
  location: string | null
  assignedTechnicianId: string | null
  assignedTechnicianName: string | null
  calibrationDue: string | null
  /** Null when the tool is not on a service schedule — which is a different
   *  fact from "its next service is in the future" (GL-10). */
  maintenanceIntervalDays: number | null
  lastServicedOn: string | null
  maintenanceDue: string | null
  /** The date the current holder promised it back; null for an open-ended
   *  loan, which is never late. */
  expectedReturnOn: string | null
  warrantyId: string | null
  status: 'available' | 'checked_out' | 'maintenance' | 'retired'
  holderTechnicianId: string | null
  holderTechnicianName: string | null
  notes: string | null
}

/** One entry in the append-only checkout log. */
export interface WorkshopToolCheckoutRow extends EntityMeta {
  toolId: string
  toolCode: string
  action: 'checkout' | 'return'
  technicianId: string | null
  technicianName: string | null
  /** What was promised at the time, on both the checkout and the return row,
   *  so the log says on its own whether a return was late. */
  expectedReturnOn: string | null
  requestId: string | null
  note: string | null
  recordedAt: string
  recordedBy: string | null
}

/** A technician's ask for a tool, and the decision on it (GL-10). Read-only
 *  over the collection: it is created by `POST /workshop-tools/:id/requests`
 *  and moved only by approve / reject / cancel, or by the checkout that
 *  fulfils it. */
export interface WorkshopToolRequestRow extends EntityMeta {
  toolId: string
  toolCode: string
  toolName: string
  technicianId: string
  technicianName: string
  neededFrom: string | null
  expectedReturnOn: string
  reason: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'fulfilled'
  decidedAt: string | null
  decidedBy: string | null
  decisionNote: string | null
  checkoutId: string | null
  requestedBy: string | null
}

/** A sales playbook entry. No win rate or score: nothing records which entry
 *  an advisor followed on which sale. */
export interface SalesPlaybookEntryRow extends EntityMeta {
  title: string
  category: string
  body: string
  locale: 'ar' | 'en'
  position: number
  published: boolean
  publishedAt: string | null
}

/** `POST /document-templates/preview`. Always `preview: true`: the values are
 *  labelled sample text, never a real record. */
export interface TemplatePreviewResult {
  preview: true
  kind: DocumentTemplateRow['kind']
  locale: DocumentTemplateRow['locale']
  subject: string | null
  body: string
  used: string[]
  unknown: string[]
  malformed: string[]
}

export interface RoyaltyUnitSummary {
  code: string
  branchId: string
  branchName: string | null
  franchiseeName: string
  status: FranchiseUnitRow['status']
  royaltyRateBps: number
  feeHalalas: number
  /** Null when the agreement is not in force over any of the range. */
  window: { from: string; to: string | null } | null
  invoiceCount: number | null
  revenueHalalas: number | null
  royaltyDueHalalas: number | null
}

/** `GET /franchise/royalty-summary`. `royaltyPaidTracked` and
 *  `feeCollectedTracked` are false: no franchise payment ledger exists, so an
 *  outstanding balance cannot be shown. */
export interface RoyaltySummary {
  range: { from: string | null; to: string | null }
  timezone: string
  units: RoyaltyUnitSummary[]
  totals: { units: number; unitsWithWindow: number; revenueHalalas: number; royaltyDueHalalas: number }
  royaltyBase: 'issued_invoices_net_of_discount_ex_vat'
  royaltyPaidTracked: false
  feeCollectedTracked: false
}

/** `GET /workshop-tools/summary` — counted over every tool in scope (§A10). */
export interface WorkshopToolSummary {
  tools: number
  byStatus: { available: number; checkedOut: number; maintenance: number; retired: number }
  calibration: {
    overdue: number
    dueSoon: number
    windowDays: number
    noCalibrationDate: number
    asOf: string | null
    timezone: string
  }
  /** Loans in flight. `openEnded` is counted and never called late: a tool
   *  issued with no promised date has nothing to be late against (GL-10). */
  loans: { onLoan: number; late: number; dueToday: number; openEnded: number }
  maintenance: { overdue: number; dueSoon: number; neverServiced: number; notTracked: number; windowDays: number }
  requests: { pending: number; approved: number }
}

/** `GET /workshop-tools/late-returns` — every checked-out tool past its
 *  promised date, longest overdue first, over the whole register. */
export interface WorkshopToolLateReturns {
  asOf: string
  timezone: string
  rows: {
    id: string
    code: string
    name: string
    status: string
    holderTechnicianId: string | null
    holderTechnicianName: string | null
    expectedReturnOn: string
    daysLate: number
    severity: 'warning' | 'critical'
  }[]
  totals: { late: number; onLoanWithDate: number }
}

/** `GET /workshop-tools/maintenance-due` — the service reminders due today. */
export interface WorkshopToolMaintenanceDue {
  asOf: string
  timezone: string
  windowDays: number
  rows: {
    toolId: string
    toolCode: string
    toolName: string
    dueOn: string | null
    daysLeft: number | null
    standing: 'overdue' | 'due_soon' | 'never_serviced'
    severity: 'warning' | 'critical'
  }[]
  totals: { due: number; onSchedule: number }
}

export interface DocumentUploadInput {
  title: string
  category: string
  entityType?: string
  entityId?: string
}

/** The admin-remainder actions the generic collection router cannot serve:
 *  a template preview, a multipart document upload, the royalty and tool
 *  aggregates, the org's locale settings, and tool checkout/return. */
export interface AdminRemainderApi {
  previewTemplate(input: {
    kind: DocumentTemplateRow['kind']
    locale: DocumentTemplateRow['locale']
    subject?: string
    body: string
  }): Promise<TemplatePreviewResult>
  uploadDocument(file: File, input: DocumentUploadInput): Promise<DocumentRow>
  royaltySummary(range?: { from?: string; to?: string }): Promise<RoyaltySummary>
  toolSummary(): Promise<WorkshopToolSummary>
  toolLateReturns(): Promise<WorkshopToolLateReturns>
  toolMaintenanceDue(): Promise<WorkshopToolMaintenanceDue>
  checkoutTool(
    id: string,
    input: { technicianId: string; expectedReturnOn?: string; requestId?: string; note?: string },
  ): Promise<WorkshopToolRow>
  returnTool(id: string, input: { note?: string }): Promise<WorkshopToolRow>
  requestTool(
    id: string,
    input: { technicianId: string; expectedReturnOn: string; neededFrom?: string; reason?: string },
  ): Promise<WorkshopToolRequestRow>
  decideToolRequest(
    id: string,
    outcome: 'approve' | 'reject' | 'cancel',
    input?: { decisionNote?: string },
  ): Promise<WorkshopToolRequestRow>
  serviceTool(
    id: string,
    input: { servicedOn?: string; maintenanceIntervalDays?: number; nextDueOn?: string; note?: string },
  ): Promise<WorkshopToolRow>
}

export function createAdminRemainderApi(baseUrl: string): AdminRemainderApi {
  const root = baseUrl.replace(/\/$/, '')
  const json = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    async previewTemplate(input) {
      return request<TemplatePreviewResult>(`${root}/document-templates/preview`, json(input))
    },
    async uploadDocument(file, input) {
      const params = new URLSearchParams({ title: input.title, category: input.category })
      if (input.entityType && input.entityId) {
        params.set('entityType', input.entityType)
        params.set('entityId', input.entityId)
      }
      const form = new FormData()
      form.append('file', file)
      const headers = new Headers({ accept: 'application/json' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/documents/upload?${params.toString()}`, {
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
          envelope.error?.message ?? `Request failed with status ${response.status}.`,
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId },
        )
      }
      return body as DocumentRow
    },
    async royaltySummary(range = {}) {
      const params = new URLSearchParams()
      if (range.from) params.set('from', range.from)
      if (range.to) params.set('to', range.to)
      return request<RoyaltySummary>(`${root}/franchise/royalty-summary?${params.toString()}`)
    },
    async toolSummary() {
      return request<WorkshopToolSummary>(`${root}/workshop-tools/summary`)
    },
    async toolLateReturns() {
      return request<WorkshopToolLateReturns>(`${root}/workshop-tools/late-returns`)
    },
    async toolMaintenanceDue() {
      return request<WorkshopToolMaintenanceDue>(`${root}/workshop-tools/maintenance-due`)
    },
    async checkoutTool(id, input) {
      return request<WorkshopToolRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/checkout`, json(input))
    },
    async returnTool(id, input) {
      return request<WorkshopToolRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/return`, json(input))
    },
    async requestTool(id, input) {
      return request<WorkshopToolRequestRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/requests`, json(input))
    },
    async decideToolRequest(id, outcome, input = {}) {
      return request<WorkshopToolRequestRow>(
        `${root}/workshop-tool-requests/${encodeURIComponent(id)}/${outcome}`,
        json(input),
      )
    },
    async serviceTool(id, input) {
      return request<WorkshopToolRow>(`${root}/workshop-tools/${encodeURIComponent(id)}/service`, json(input))
    },
  }
}

/** Live only. Null on the fixture build: a preview, an upload, a royalty
 *  figure and a checkout all need the server, and the screens say so rather
 *  than substituting a figure. */
export const adminRemainderApi: AdminRemainderApi | null = API_URL ? createAdminRemainderApi(API_URL) : null

/* ── MM-05: per-vehicle cost of ownership ── */
/* Its own file: `apis-vehicle.ts` had reached the 1,000-line budget the UX
 * ratchet enforces. The names are unchanged for every importer. */
export * from './apis-vehicle-cost'
