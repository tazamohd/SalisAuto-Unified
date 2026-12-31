/** The repair-authorization lifecycle — named actions over the stage machine
 *  (`server/src/routes/repair-cases.ts`). Live only, like every lifecycle API
 *  here: a stage move is a server transition under RLS, RBAC, segregation of
 *  duties and the approval ceiling, and a mock that faked one would be the
 *  fake-completion this seam refuses.
 *
 *  The OTP endpoints return a verdict body (`{ verified: false, reason }`) on
 *  401/410 rather than the error envelope, exactly like the estimate-signature
 *  OTP — `acceptBody` hands those back as results so the screen can show
 *  "wrong code, 2 attempts left" instead of a generic failure.
 *
 *  Photo upload is multipart, so it bypasses the JSON `request` helper the way
 *  `screens/workshop-ops/ops-api.ts` does. Bytes come back only through
 *  `GET /repair-case-photos/:id/file`, which `useAuthenticatedMediaUrl`
 *  fetches with the bearer token. */
import type {
  RepairCaseDecisionRow,
  RepairCaseLineRow,
  RepairCasePhotoRow,
  RepairCaseRow,
  RepairCaseWorkspace,
} from './rows-repair-cases'
import type { MutationOptions, RepositoryErrorCode } from './types'
import { API_URL } from './active'
import { errorWording, getAccessToken, request, type ErrorBody } from './http'
import { RepositoryError } from './types'

export interface RepairCaseCreateInput {
  insurerName: string
  insurerNameAr?: string
  insurerProviderId?: string
  policyNo: string
  claimRef: string
  najmRef?: string
  lossDate: string
  vehicleMake: string
  vehicleYear: number
  vehiclePlate: string
  vehicleVin: string
  policyVin: string
  policyPlate: string
  holderName: string
  holderIdLast4: string
  holderPhone: string
  deductibleHalalas?: number
  claimId?: string
  policyId?: string
  incidentId?: string
  customerId?: string
}

export interface RepairCaseReferencesInput {
  insurerName?: string
  insurerNameAr?: string
  insurerProviderId?: string
  policyNo: string
  claimRef: string
  najmRef?: string
  lossDate: string
}

export interface RepairCaseLineInput {
  description: string
  kind: 'part' | 'labour' | 'paint'
  quantity: number
  unitHalalas: number
}

export interface RepairCaseOtpRequested {
  challengeId: string
  expiresAt: string
  /** Masked — last three digits only. */
  destination: string
}

export type RepairCaseOtpVerdict =
  | { verified: true; case: RepairCaseRow }
  | { verified: false; reason: string; attemptsLeft?: number }

export interface RepairCasesApi {
  create(input: RepairCaseCreateInput, options?: MutationOptions): Promise<RepairCaseRow>
  confirmReferences(id: string, body: RepairCaseReferencesInput): Promise<RepairCaseRow>
  verifyHolder(id: string, idLast4: string): Promise<RepairCaseRow>
  requestConsentOtp(id: string): Promise<RepairCaseOtpRequested>
  verifyConsentOtp(id: string, body: { challengeId: string; code: string }): Promise<RepairCaseOtpVerdict>
  recordConsent(id: string, kind: 'share' | 'use'): Promise<RepairCaseRow>
  withdrawConsent(id: string, kind: 'share' | 'use'): Promise<RepairCaseRow>
  verificationComplete(id: string): Promise<RepairCaseRow>
  replaceLines(id: string, lines: RepairCaseLineInput[]): Promise<RepairCaseLineRow[]>
  uploadPhoto(id: string, phase: 'damage' | 'after', file: File, caption?: string): Promise<RepairCasePhotoRow>
  removePhoto(id: string, photoId: string): Promise<{ removed: boolean }>
  submit(id: string): Promise<RepairCaseRow>
  decide(
    id: string,
    body: { decision: 'approve' | 'amend' | 'reject'; approvedHalalas?: number; note?: string },
  ): Promise<RepairCaseRow>
  /** Closes a mistyped file at intake or verify with the `void` outcome,
   *  freeing its claim reference for a corrected intake. */
  voidCase(id: string, note: string): Promise<RepairCaseRow>
  startRepair(id: string): Promise<RepairCaseRow>
  requestSupplement(id: string, note: string): Promise<RepairCaseRow>
  finishRepair(id: string): Promise<RepairCaseRow>
  /** Verifies the policyholder's sign-off OTP; a staff click alone cannot
   *  fabricate the settlement prerequisite. */
  signoff(id: string, body: { challengeId: string; code: string }): Promise<RepairCaseOtpVerdict>
  attachPartsInvoice(id: string, reference: string): Promise<RepairCaseRow>
  requestSignoffOtp(id: string): Promise<RepairCaseOtpRequested>
  complete(id: string): Promise<RepairCaseRow>
  linkInvoices(id: string, body: { insurerInvoiceId?: string; customerInvoiceId?: string }): Promise<RepairCaseRow>
  recordPayment(id: string, kind: 'insurer' | 'deductible'): Promise<RepairCaseRow>
  close(id: string): Promise<RepairCaseRow>
  workspace(id: string): Promise<RepairCaseWorkspace>
  /** The relative path `useAuthenticatedMediaUrl` fetches a photo's bytes from. */
  photoFileUrl(photoId: string): string
  decisions(id: string): Promise<RepairCaseDecisionRow[]>
}

