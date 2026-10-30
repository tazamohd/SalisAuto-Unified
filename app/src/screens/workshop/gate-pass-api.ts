/** The QR gate pass — the write path (MM-09).
 *
 *  Same reasoning as `./delivery-api.ts`: a gate pass is issued and spent
 *  through two bespoke routes the generic collection refuses to serve
 *  (`POST /gate-passes` 400s — see
 *  `packages/contract/src/entities/gatePass.ts`, where `gatePassCreate` and
 *  `gatePassUpdate` are `z.never()`), so this module calls those routes
 *  directly, carrying the same bearer token `data/repository.ts` attaches to
 *  every collection request.
 *
 *  `scanGatePass` is the guard's scanner. It returns the spent pass, so the
 *  screen can name the vehicle that just left the yard; a pass that was
 *  already used comes back as a 409 conflict, which is the server refusing
 *  to let one code release two cars.
 */
import { API_URL, RepositoryError, getAccessToken, isLive } from '@/data/repository'
import type { GatePassRow } from '@/data/repository'

interface ErrorBody {
  error?: {
    code?: string
    message?: string
    field?: string
    requestId?: string
    messages?: { en: string; ar: string }
  }
}

/** The refusal as the server sent it. `messages` is kept: the payment rule on
 *  the pass (D-221) refuses in both languages, so the desk can show it as the
 *  server worded it rather than through the client dictionary. */
function errorFrom(body: unknown, status: number): RepositoryError {
  const envelope = (body ?? {}) as ErrorBody
  return new RepositoryError(
    (envelope.error?.code as RepositoryError['code']) ?? 'internal',
    envelope.error?.message ?? `Request failed with status ${status}.`,
    {
      field: envelope.error?.field,
      status,
      requestId: envelope.error?.requestId,
      messages: envelope.error?.messages,
    }
  )
}

function apiUrl(path: string): string {
  return `${API_URL.replace(/\/$/, '')}/${path}`
}

function authHeaders(extra?: Record<string, string>): Headers {
  const headers = new Headers({ accept: 'application/json', ...extra })
  const token = getAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  return headers
}

async function readJson<TResult>(response: Response): Promise<TResult> {
  const text = await response.text()
  const parsed: unknown = text ? JSON.parse(text) : null
  if (!response.ok) throw errorFrom(parsed, response.status)
  return parsed as TResult
}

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
  let response: Response
  try {
    response = await fetch(apiUrl(`job-cards/${encodeURIComponent(jobCardId)}/gate-pass`), {
      method: 'POST',
      headers: authHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify({}),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }
  return readJson<GatePassRow>(response)
}

/** `POST /gate-passes/scan` — spend the pass the guard just scanned. */
export async function scanGatePass(code: string): Promise<GatePassRow> {
  if (!isLive) return Promise.reject(unsupportedError('scan a gate pass'))
  let response: Response
  try {
    response = await fetch(apiUrl('gate-passes/scan'), {
      method: 'POST',
      headers: authHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify({ code }),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }
  return readJson<GatePassRow>(response)
}
