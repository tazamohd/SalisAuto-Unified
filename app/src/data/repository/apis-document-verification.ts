import type { EntityMeta } from './types'
import { request } from './http'
import { API_URL } from './active'

/** Vehicle and driver document verification (GV-02, N01 + N03).
 *
 *  Its own slice, rather than another block in `apis-vehicle.ts`, for one
 *  reason: the vehicle slice is at the size the UX ratchet allows, and a
 *  feature that is about *people's papers* reads better beside the driver's
 *  roster than inside the vehicle's.
 *
 *  The seam itself: a verification is a recorded act with an auditor, so it is
 *  live-only, exactly like every other live slice here. On a fixture build
 *  `documentVerificationApi` is `null` and the screens say so — a "verified"
 *  invented locally would be a fabrication of the kind this seam refuses.
 */

/** One document a workshop holds about a car or about the person driving it,
 *  as `GET /vehicle-driver-documents` presents it. Mirrors
 *  `vehicleDriverDocumentRow` in `@salis/contract` — the server's shape, not a
 *  second opinion about it. */
export interface VehicleDriverDocumentRow extends EntityMeta {
  /** Required here, unlike the optional `_id` on `EntityMeta`: these rows only
   *  ever come from the server (the accessor is null on a fixture build), and
   *  every action on a document addresses it by id. */
  _id: string
  subject: 'vehicle' | 'driver'
  subjectId: string
  /** A plate for a vehicle, the holder's name for a person. Denormalised by
   *  the server for the list; never sent back as input. */
  subjectLabel: string
  documentType: 'registration' | 'insurance' | 'inspection' | 'driving_licence' | 'iqama'
  referenceNumber: string | null
  issuedOn: string | null
  expiresOn: string | null
  /** Three states and no fourth. `unverified` is "nobody has looked", which
   *  must never render as a pass. */
  verificationStatus: 'unverified' | 'verified' | 'failed'
  /** Null while unverified: there is no source behind "nobody has looked". */
  verificationSource: 'manual' | 'gov_api' | null
  verifiedAt: string | null
  verifiedBy: string | null
  verificationNote: string | null
  notes: string | null
}

/** Why the official check cannot be run, and what would change that.
 *
 *  The **server** decides this, because the server is what knows which
 *  adapters are registered. The screen renders the reason and disables its
 *  button; it never works the answer out for itself, or the day access is
 *  granted would need a frontend change too. */
export interface OfficialVerificationAvailability {
  /** False until an adapter for an official source is registered and
   *  configured. Nothing in this product sets it true today. */
  available: boolean
  port: 'DocumentVerifier'
  integration: string
  code: 'external_dependency_unavailable'
  /** Both languages, so the button's reason cannot drift from the API's. */
  message: { en: string; ar: string }
  /** The file holding the open questions for the official source. */
  doc: string
}

/** `GET /vehicle-driver-documents` — the documents on one subject, with the
 *  official check's availability carried beside them. */
export interface VehicleDriverDocumentList {
  subject: 'vehicle' | 'driver' | null
  subjectId: string | null
  documents: VehicleDriverDocumentRow[]
  byStatus: { unverified: number; verified: number; failed: number }
  officialVerification: OfficialVerificationAvailability
}

export interface DocumentVerificationApi {
  /** The documents on one vehicle, or on one driver. */
  list(query: { vehicleId?: string; customerId?: string }): Promise<VehicleDriverDocumentList>
  /** `POST /vehicle-driver-documents/:id/verify` — a staff member's own check.
   *  `note` is required by the contract and by the table's CHECK: an
   *  unexplained "verified" is the one row nobody can audit. */
  verifyManually(
    id: string,
    body: { outcome: 'verified' | 'failed'; note: string; referenceNumber?: string | null },
  ): Promise<VehicleDriverDocumentRow>
  /** `POST /vehicle-driver-documents/:id/verify-official` — the official check.
   *
   *  Today this **always** rejects, with a 503 carrying
   *  `external_dependency_unavailable`: no government access is configured, so
   *  no authority has been asked. It is here so the seam is real rather than
   *  imagined — the screen keeps its button disabled from
   *  `officialVerification.available` and never calls this. */
  verifyOfficially(id: string): Promise<VehicleDriverDocumentRow>
}

export function createDocumentVerificationApi(baseUrl: string): DocumentVerificationApi {
  const root = baseUrl.replace(/\/$/, '')
  const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) })
  return {
    async list(query) {
      const params = new URLSearchParams()
      if (query.vehicleId) params.set('vehicleId', query.vehicleId)
      if (query.customerId) params.set('customerId', query.customerId)
      const suffix = params.size > 0 ? `?${params.toString()}` : ''
      return request<VehicleDriverDocumentList>(`${root}/vehicle-driver-documents${suffix}`)
    },
    async verifyManually(id, body) {
      return request<VehicleDriverDocumentRow>(
        `${root}/vehicle-driver-documents/${encodeURIComponent(id)}/verify`,
        post(body),
      )
    },
    async verifyOfficially(id) {
      return request<VehicleDriverDocumentRow>(
        `${root}/vehicle-driver-documents/${encodeURIComponent(id)}/verify-official`,
        post({}),
      )
    },
  }
}

/** Live only. Null on the fixture build, where there is no server to say which
 *  documents exist or whether an official source is reachable — and a panel
 *  that invented either would be exactly the fabrication this seam refuses. */
export const documentVerificationApi: DocumentVerificationApi | null = API_URL
  ? /* @__PURE__ */ createDocumentVerificationApi(API_URL)
  : null
