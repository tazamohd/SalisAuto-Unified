/** The fleet payer flow's client — the app half of the fleet routes frozen in
 *  `packages/contract/src/entities/fleet-flow.ts` (screens G1–G4, F1–F3, X1;
 *  HANDOFF §5).
 *
 *  Live only. A check-in, a fleet's line decision, a pickup-code check, a
 *  release override and a payment notice are server-side records under stage
 *  gates, the fleet's own scope and the finance hold; a fixture that answered
 *  for them would be a made-up approval. With no API configured the screens
 *  say so and show nothing.
 *
 *  Every refusal a person acts on arrives as 409 `conflict` or 422
 *  `rule_violated` with the wording in both languages in `error.messages`
 *  (`FLEET_FLOW_MESSAGES`); a screen shows that wording and never the
 *  server's English `message`. A wrong pickup code is 422 on `pickupCode`;
 *  `fleetRefusal` names which refusal it was from the field the server set. */
import type {
  BillingAllocate,
  BillingDisputeResolve,
  BillingFixAndResubmit,
  BillingInvoiceView,
  BillingPaymentView,
  EstimateVersion,
  EstimateVersionCreate,
  FleetAccountPanel,
  FleetApprovalDecision,
  FleetApprovalDetail,
  FleetApprovalKind,
  FleetApprovalQueueItem,
  FleetApprovalResult,
  FleetBillingOverview,
  FleetCheckInCreate,
  FleetCheckInView,
  FleetCollector,
  FleetDisputeCreate,
  FleetGarage,
  FleetGatePassResult,
  FleetPaymentNoticeCreate,
  FleetPaymentNoticeReject,
  FleetPaymentNoticeView,
  FleetPickupCodeSet,
  FleetPortalHome,
  FleetPortalTerms,
  FleetPortalTermsView,
  FleetRegisterVehicle,
  FleetReleaseOverrideDecision,
  FleetReleaseOverrideRequest,
  FleetReleaseOverrideView,
  FleetReleaseTerms,
  FleetReleaseView,
  FleetServiceRequestCancel,
  FleetServiceRequestCreate,
  FleetServiceRequestStatus,
  FleetServiceRequestView,
  FleetStatementIssue,
  FleetStatementIssueResult,
  FleetStatementSummary,
  FleetStatementView,
  FleetWalkInDecision,
  InvoiceDisputeView,
  JobReleaseGate,
  QcRound,
  QcRoundBody,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

/** What a refusal a garage or fleet screen acts on was about. */
export type FleetRefusalKind = 'pickupCodeWrong' | 'poRequired' | 'photosMissing' | 'releaseBlocked' | 'other'

const REFUSAL_BY_FIELD: Readonly<Record<string, FleetRefusalKind>> = {
  pickupCode: 'pickupCodeWrong',
  poNumber: 'poRequired',
  photos: 'photosMissing',
}

/** The refusal's kind and its two-language message, or null for any other
 *  error. Only a 409 or 422 that carries both languages counts: the server's
 *  own wording is shown, never a copy kept in step here. */
export function fleetRefusal(cause: unknown): { kind: FleetRefusalKind; messages: { en: string; ar: string } } | null {
  if (!(cause instanceof RepositoryError)) return null
  if ((cause.code !== 'rule_violated' && cause.code !== 'conflict') || !cause.messages) return null
  const kind = (cause.field ? REFUSAL_BY_FIELD[cause.field] : undefined) ?? (cause.status === 409 ? 'releaseBlocked' : 'other')
  return { kind, messages: cause.messages }
}

export interface FleetFlowApi {
  /* ── fleet manager (portal) ── */
  home(): Promise<FleetPortalHome>
  vehicles(): Promise<FleetRegisterVehicle[]>
  garages(): Promise<FleetGarage[]>
  createServiceRequest(body: FleetServiceRequestCreate): Promise<FleetServiceRequestView>
  serviceRequests(status?: FleetServiceRequestStatus): Promise<FleetServiceRequestView[]>
  cancelServiceRequest(id: string, body: FleetServiceRequestCancel): Promise<FleetServiceRequestView>
  decideWalkIn(jobCardId: string, body: FleetWalkInDecision): Promise<FleetCheckInView>
  approvals(kind?: FleetApprovalKind): Promise<FleetApprovalQueueItem[]>
  approval(versionId: string): Promise<FleetApprovalDetail>
  decideApproval(versionId: string, body: FleetApprovalDecision): Promise<FleetApprovalResult>
  settings(): Promise<FleetPortalTermsView>
  saveSettings(body: FleetPortalTerms): Promise<FleetPortalTermsView>
  setPickupCode(body: FleetPickupCodeSet): Promise<FleetPortalTermsView>
  statements(): Promise<FleetStatementSummary[]>
  statement(id: string): Promise<FleetStatementView>
  dispute(invoiceId: string, body: FleetDisputeCreate): Promise<InvoiceDisputeView>
  pay(body: FleetPaymentNoticeCreate): Promise<FleetPaymentNoticeView>
  /* ── garage staff ── */
  account(fleetId: string): Promise<FleetAccountPanel>
  setReleaseTerms(fleetId: string, body: FleetReleaseTerms): Promise<FleetAccountPanel>
  checkIn(body: FleetCheckInCreate): Promise<FleetCheckInView>
  uploadCheckInPhoto(file: File, title: string): Promise<{ id: string }>
  estimateVersions(estimateId: string): Promise<{ rows: EstimateVersion[] }>
  reviseEstimate(estimateId: string, body: EstimateVersionCreate): Promise<EstimateVersion>
  sendExtraWork(estimateId: string, body: EstimateVersionCreate): Promise<EstimateVersion>
  sendVersion(versionId: string): Promise<EstimateVersion>
  qcRounds(jobCardId: string): Promise<{ rows: QcRound[] }>
  recordQcRound(jobCardId: string, body: QcRoundBody): Promise<{ round: QcRound; reworkRequired: boolean; reworkLineIds: string[]; stage: string }>
  releaseGate(jobCardId: string): Promise<JobReleaseGate>
  release(jobCardId: string): Promise<FleetReleaseView>
  collectorCheck(jobCardId: string, body: FleetCollector): Promise<{ codeMatches: boolean; differentDriver: boolean; fleetNotified: boolean }>
  gatePass(jobCardId: string, body: FleetCollector): Promise<FleetGatePassResult>
  requestOverride(jobCardId: string, body: FleetReleaseOverrideRequest): Promise<FleetReleaseOverrideView>
  /* ── finance ── */
  billing(): Promise<FleetBillingOverview>
  decideOverride(id: string, body: FleetReleaseOverrideDecision): Promise<FleetReleaseOverrideView>
  issueStatements(body: FleetStatementIssue): Promise<FleetStatementIssueResult>
  allocateNotice(id: string, body: BillingAllocate): Promise<BillingPaymentView>
  fixAndResubmit(invoiceId: string, body: BillingFixAndResubmit): Promise<BillingInvoiceView>
  resolveDispute(disputeId: string, body: BillingDisputeResolve): Promise<InvoiceDisputeView>
  rejectNotice(id: string, body: FleetPaymentNoticeReject): Promise<FleetPaymentNoticeView>
}

export function createFleetFlowApi(baseUrl: string): FleetFlowApi {
  const root = baseUrl.replace(/\/$/, '')
  const enc = encodeURIComponent
  const read = <T>(path: string) => request<T>(`${root}${path}`)
  const write = <T>(method: 'POST' | 'PUT', path: string, body: unknown) =>
    request<T>(`${root}${path}`, { method, body: JSON.stringify(body ?? {}) })
  return {
    home: () => read('/portal/fleet/home'),
    vehicles: () => read('/portal/fleet/vehicles'),
    garages: () => read('/portal/fleet/garages'),
    createServiceRequest: (body) => write('POST', '/portal/fleet/service-requests', body),
    serviceRequests: (status) => read(`/portal/fleet/service-requests${status ? `?status=${enc(status)}` : ''}`),
    cancelServiceRequest: (id, body) => write('POST', `/portal/fleet/service-requests/${enc(id)}/cancel`, body),
    decideWalkIn: (jobCardId, body) => write('POST', `/portal/fleet/walk-ins/${enc(jobCardId)}/decision`, body),
    approvals: (kind) => read(`/portal/fleet/approvals${kind ? `?kind=${enc(kind)}` : ''}`),
    approval: (versionId) => read(`/portal/fleet/approvals/${enc(versionId)}`),
    decideApproval: (versionId, body) => write('POST', `/portal/fleet/approvals/${enc(versionId)}/decision`, body),
    settings: () => read('/portal/fleet/settings'),
    saveSettings: (body) => write('PUT', '/portal/fleet/settings', body),
    setPickupCode: (body) => write('PUT', '/portal/fleet/pickup-code', body),
    statements: () => read('/portal/fleet/statements'),
    statement: (id) => read(`/portal/fleet/statements/${enc(id)}`),
    dispute: (invoiceId, body) => write('POST', `/portal/fleet/invoices/${enc(invoiceId)}/disputes`, body),
    pay: (body) => write('POST', '/portal/fleet/payments', body),
    account: (fleetId) => read(`/fleets/${enc(fleetId)}/account`),
    setReleaseTerms: (fleetId, body) => write('PUT', `/fleets/${enc(fleetId)}/release-terms`, body),
    checkIn: (body) => write('POST', '/fleet/check-ins', body),
    uploadCheckInPhoto: (file, title) => {
      const form = new FormData()
      form.append('file', file)
      return request(`${root}/documents/upload?category=other&title=${enc(title)}`, { method: 'POST', body: form })
    },
    estimateVersions: (estimateId) => read(`/estimates/${enc(estimateId)}/versions`),
    reviseEstimate: (estimateId, body) => write('POST', `/estimates/${enc(estimateId)}/versions`, body),
    sendExtraWork: (estimateId, body) => write('POST', `/estimates/${enc(estimateId)}/supplements`, body),
    sendVersion: (versionId) => write('POST', `/estimate-versions/${enc(versionId)}/send`, {}),
    qcRounds: (jobCardId) => read(`/jobs/${enc(jobCardId)}/qc-rounds`),
    recordQcRound: (jobCardId, body) => write('POST', `/jobs/${enc(jobCardId)}/qc-rounds`, body),
    releaseGate: (jobCardId) => read(`/jobs/${enc(jobCardId)}/release-gate`),
    release: (jobCardId) => read(`/fleet/jobs/${enc(jobCardId)}/release`),
    collectorCheck: (jobCardId, body) => write('POST', `/fleet/jobs/${enc(jobCardId)}/collector-check`, body),
    gatePass: (jobCardId, body) => write('POST', `/job-cards/${enc(jobCardId)}/gate-pass`, body),
    requestOverride: (jobCardId, body) => write('POST', `/fleet/jobs/${enc(jobCardId)}/release-overrides`, body),
    billing: () => read('/fleet/billing'),
    decideOverride: (id, body) => write('POST', `/fleet/release-overrides/${enc(id)}/decision`, body),
    issueStatements: (body) => write('POST', '/fleet/statements/issue', body),
    allocateNotice: (id, body) => write('POST', `/fleet/payment-notices/${enc(id)}/allocate`, body),
    fixAndResubmit: (invoiceId, body) => write('POST', `/billing/invoices/${enc(invoiceId)}/fix-and-resubmit`, body),
    resolveDispute: (disputeId, body) => write('POST', `/billing/disputes/${enc(disputeId)}/resolve`, body),
    rejectNotice: (id, body) => write('POST', `/fleet/payment-notices/${enc(id)}/reject`, body),
  }
}

export const fleetFlowApi: FleetFlowApi | null = API_URL ? /* @__PURE__ */ createFleetFlowApi(API_URL) : null
