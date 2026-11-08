/** ZATCA administration, read side (design port T10) — the client half of
 *  `GET /zatca/status` and `GET /zatca/submissions` in
 *  `server/src/routes/zatca.ts`. The shapes are the contract's
 *  (`packages/contract/src/entities/zatca-admin.ts`).
 *
 *  Read-only, and live only. Onboarding, renewal, test submissions and the
 *  queue drain are not reachable from here: those routes talk to Fatoora and
 *  change what is submitted, which a settings screen does not do (register
 *  row G-06). There is no fixture fallback either; an onboarding state or a
 *  submission row read from a fixture would be a status nobody holds.
 *
 *  Not re-exported from `@/data/repository`: one lazily loaded screen reads
 *  it, so it stays in that screen's chunk rather than the entry bundle.
 */
import type { ZatcaStatusView, ZatcaSubmissionsView } from '@contract'
import { API_URL } from './active'
import { request } from './http'

export type { ZatcaStatusView, ZatcaSubmissionsView }

export interface ZatcaAdminApi {
  status(): Promise<ZatcaStatusView>
  submissions(): Promise<ZatcaSubmissionsView>
}

export function createZatcaAdminApi(base: string): ZatcaAdminApi {
  const root = `${base.replace(/\/$/, '')}/zatca`
  return {
    status: () => request<ZatcaStatusView>(`${root}/status`),
    submissions: () => request<ZatcaSubmissionsView>(`${root}/submissions`),
  }
}

export const zatcaAdminApi: ZatcaAdminApi | null = API_URL ? createZatcaAdminApi(API_URL) : null
