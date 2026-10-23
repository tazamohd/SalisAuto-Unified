/** Gate pass (MM-09) — the client half of `server/src/routes/gate-pass.ts`.
 *
 *  A pass is born from a job card (`POST /job-cards/:id/gate-pass`) and spent
 *  by the guard's scan (`POST /gate-passes/scan`). The collection itself is
 *  read-only on the server, so there is no create/update here: the two bespoke
 *  routes own every write, which is what makes a pass single-use.
 */
import { API_URL } from './active'
import { request } from './http'
import type { GatePassRow } from './rows-inspection'

export interface GatePassApi {
  /** The newest pass for a job card, if one has been issued. */
  forJob(jobCardId: string): Promise<GatePassRow | null>
  /** Issue a pass, or return the one that is already unspent. */
  issue(jobCardId: string): Promise<GatePassRow>
  /** Spend a pass and mark the vehicle out of the yard. */
  scan(code: string): Promise<GatePassRow>
}

export function createGatePassApi(baseUrl: string): GatePassApi {
  const root = baseUrl.replace(/\/$/, '')
  return {
    async forJob(jobCardId) {
      const page = await request<{ rows: GatePassRow[] }>(
        `${root}/gate-passes?filter[jobCardId]=${encodeURIComponent(jobCardId)}&pageSize=1`
      )
      return page.rows[0] ?? null
    },
    async issue(jobCardId) {
      return request<GatePassRow>(`${root}/job-cards/${encodeURIComponent(jobCardId)}/gate-pass`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    },
    async scan(code) {
      return request<GatePassRow>(`${root}/gate-passes/scan`, {
        method: 'POST',
        body: JSON.stringify({ code }),
      })
    },
  }
}

export const gatePassApi: GatePassApi | null = API_URL ? createGatePassApi(API_URL) : null
