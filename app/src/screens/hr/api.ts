/** The HR action write path — payroll posting and leave decisions.
 *
 *  Reads and the plain collection writes (create an employee, create a draft
 *  run, add a payroll line, submit a leave request) go through `useCollection` /
 *  the mutation hooks like everywhere else. Three operations do not, because they
 *  are *actions* on a document rather than field updates:
 *
 *   - `POST /payroll/runs/:id/post` — freezes a draft run's totals from its lines
 *     and moves it to `posted`. A `PATCH /payroll/runs/:id` with `{ status }`
 *     would persist the word but never sum the lines, and the writers refuse a
 *     status patch anyway, so posting has to come through here. **A posted run
 *     cannot be reopened** (§5b): the server refuses a second post with a 409.
 *   - `POST /leave-requests/:id/approve` and `/reject` — the reject requires a
 *     reason. Both are gated on `hr:a` server-side and record the approver for
 *     segregation of duties.
 *
 *  The commission calls (CC-07) are here for the same reason: `/commissions/rules`
 *  and `/commissions/statement` are bespoke routes rather than registered
 *  collections, so no repository query key reaches them. `commission_lines`
 *  themselves are never written from here — the server derives them inside the
 *  invoice, job and credit-note transactions — so this module can read the
 *  statement but not author an earning.
 *
 *  None is a registered collection, so — exactly as `screens/workshop/api.ts`
 *  and `screens/crm/api.ts` document — there is no base URL that turns
 *  `createHttpRepository` into them. This module makes the call itself and reads
 *  the bearer token from `getAccessToken`, the one source `repository.ts`
 *  attaches to every request, so a live action carries the caller's identity
 *  instead of returning a 401. `setHrAccessTokenProvider` remains for the tests,
 *  which override the reader directly so the request shape, the gating and the
 *  error mapping are proven without a session.
 */
import { API_URL, RepositoryError, getAccessToken, isLive, type EntityMeta } from '@/data/repository'

type TokenReader = () => string | null | undefined

let readAccessToken: TokenReader = getAccessToken

/** Supplies the bearer token to the calls that cannot go through the
 *  repository. See the module note. */
export function setHrAccessTokenProvider(read: TokenReader): void {
  readAccessToken = read
}

interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; requestId?: string }
}

function errorFrom(body: unknown, status: number): RepositoryError {
  const envelope = (body ?? {}) as ErrorBody
  return new RepositoryError(
    (envelope.error?.code as RepositoryError['code']) ?? 'internal',
    envelope.error?.message ?? `Request failed with status ${status}.`,
    { field: envelope.error?.field, status, requestId: envelope.error?.requestId },
  )
}

function authHeaders(): Headers {
  const headers = new Headers({ accept: 'application/json', 'content-type': 'application/json' })
  const token = readAccessToken()
  if (token) headers.set('authorization', `Bearer ${token}`)
  return headers
}

/** One request, one place. `body` is omitted for a read, so a GET carries no
 *  payload and no `content-type` claim it does not honour. */
async function send<TResult>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<TResult> {
  if (!isLive) {
    throw new RepositoryError(
      'unsupported',
      'The fixture build cannot perform this action. Set VITE_API_URL to run against the API.',
    )
  }
  let response: Response
  try {
    response = await fetch(`${API_URL.replace(/\/$/, '')}/${path}`, {
      method,
      headers: authHeaders(),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      credentials: 'include',
    })
  } catch {
    throw new RepositoryError('network', 'The server could not be reached.', { status: 0 })
  }

  const text = await response.text()
  const parsed: unknown = text ? JSON.parse(text) : null
  if (!response.ok) throw errorFrom(parsed, response.status)
  return parsed as TResult
}

function post<TResult>(path: string, body: unknown): Promise<TResult> {
  return send<TResult>('POST', path, body)
}

/** Posts a draft payroll run. `ref` is the ULID or the `YYYY-MM` period the
 *  route accepts. The returned row is the run *as the server left it* — status
 *  `posted`, totals frozen from the lines — which is the only version worth
 *  putting back in the cache. A second post 409s (`conflict`): the run cannot be
 *  reopened, and the UI reflects that by hiding the action once posted. */
export function postPayrollRun(ref: string): Promise<Record<string, unknown>> {
  return post(`payroll/runs/${encodeURIComponent(ref)}/post`, {})
}

/** What `POST /payroll/runs/:id/generate-lines` answers: how many lines were
 *  created (one per active employee, base salary as gross) and how many
 *  employees were already on the run and therefore skipped. Idempotent — a
 *  second call reports `created: 0` rather than duplicating anyone. */
export interface GenerateLinesResult {
  created: number
  skippedExisting: number
}

/** Lines up every active employee on a draft run with their base salary as
 *  gross. The figures are read from `employees` on the server; nothing is sent
 *  but the run reference. A posted run 409s (`conflict`). */
export function generatePayrollLines(ref: string): Promise<GenerateLinesResult> {
  return post(`payroll/runs/${encodeURIComponent(ref)}/generate-lines`, {})
}

/** One technician punch as `GET /hr/reports/technician-clock` attributes it to
 *  an employee — joined on the login (`user_id`) both records carry. Times are
 *  `HH:MM` in the org's attendance time zone; `minutes` is zero while the
 *  shift is still open (worked time is computed at clock-out, never guessed). */
