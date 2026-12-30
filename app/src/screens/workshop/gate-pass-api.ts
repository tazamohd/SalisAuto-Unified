/** The QR gate pass — the write path (MM-09).
 *
 *  Same reasoning as `./delivery-api.ts`: a gate pass is issued and spent
 *  through two bespoke routes the generic collection refuses to serve
 *  (`POST /gate-passes` 400s — see
 *  `packages/contract/src/entities/gatePass.ts`, where `gatePassCreate` and
 *  `gatePassUpdate` are `z.never()`), so this module calls those routes
 *  through `apiCall`, the same `request()` and bearer token
 *  `data/repository.ts` uses for every collection request. A refusal keeps the
 *  server's `messages`: the payment rule on the pass (D-221) refuses in both
 *  languages, so the desk can show it as the server worded it.
 *
 *  `scanGatePass` is the guard's scanner. It returns the spent pass, so the
 *  screen can name the vehicle that just left the yard; a pass that was
 *  already used comes back as a 409 conflict, which is the server refusing
 *  to let one code release two cars.
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type { GatePassRow } from '@/data/repository'

function unsupportedError(action: string): RepositoryError {
  return new RepositoryError(
    'unsupported',
    `The fixture repository cannot ${action}. Set VITE_API_URL to run against the API.`
  )
}

/** `POST /job-cards/:id/gate-pass` — issue a pass for a job card.
 *
 *  Idempotent: a job card holds at most one unspent pass, so asking again
 *  returns that same pass rather than a second code. The server answers 201
 *  for a new pass and 200 for the one it already had; both carry the same
 *  row, so the screen does not care which it was. */
export async function issueGatePass(jobCardId: string): Promise<GatePassRow> {
  if (!isLive) return Promise.reject(unsupportedError('issue a gate pass'))
  return apiCall<GatePassRow>('POST', `job-cards/${encodeURIComponent(jobCardId)}/gate-pass`, { body: {} })
}

/** `POST /gate-passes/scan` — spend the pass the guard just scanned. */
export async function scanGatePass(code: string): Promise<GatePassRow> {
  if (!isLive) return Promise.reject(unsupportedError('scan a gate pass'))
  return apiCall<GatePassRow>('POST', 'gate-passes/scan', { body: { code } })
}
