/** ZATCA administration — the client half of `server/src/routes/zatca.ts`.
 *  The shapes are the contract's (`packages/contract/src/entities/zatca-admin.ts`).
 *
 *  Reads: `GET /zatca/status` and `GET /zatca/submissions`.
 *
 *  Onboarding: the four steps the server enforces in order — key and CSR,
 *  compliance CSID (with the taxpayer's Fatoora portal OTP), compliance
 *  checks, production CSID. Each is admin-only (`admin:e`) and audited on the
 *  server; the OTP is sent once and kept nowhere on this side. The seller's
 *  VAT and CR numbers are not sent: the server reads them from the
 *  organization's record. The queue drain and revocation are not reachable
 *  from here.
 *
 *  Live only. There is no fixture fallback; an onboarding state or a
 *  submission row read from a fixture would be a status nobody holds.
 *
 *  Not re-exported from `@/data/repository`: one lazily loaded screen reads
 *  it, so it stays in that screen's chunk rather than the entry bundle.
 */
import type { ZatcaCsrRequest, ZatcaStatusView, ZatcaSubmissionsView, ZatcaUnitView } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type { ZatcaCsrRequest, ZatcaStatusView, ZatcaSubmissionsView, ZatcaUnitView }

export interface ZatcaComplianceCheckResult {
  passed: boolean
  results: { sample: string; outcome: string; status: string; warnings: string[]; errors: string[] }[]
  unit: ZatcaUnitView
}

export interface ZatcaAdminApi {
  status(): Promise<ZatcaStatusView>
  submissions(): Promise<ZatcaSubmissionsView>
  generateCsr(body: ZatcaCsrRequest): Promise<{ unit: ZatcaUnitView; csr: string }>
  requestComplianceCsid(otp: string): Promise<{ unit: ZatcaUnitView; dispositionMessage?: string }>
  runComplianceChecks(): Promise<ZatcaComplianceCheckResult>
  requestProductionCsid(): Promise<{ unit: ZatcaUnitView }>
}

export function createZatcaAdminApi(base: string): ZatcaAdminApi {
  const root = `${base.replace(/\/$/, '')}/zatca`
  const post = <T>(path: string, body: unknown) =>
    request<T>(`${root}/onboarding/${path}`, { method: 'POST', body: JSON.stringify(body) })
  return {
    status: () => request<ZatcaStatusView>(`${root}/status`),
    submissions: () => request<ZatcaSubmissionsView>(`${root}/submissions`),
    generateCsr: (body) => post('csr', body),
    requestComplianceCsid: (otp) => post('compliance-csid', { otp }),
    runComplianceChecks: () => post('compliance-checks', {}),
    requestProductionCsid: () => post('production-csid', {}),
  }
}

export const zatcaAdminApi: ZatcaAdminApi | null = API_URL ? /* @__PURE__ */ createZatcaAdminApi(API_URL) : null