export interface TechnicianClockRow {
  entryId: string
  employeeId: string
  employeeName: string
  technicianName: string
  workDate: string
  clockIn: string
  clockOut: string | null
  minutes: number
  status: 'open' | 'on_break' | 'closed'
}

export interface TechnicianClockReport {
  windowDays: number
  timeZone: string
  rows: readonly TechnicianClockRow[]
  /** Punches in the window whose login no employee record carries — counted,
   *  not dropped, so HR knows time exists that the directory cannot attribute. */
  unlinkedEntries: number
}

/** The last month of technician punches, for the Timesheets screen. */
export function technicianClockReport(): Promise<TechnicianClockReport> {
  return send('GET', 'hr/reports/technician-clock')
}

/** Approves a leave request. The reason is optional on approval. */
export function approveLeave(ref: string, reason?: string): Promise<Record<string, unknown>> {
  return post(`leave-requests/${encodeURIComponent(ref)}/approve`, reason ? { reason } : {})
}

/** Rejects a leave request. The server requires a reason. */
export function rejectLeave(ref: string, reason: string): Promise<Record<string, unknown>> {
  return post(`leave-requests/${encodeURIComponent(ref)}/reject`, { reason })
}

// ── Commissions (CC-07) ──────────────────────────────────────────────────────

/** A commission rule as `GET /commissions/rules` presents it. `rateBps` is set
 *  on a percentage rule and `fixedHalalas` on a fixed one — never both, which
 *  the server holds with a CHECK, so the UI reads whichever the `type` names. */
export interface CommissionRule extends EntityMeta {
  name: string
  earnerRole: 'technician' | 'advisor'
  scope: 'role' | 'service' | 'canned_job'
  service: string | null
  cannedJobId: string | null
  employeeId: string | null
  type: 'percentage' | 'fixed'
  rateBps: number | null
  fixedHalalas: number | null
  base: 'labour' | 'parts' | 'total'
  trigger: 'delivered' | 'paid'
  active: boolean
}

/** One employee's net commission for a period: accruals less reversals, summed
 *  by the server. Negative when a period's credit notes outweigh its accruals,
 *  which is a real outcome and not an error to hide. */
export interface CommissionStatementRow {
  employeeId: string
  employeeName: string
  amountHalalas: number
}

export interface CommissionStatement {
  period: string
  rows: readonly CommissionStatementRow[]
}

/** The body `POST /commissions/rules` accepts (`commissionRuleCreate`). The
 *  optional fields are sent only when the scope or type calls for them; the
 *  server refuses the wrong combination rather than quietly ignoring it. */
export interface CommissionRuleInput {
  name: string
  earnerRole: CommissionRule['earnerRole']
  scope: CommissionRule['scope']
  service?: string
  cannedJobId?: string
  employeeId?: string
  type: CommissionRule['type']
  rateBps?: number
  fixedHalalas?: number
  base: CommissionRule['base']
  trigger: CommissionRule['trigger']
  active?: boolean
}

export function listCommissionRules(): Promise<{ rows: readonly CommissionRule[] }> {
  return send('GET', 'commissions/rules')
}

export function createCommissionRule(input: CommissionRuleInput): Promise<CommissionRule> {
  return send('POST', 'commissions/rules', input)
}

/** Patches one rule. Used for the pause/resume toggle, which is the one edit
 *  worth a single tap: a paused rule accrues nothing from the next trigger on,
 *  and the lines it already earned stay exactly as they were. */
export function updateCommissionRule(
  ref: string,
  patch: Partial<CommissionRuleInput>,
): Promise<CommissionRule> {
  return send('PATCH', `commissions/rules/${encodeURIComponent(ref)}`, patch)
}

/** The monthly statement for `YYYY-MM`. The server requires that exact form. */
export function commissionStatement(period: string): Promise<CommissionStatement> {
  return send('GET', `commissions/statement?period=${encodeURIComponent(period)}`)
}

/** What to put in front of the user when an action is refused.
 *
 *  The API's own wording wins wherever it has any — it is the only party that
 *  knows which rule refused: the permission matrix, the posting invariant ("this
 *  payroll run is already posted and cannot be reopened"), a version conflict or
 *  a validation issue — so replacing its sentence with a generic one is a
 *  downgrade. Only the two failures the server has no sentence for get a client
 *  one. When the server said it in both languages (`messages`), the reader's
 *  half is used (Sprint 6, live-audit M1), so the English sentence is only a
 *  fallback for a refusal the server did not translate. */
export function actionFailureMessage(error: unknown, fallback: string, rtl = false): string {
  if (error instanceof RepositoryError) {
    const both = error.messages
    if (both) return rtl ? both.ar : both.en
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was saved.'
    return error.message || fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

/** A refusal the user cannot fix by retrying: their role forbids the action, a
 *  business rule stands in the way, or the run is already posted (a `conflict`
 *  the invariant produces — reloading shows it posted, retrying will not help). */
export function isRefusal(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.code === 'forbidden' ||
      error.code === 'rule_violated' ||
      error.code === 'conflict' ||
      error.code === 'version_conflict')
  )
}

export { RepositoryError }
