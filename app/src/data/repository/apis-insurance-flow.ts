/** The insurance payer flow's client — the app half of the insurance routes
 *  (screens I1–I4, HANDOFF §6).
 *
 *  Live only. A claim, an insurer's decision, a remittance and a deductible
 *  payment are server-side records under stage gates and a government port
 *  (Najm) and a payment port that answer `GovAccessNotConfigured` until they
 *  are contracted; a fixture that answered for them would be a made-up
 *  approval or a made-up payment. With no API configured the screens say so
 *  and show nothing.
 *
 *  Every refusal a person acts on arrives as 409 `conflict`, 422
 *  `rule_violated` or 503 `external_dependency_unavailable` with the reason in
 *  both languages in `error.messages`; the screens show that wording. */
import type {
  BillingPaymentCreate,
  BillingShortPay,
  CustomerClaimTracker,
  DeductiblePayBody,
  InsuranceClaimSubmit,
  InsuranceJobClaimUpsert,
  InsuranceJobClaimView,
  InsuranceSettlementView,
  InsurerDecision,
  InsurerDecisionResult,
  InsurerQueueFilter,
  InsurerQueueItem,
  InsurerReviewView,
  JobPayer,
  RemittanceCreate,
  RemittanceView,
  ShortPayView,
} from '@contract'
import { API_URL } from './active'
import { request } from './http'
import { RepositoryError } from './types'

export { RepositoryError }

export interface InsuranceFlowApi {
  /** The job card's payer: who the insurer's account is. */
  jobPayer(jobId: string): Promise<JobPayer>
  getJobClaim(jobId: string): Promise<InsuranceJobClaimView>
  saveJobClaim(jobId: string, body: InsuranceJobClaimUpsert): Promise<InsuranceJobClaimView>
  submitJobClaim(jobId: string, body: InsuranceClaimSubmit): Promise<InsuranceJobClaimView>
  insurerQueue(filter: InsurerQueueFilter): Promise<InsurerQueueItem[]>
  insurerReview(claimId: string): Promise<InsurerReviewView>
  insurerDecide(claimId: string, body: InsurerDecision): Promise<InsurerDecisionResult>
  settlement(insurerPartnerId?: string): Promise<InsuranceSettlementView>
  createRemittance(body: RemittanceCreate): Promise<RemittanceView>
  /** Billing's short-pay: accept ⇒ credit note, or dispute. */
  shortPay(invoiceId: string, body: BillingShortPay): Promise<ShortPayView>
  /** The desk takes the deductible: billing's payment body without the payer
   *  and the amount, which are the claim's. */
  collectDeductible(jobId: string, body: Omit<BillingPaymentCreate, 'partnerId' | 'amountHalalas'>): Promise<InsuranceJobClaimView>
  customerClaim(claimId: string): Promise<CustomerClaimTracker>
  /** Always refused with 503 until a payment provider is contracted. */
  payDeductible(claimId: string, body: DeductiblePayBody): Promise<unknown>
}

export function createInsuranceFlowApi(baseUrl: string): InsuranceFlowApi {
  const root = baseUrl.replace(/\/$/, '')
  const enc = encodeURIComponent
  const send = <T>(path: string, body: unknown, method: 'POST' | 'PUT' = 'POST') =>
    request<T>(`${root}${path}`, { method, body: JSON.stringify(body ?? {}) })
  return {
    jobPayer: (jobId) => request(`${root}/jobs/${enc(jobId)}/payer`),
    getJobClaim: (jobId) => request(`${root}/jobs/${enc(jobId)}/insurance-claim`),
    saveJobClaim: (jobId, body) => send(`/jobs/${enc(jobId)}/insurance-claim`, body, 'PUT'),
    submitJobClaim: (jobId, body) => send(`/jobs/${enc(jobId)}/insurance-claim/submit`, body),
    insurerQueue: (filter) => request(`${root}/portal/insurer/claims?filter=${enc(filter)}`),
    insurerReview: (claimId) => request(`${root}/portal/insurer/claims/${enc(claimId)}`),
    insurerDecide: (claimId, body) => send(`/portal/insurer/claims/${enc(claimId)}/decision`, body),
    settlement: (insurerPartnerId) =>
      request(`${root}/insurance/settlement${insurerPartnerId ? `?insurerPartnerId=${enc(insurerPartnerId)}` : ''}`),
    createRemittance: (body) => send('/insurance/remittances', body),
    shortPay: (invoiceId, body) => send(`/billing/invoices/${enc(invoiceId)}/short-pay`, body),
    collectDeductible: (jobId, body) => send(`/jobs/${enc(jobId)}/insurance-claim/deductible-payment`, body),
    customerClaim: (claimId) => request(`${root}/portal/customer/claims/${enc(claimId)}`),
    payDeductible: (claimId, body) => send(`/portal/customer/claims/${enc(claimId)}/pay-deductible`, body),
  }
}

export const insuranceFlowApi: InsuranceFlowApi | null = API_URL ? /* @__PURE__ */ createInsuranceFlowApi(API_URL) : null
