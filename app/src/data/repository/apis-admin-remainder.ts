/* One slice of `../repository.ts`, the module every importer uses. The
 * admin-remainder half of BLK-013 wave 2 pack AH2 — templates, documents,
 * franchise units, workshop tools, the sales playbook — moved to its own file
 * for the same 1,000-line budget that spun out `apis-vehicle-cost` and
 * `apis-maintenance` before it. The names are unchanged for every importer. */
import { type EntityMeta, RepositoryError, type RepositoryErrorCode } from './types'
import { errorWording, accessToken, type ErrorBody, request } from './http'
import { API_URL } from './active'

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
          errorWording(envelope.error, `Request failed with status ${response.status}.`),
          { field: envelope.error?.field, status: response.status, requestId: envelope.error?.requestId, messages: envelope.error?.messages },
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
export const adminRemainderApi: AdminRemainderApi | null = API_URL ? /* @__PURE__ */ createAdminRemainderApi(API_URL) : null