export function createRepairCasesApi(baseUrl: string): RepairCasesApi {
  const root = baseUrl.replace(/\/$/, '')
  const kase = (id: string) => `${root}/repair-cases/${encodeURIComponent(id)}`
  const post = <TResult>(url: string, body?: unknown) =>
    request<TResult>(url, { method: 'POST', body: body === undefined ? '{}' : JSON.stringify(body) })
  return {
    async create(input, options = {}) {
      return request<RepairCaseRow>(`${root}/repair-cases`, {
        method: 'POST',
        body: JSON.stringify(input),
        idempotencyKey: options.idempotencyKey,
      })
    },
    async confirmReferences(id, body) {
      return post(`${kase(id)}/confirm-references`, body)
    },
    async verifyHolder(id, idLast4) {
      return post(`${kase(id)}/verify-holder`, { idLast4 })
    },
    async requestConsentOtp(id) {
      return post(`${kase(id)}/consent-otp/request`)
    },
    async verifyConsentOtp(id, body) {
      return request<RepairCaseOtpVerdict>(`${kase(id)}/consent-otp/verify`, {
        method: 'POST',
        body: JSON.stringify(body),
        acceptBody: (status, parsed) =>
          (status === 401 || status === 410) &&
          typeof parsed === 'object' &&
          parsed !== null &&
          'verified' in parsed,
      })
    },
    async recordConsent(id, kind) {
      return post(`${kase(id)}/consent`, { kind })
    },
    async withdrawConsent(id, kind) {
      return post(`${kase(id)}/consent/withdraw`, { kind })
    },
    async verificationComplete(id) {
      return post(`${kase(id)}/verification-complete`)
    },
    async replaceLines(id, lines) {
      return post(`${kase(id)}/lines`, { lines })
    },
    async uploadPhoto(id, phase, file, caption) {
      const form = new FormData()
      form.append('file', file)
      const query = `?phase=${phase}${caption ? `&caption=${encodeURIComponent(caption)}` : ''}`
      const headers = new Headers({ accept: 'application/json' })
      const token = getAccessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${kase(id)}/photos${query}`, {
          method: 'POST',
          headers,
          body: form,
          credentials: 'include',
        })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const parsed: unknown = await response.json().catch(() => ({}))
      if (!response.ok) {
        const error = (parsed as ErrorBody | null)?.error
        throw new RepositoryError(
          (error?.code as RepositoryErrorCode) ?? 'bad_request',
          errorWording(error, 'The photo could not be uploaded.'),
          { status: response.status, messages: error?.messages },
        )
      }
      return parsed as RepairCasePhotoRow
    },
    async removePhoto(id, photoId) {
      return post(`${kase(id)}/photos/${encodeURIComponent(photoId)}/remove`)
    },
    async submit(id) {
      return post(`${kase(id)}/submit`)
    },
    async decide(id, body) {
      return post(`${kase(id)}/decision`, body)
    },
    async voidCase(id, note) {
      return post(`${kase(id)}/void`, { note })
    },
    async startRepair(id) {
      return post(`${kase(id)}/start-repair`)
    },
    async requestSupplement(id, note) {
      return post(`${kase(id)}/supplement`, { note })
    },
    async finishRepair(id) {
      return post(`${kase(id)}/finish`)
    },
    async requestSignoffOtp(id) {
      return post(`${kase(id)}/signoff-otp/request`)
    },
    async signoff(id, body) {
      return request<RepairCaseOtpVerdict>(`${kase(id)}/signoff`, {
        method: 'POST',
        body: JSON.stringify(body),
        acceptBody: (status, parsed) =>
          (status === 401 || status === 410) &&
          typeof parsed === 'object' &&
          parsed !== null &&
          'verified' in parsed,
      })
    },
    async attachPartsInvoice(id, reference) {
      return post(`${kase(id)}/parts-invoice`, { reference })
    },
    async complete(id) {
      return post(`${kase(id)}/complete`)
    },
    async linkInvoices(id, body) {
      return post(`${kase(id)}/link-invoices`, body)
    },
    async recordPayment(id, kind) {
      return post(`${kase(id)}/payments`, { kind })
    },
    async close(id) {
      return post(`${kase(id)}/close`)
    },
    async workspace(id) {
      return request<RepairCaseWorkspace>(`${kase(id)}/workspace`)
    },
    photoFileUrl(photoId) {
      return `repair-case-photos/${encodeURIComponent(photoId)}/file`
    },
    async decisions(id) {
      const result = await request<{ rows?: RepairCaseDecisionRow[] } | RepairCaseDecisionRow[]>(
        `${root}/repair-case-decisions?filter[caseId]=${encodeURIComponent(id)}`,
      )
      return Array.isArray(result) ? result : (result.rows ?? [])
    },
  }
}

/** The repair-authorization lifecycle (stage machine, identity/consent OTP,
 *  estimate revisions, the insurer's decision, the ZATCA-gated close), live
 *  only. Null on the fixtures: every one of those is a server transition
 *  under RLS, RBAC, SoD and the approval ceiling, and a mock that faked one
 *  would be the fake-completion this seam refuses. */
export const repairCasesApi: RepairCasesApi | null = API_URL ? createRepairCasesApi(API_URL) : null
