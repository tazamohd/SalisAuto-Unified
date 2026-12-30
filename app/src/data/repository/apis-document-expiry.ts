import { request } from './http'
import { API_URL } from './active'

/** Document expiry alerts (MM-02).
 *
 *  Its own slice, beside the verification one, for the same reason that one
 *  has its own: a vehicle's papers and the alerts raised from them are
 *  different questions, and a slice that carries both is a slice nobody can
 *  read.
 *
 *  The seam itself: an expiry alert is something the server's daily job
 *  raised, so it is live-only. On a fixture build `documentExpiryApi` is
 *  `null` and the screens say so — an expiry date invented locally would be a
 *  fabrication of exactly the kind this seam refuses.
 */

/** The five documents this system holds about a car and about the person who
 *  drives it. The same five names the server, the driver's roster and the
 *  expiry engine use. */
export type ExpiryDocumentKind =
  | 'registration'
  | 'insurance'
  | 'periodic_inspection'
  | 'driving_licence'
  | 'iqama'
  | 'certificate'

/** How loudly an alert speaks. A statement about time and nothing else: the
 *  closer the date, the more urgent. What an expired document *permits* is a
 *  question this system has not been able to answer — see
 *  `docs/gov-access/REGISTER.md` G-03 — so nothing here says. */
export type ExpirySeverity = 'info' | 'warning' | 'critical'

/** One raised alert. */
export interface ExpiryAlertRow {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  /** The vehicle's id or the driver's id. */
  subjectId: string
  subjectKind: 'vehicle' | 'driver' | 'certificate'
  kind: ExpiryDocumentKind
  /** A plate for a vehicle, the holder's name for a driver. */
  subjectLabel: string
  documentId: string
  /** The last day the document is inside its term. */
  expiryDate: string
  /** The lead time this alert fired at — 60, 30 or 7 days. */
  thresholdDays: number
  daysLeftAtFire: number
  severity: ExpirySeverity
  notificationId: string | null
  acknowledgedAt: string | null
}

/** The outstanding alerts, and the lead times they were raised under. */
export interface ExpiryAlertList {
  /** Lead times in force, largest first. */
  leadTimes: number[]
  rows: ExpiryAlertRow[]
  /** True when `rows` is not the whole list. */
  truncated: boolean
  bySeverity: { info: number; warning: number; critical: number }
}

/** A vehicle's own paper, with the days left counted from today. */
export interface VehicleExpiryDocumentRow {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  vehicleId: string
  kind: 'registration' | 'insurance' | 'periodic_inspection'
  referenceNumber: string | null
  issuedOn: string | null
  expiresOn: string
  notes: string | null
  /** Negative once the date has passed. */
  daysLeft: number
  severity: ExpirySeverity
  expired: boolean
  /** When the owner was last texted about this date, null if never. */
  lastRemindedAt: string | null
  /** The message in both languages, composed by the server, so the text and
   *  the WhatsApp message say the same thing. */
  reminderText: string
}

export interface ExpiryApi {
  /** The outstanding alerts for this tenant, soonest expiry first. */
  listAlerts(): Promise<ExpiryAlertList>
  /** Takes an alert on. */
  acknowledge(alertId: string): Promise<{ _id: string; acknowledged: boolean }>
  /** The lead times in force, and the tenant's own if it has chosen any. */
  getSettings(): Promise<{ leadTimes: number[] | null; effectiveLeadTimes: number[] }>
  /** Changes the lead times. */
  setSettings(leadTimes: number[]): Promise<{ leadTimes: number[]; effectiveLeadTimes: number[] }>
  /** Runs the sweep now, rather than waiting for the daily job. */
  sweepNow(): Promise<{ raised: number; skipped: number; items: number }>
  /** The papers one vehicle holds. */
  listVehicleDocuments(vehicleId: string): Promise<VehicleExpiryDocumentRow[]>
  /** Records a paper. */
  createVehicleDocument(input: {
    vehicleId: string
    kind: 'registration' | 'insurance' | 'periodic_inspection'
    referenceNumber?: string | null
    issuedOn?: string | null
    expiresOn: string
    notes?: string | null
  }): Promise<{ _id: string; vehicleId: string; kind: string; expiresOn: string }>
  /** Texts the owner about one paper. `mock` means no message left the
   *  building: this deployment only simulates texts. */
  remindOwner(documentId: string): Promise<{ _id: string; mock: boolean; lastRemindedAt: string | null }>
}

export function createExpiryApi(baseUrl: string): ExpiryApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async listAlerts() {
      return request<ExpiryAlertList>(`${root}/document-expiries`)
    },
    async acknowledge(alertId) {
      return request<{ _id: string; acknowledged: boolean }>(
        `${root}/document-expiries/${encodeURIComponent(alertId)}/acknowledge`,
        { method: 'POST', body: JSON.stringify({}) },
      )
    },
    async getSettings() {
      return request<{ leadTimes: number[] | null; effectiveLeadTimes: number[] }>(
        `${root}/document-expiry/settings`,
      )
    },
    async setSettings(leadTimes) {
      return request<{ leadTimes: number[]; effectiveLeadTimes: number[] }>(
        `${root}/document-expiry/settings`,
        { method: 'PUT', body: JSON.stringify({ leadTimes }) },
      )
    },
    async sweepNow() {
      return request<{ raised: number; skipped: number; items: number }>(`${root}/document-expiry/sweep`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    },
    async listVehicleDocuments(vehicleId) {
      return request<VehicleExpiryDocumentRow[]>(
        `${root}/vehicle-documents?vehicleId=${encodeURIComponent(vehicleId)}`,
      )
    },
    async createVehicleDocument(input) {
      return request<{ _id: string; vehicleId: string; kind: string; expiresOn: string }>(
        `${root}/vehicle-documents`,
        { method: 'POST', body: JSON.stringify(input) },
      )
    },
    async remindOwner(documentId) {
      return request<{ _id: string; mock: boolean; lastRemindedAt: string | null }>(
        `${root}/vehicle-documents/${encodeURIComponent(documentId)}/remind`,
        { method: 'POST' },
      )
    },
  }
}

export const documentExpiryApi: ExpiryApi | null = API_URL ? /* @__PURE__ */ createExpiryApi(API_URL) : null
