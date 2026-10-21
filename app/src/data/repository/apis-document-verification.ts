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

/** The five documents this system holds about a car and about the person who
 *  drives it. The same five names the server, the driver's roster and the
 *  expiry engine use. */
export type DocumentKind =
  | 'registration'
  | 'insurance'
  | 'periodic_inspection'
  | 'driving_licence'
  | 'iqama'

/** `unverified` — nobody has checked this document. `verified` · `failed` —
 *  somebody did, and wrote why. There is no fourth state, and a blank never
 *  reads as a pass. */
export type DocumentVerificationStatus = 'unverified' | 'verified' | 'failed'

/** `manual` — a staff member checked the paper. `gov_api` — an official
 *  source answered; reserved, because no government access is configured. */
export type DocumentVerificationSource = 'manual' | 'gov_api'

/** One document's verification state. `_id` is null while nobody has checked
 *  the document: an unchecked document is listed as unverified, not missing. */
export interface DocumentVerificationRow {
  _id: string | null
  _version: number | null
  _createdAt: string | null
  _updatedAt: string | null
  subjectKind: 'vehicle' | 'driver'
  subjectId: string
  documentKind: DocumentKind
  referenceNumber: string | null
  verificationStatus: DocumentVerificationStatus
  verificationSource: DocumentVerificationSource | null
  verifiedAt: string | null
  verifiedBy: string | null
  verificationNote: string | null
}

/** Why the official check cannot be run, in both languages, so the screen can
 *  explain the disabled button in the reader's language. */
export interface OfficialVerificationAvailability {
  available: boolean
  port: 'DocumentVerifier'
  integration: string
  code: 'external_dependency_unavailable'
  message: { en: string; ar: string }
  doc: string
}

export interface DocumentVerificationList {
  subjectKind: 'vehicle' | 'driver'
  subjectId: string
  documents: DocumentVerificationRow[]
  byStatus: { unverified: number; verified: number; failed: number }
  officialVerification: OfficialVerificationAvailability
}

/** The verification hook (GV-02). */
export interface DocumentVerificationApi {
  list(subjectKind: 'vehicle' | 'driver', subjectId: string): Promise<DocumentVerificationList>
  /** A staff member's own check. The note is the reason, and it is required. */
  verifyManually(
    subjectKind: 'vehicle' | 'driver',
    subjectId: string,
    documentKind: DocumentKind,
    body: { outcome: 'verified' | 'failed'; note: string; referenceNumber?: string | null },
  ): Promise<DocumentVerificationRow>
  /** The official check. It answers with an explicit refusal today — the
   *  server says it cannot run, rather than the client guessing. */
  verifyWithOfficialSource(
    subjectKind: 'vehicle' | 'driver',
    subjectId: string,
    documentKind: DocumentKind,
  ): Promise<DocumentVerificationRow>
}

export function createDocumentVerificationApi(baseUrl: string): DocumentVerificationApi {
  const root = baseUrl.replace(/\/$/, '')
  const path = (
    subjectKind: 'vehicle' | 'driver',
    subjectId: string,
    documentKind: DocumentKind,
  ) => `${root}/document-verifications/${subjectKind}/${encodeURIComponent(subjectId)}/${documentKind}`
  return {
    async list(subjectKind, subjectId) {
      return request<DocumentVerificationList>(
        `${root}/document-verifications/${subjectKind}/${encodeURIComponent(subjectId)}`,
      )
    },
    async verifyManually(subjectKind, subjectId, documentKind, body) {
      return request<DocumentVerificationRow>(path(subjectKind, subjectId, documentKind) + '/verify', {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    async verifyWithOfficialSource(subjectKind, subjectId, documentKind) {
      return request<DocumentVerificationRow>(
        path(subjectKind, subjectId, documentKind) + '/verify-official',
        { method: 'POST', body: JSON.stringify({}) },
      )
    },
  }
}

export const documentVerificationApi: DocumentVerificationApi | null = API_URL
  ? createDocumentVerificationApi(API_URL)
  : null
