/** Brand identity and the branded document engine (V5-02) — the client half of
 *  `server/src/routes/brand-profile.ts` and `server/src/routes/branded-documents.ts`.
 *
 *  Live only. A brand profile, a drawn document and an archive all live in the
 *  server's database, and a fixture build has no honest version of any of them,
 *  so `brandingApi` is null without `VITE_API_URL` and the screens say so.
 *
 *  **The server draws the document.** `preview` returns finished HTML; the
 *  screen shows it in a sandboxed frame, prints that frame, and saves that
 *  HTML. Nothing here builds markup, and no tenant colour ever reaches the
 *  app's own stylesheet — it exists only inside that returned document.
 */
/* The wire shapes, transcribed from `packages/contract/src/entities/
 * brand-profile.ts`: the repository layer does not depend on `@salis/contract`
 * (the server's tsconfig compiles this folder without the app's `@contract`
 * alias — see `apis-customer.ts`). `tests/unit/branding-contract-parity.test.ts`
 * holds each of these to the contract's type, so a change on one side is a red
 * test on the other. */
export type BrandedKind = 'invoice' | 'estimate' | 'job-card'
export type BrandedLocale = 'ar' | 'en'
export type OptionalBlock = 'logo' | 'letterhead' | 'branch-details' | 'body' | 'signature' | 'stamp' | 'footer-note'
export interface DocumentLayout {
  before: OptionalBlock[]
  after: OptionalBlock[]
}
export type BrandLayouts = Partial<Record<BrandedKind, DocumentLayout>>
export type BrandFont = 'sans' | 'serif' | 'naskh' | 'kufi'

export interface BrandProfileFields {
  nameAr: string
  nameEn: string
  taglineAr: string | null
  taglineEn: string | null
  primaryColour: string
  accentColour: string
  textColour: string
  fontFamily: BrandFont
  baseFontPt: number
  paper: 'a4' | 'a5'
  headerAlign: 'start' | 'center'
  logoDocumentId: string | null
  stampDocumentId: string | null
  signatureDocumentId: string | null
  letterheadDocumentId: string | null
  signatoryNameAr: string | null
  signatoryNameEn: string | null
  signatoryTitleAr: string | null
  signatoryTitleEn: string | null
  footerNoteAr: string | null
  footerNoteEn: string | null
}
export interface BrandProfileView extends BrandProfileFields {
  id: string
  version: number
  layouts: BrandLayouts
}
export interface BrandProfileUpsert extends BrandProfileFields {
  layouts?: BrandLayouts
  expectedVersion?: number
}
export interface BrandBranchFields {
  addressAr: string | null
  addressEn: string | null
  phone: string | null
  email: string | null
  hoursAr: string | null
  hoursEn: string | null
}
export interface BrandBranchView extends BrandBranchFields {
  branchId: string
  branchName: string
}
export type BrandBranchUpsert = Partial<BrandBranchFields>
export interface BrandedDocumentRequest {
  kind: BrandedKind
  locale: BrandedLocale
  record?: string
  templateId?: string
  sample?: boolean
}
export interface BrandedDocumentSend {
  to?: string
  locale?: BrandedLocale
}
export interface BrandedDocumentPreview {
  kind: BrandedKind
  locale: BrandedLocale
  sample: boolean
  html: string
  lockedBlocks: string[]
  emptyBlocks: OptionalBlock[]
  recordCode: string | null
}
export interface BrandedDocumentArchiveRow {
  id: string
  kind: BrandedKind
  locale: BrandedLocale
  recordCode: string
  title: string
  sha256: string
  brandVersion: number | null
  sizeBytes: number
  createdAt: string
}

import { API_URL } from './active'
import { errorWording, accessToken, type ErrorBody, request } from './http'
import { RepositoryError, type RepositoryErrorCode } from './types'

export interface BrandProfileState {
  profile: BrandProfileView | null
  branches: BrandBranchView[]
  defaults: {
    colours: { primary: string; accent: string; text: string }
    layout: DocumentLayout
    optionalBlocks: OptionalBlock[]
    lockedBlocks: Record<BrandedKind, string[]>
  }
}

export interface BrandingApi {
  state(): Promise<BrandProfileState>
  saveProfile(input: BrandProfileUpsert): Promise<BrandProfileView>
  saveBranch(branchId: string, input: BrandBranchUpsert): Promise<BrandBranchView>
  preview(input: BrandedDocumentRequest): Promise<BrandedDocumentPreview>
  archive(input: BrandedDocumentRequest): Promise<BrandedDocumentArchiveRow>
  archived(filter: { kind?: BrandedKind; record?: string }): Promise<{ rows: BrandedDocumentArchiveRow[] }>
  /** The archived document's HTML, exactly as it was drawn. */
  archivedHtml(id: string): Promise<string>
  send(id: string, input: BrandedDocumentSend): Promise<{ sent: boolean; mock: boolean; locale: string }>
}

export function createBrandingApi(baseUrl: string): BrandingApi {
  const root = baseUrl.replace(/\/$/, '')
  const body = (method: string, value: unknown) => ({ method, body: JSON.stringify(value) })
  return {
    state: () => request<BrandProfileState>(`${root}/brand-profile`),
    saveProfile: (input) => request<BrandProfileView>(`${root}/brand-profile`, body('PUT', input)),
    saveBranch: (branchId, input) =>
      request<BrandBranchView>(`${root}/brand-profile/branches/${encodeURIComponent(branchId)}`, body('PUT', input)),
    preview: (input) => request<BrandedDocumentPreview>(`${root}/branded-documents/preview`, body('POST', input)),
    archive: (input) => request<BrandedDocumentArchiveRow>(`${root}/branded-documents`, body('POST', input)),
    archived(filter) {
      const params = new URLSearchParams()
      if (filter.kind) params.set('kind', filter.kind)
      if (filter.record) params.set('record', filter.record)
      return request<{ rows: BrandedDocumentArchiveRow[] }>(`${root}/branded-documents?${params.toString()}`)
    },
    async archivedHtml(id) {
      const headers = new Headers({ accept: 'text/html' })
      const token = accessToken()
      if (token) headers.set('authorization', `Bearer ${token}`)
      let response: Response
      try {
        response = await fetch(`${root}/branded-documents/${encodeURIComponent(id)}/file`, { headers, credentials: 'include' })
      } catch {
        throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
      }
      const text = await response.text()
      if (!response.ok) {
        let envelope: ErrorBody = {}
        try {
          envelope = JSON.parse(text) as ErrorBody
        } catch {
          /* a non-JSON failure body: fall through to the status message */
        }
        throw new RepositoryError(
          (envelope.error?.code as RepositoryErrorCode) ?? 'internal',
          errorWording(envelope.error, `Request failed with status ${response.status}.`),
          { status: response.status, messages: envelope.error?.messages },
        )
      }
      return text
    },
    send: (id, input) =>
      request<{ sent: boolean; mock: boolean; locale: string }>(`${root}/branded-documents/${encodeURIComponent(id)}/send`, body('POST', input)),
  }
}

export const brandingApi: BrandingApi | null = API_URL ? /* @__PURE__ */ createBrandingApi(API_URL) : null
