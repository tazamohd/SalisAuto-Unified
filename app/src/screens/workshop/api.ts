/** The job-card write path.
 *
 *  Reads go through `useCollection` like everywhere else. Stage changes do not:
 *  `POST /jobs/:id/transition` is an action on a document, not a field update,
 *  and the difference is the whole point. The server runs the stage machine
 *  there (`checkStageTransition`), re-checks `jobcards:e`, and — moving into
 *  `delivery` — runs the segregation-of-duties check over this job card's audit
 *  trail before it will let anyone pass its own repair (F-004).
 *
 *  A `PATCH /jobs/:id` with `{ stage }` would also persist, and is exactly what
 *  this module must never do: the generic collection route accepts `stage` and
 *  runs neither gate, so the UI would be handing users a documented way around
 *  the quality control the server built. Stage moves come through here or not
 *  at all.
 *
 *  ### Why the transport looks the way it does
 *
 *  `data/repository.ts` owns the one authenticated HTTP path in the app. It
 *  holds the access token in a module screens deliberately cannot read from and
 *  attaches it to every request — but it only exposes *collections*, and
 *  `transition` and `assign` are actions, not collections. There is no base URL
 *  that turns `createHttpRepository` into either of them (the trick that works
 *  for `/invoices/:id/payments` needs the last path segment to be a registered
 *  endpoint name, and neither of these is).
 *
 *  So each is named by its path and sent with `apiCall` (`data/api-call.ts`),
 *  which goes through the same `request()` the collections use: the same
 *  bearer token, the same cookie policy and the same error envelope, so a live
 *  transition carries the caller's identity instead of returning a 401.
 */
import { RepositoryError, isLive } from '@/data/repository'
import { apiCall } from '@/data/api-call'
import type {
  DiagnosticCopyCreateBody,
  DiagnosticFindingCreateBody,
  DiagnosticLabourCreateBody,
  DiagnosticPartCreateBody,
  DiagnosticStageCreateBody,
  JobCancellation,
  JobCheckInIntake,
  IssuedPartRow,
} from '@contract'
import type { JobStage } from './stages'

function post<TResult>(path: string, body: unknown): Promise<TResult> {
  if (!isLive) {
    return Promise.reject(
      new RepositoryError(
        'unsupported',
        'The fixture repository cannot change a job card. Set VITE_API_URL to run against the API.'
      )
    )
  }
  return apiCall<TResult>('POST', path, { body })
}

/** A read that is a sub-resource action, not a registered collection. The
 *  estimate lines live under `GET /estimates/:id/lines`, which the repository
 *  seam does not model — only whole collections. */
function get<TResult>(path: string): Promise<TResult> {
  if (!isLive) {
    return Promise.reject(
      new RepositoryError(
        'unsupported',
        'The fixture repository does not serve estimate line items. Set VITE_API_URL to run against the API.'
      )
    )
  }
  return apiCall<TResult>('GET', path)
}

/** Moves a job card to the next stage.
 *
 *  `ref` is the ULID or the business code — the route accepts either. The
 *  returned row is the job card *as the server left it*, which is the only
 *  version worth putting back in the cache.
 *
 *  `intake` is the check-in's structured fields (odometer, fuel, belongings,
 *  reported issues, add-ons), read by the server only on `checkin →
 *  inspection` and stored on the card with the stage move. It carries no
 *  vehicle id on purpose: the reading is taken against the vehicle the card
 *  is linked to, which the server reads off the card itself. */
export function transitionJob(
  ref: string,
  to: JobStage,
  reason?: string,
  intake?: JobCheckInIntake,
  /** Why the move goes ahead with records missing. The server takes it only
   *  from a role that may remove a card, and audits it on its own. */
  exception?: string
): Promise<Record<string, unknown>> {
  const body: Record<string, unknown> = { to }
  if (reason) body.reason = reason
  if (intake) body.intake = intake
  if (exception) body.exception = { reason: exception }
  return post(`jobs/${encodeURIComponent(ref)}/transition`, body)
}

/** Cancels a card opened by mistake. The server refuses one with work or
 *  money on it, and answers a repeat with the card as it already is. */
export function cancelJob(ref: string, reason: string): Promise<Record<string, unknown>> {
  return post(`jobs/${encodeURIComponent(ref)}/cancel`, { reason })
}

/** Why a cancelled card was cancelled, when and by whom. */
export function fetchJobCancellation(ref: string): Promise<JobCancellation> {
  return get(`jobs/${encodeURIComponent(ref)}/cancellation`)
}

/** The expected duration an assignment sets (CC-02): the minutes, and where
 *  the number came from. Sent as one object so the two cannot be separated —
 *  minutes with no source leave an efficiency figure unexplainable. */
export interface JobExpectedDuration {
  minutes: number
  source: 'manual' | 'standard' | 'suggested'
}

/** Assigns a technician, and optionally records the expected duration of the
 *  work (CC-02).
 *
 *  Separate from a PATCH because the route verifies the technician exists
 *  inside the caller's own tenant before it writes — and, since CC-02, checks
 *  the garage's own list of roles allowed to assign (D-094) on top of the
 *  `jobcards:e` permission.
 *
 *  `expected` omitted is not the same as a duration of nothing: the server
 *  then auto-fills the median of this garage's own net times if the garage
 *  switched auto-fill on, and otherwise leaves the duration unset. Prefill
 *  values come from `GET /jobs/:id/expected-duration`. */
export function assignJob(
  ref: string,
  techId: string,
  expected?: JobExpectedDuration,
): Promise<Record<string, unknown>> {
  return post(`jobs/${encodeURIComponent(ref)}/assign`, expected ? { techId, expected } : { techId })
}

/** `GET /jobs/:id/expected-duration` — what the assigning control prefills with
 *  (`expectedDurationAdvice` in the contract). `mayAssign` mirrors the garage's
 *  own role list (D-094); the assign route is still the boundary. */
export interface ExpectedDurationAdvice {
  service: string
  standardMinutes: number | null
  suggestedMinutes: number | null
  sampleCount: number
  minSamples: number
  autoFill: boolean | null
  prefill: number | null
  prefillSource: JobExpectedDuration['source'] | null
  mayAssign: boolean
  allowedRoles: string[] | null
}

export function fetchExpectedDuration(ref: string): Promise<ExpectedDurationAdvice> {
  return get(`jobs/${encodeURIComponent(ref)}/expected-duration`)
}

/* ── CC-03: the technician answers an assignment (W9 · N20) ── */

/** The live assignment offer for a job — `GET /jobs/:id/assignment`.
 *
 *  `offer: null` is an answer, not an error: most cards at the counter have
 *  never been assigned. The server presents the one live offer; superseded
 *  ones stay on the record and are not sent here. */
export function fetchJobAssignment(ref: string): Promise<{ offer: JobAssignmentOffer | null }> {
  return get(`jobs/${encodeURIComponent(ref)}/assignment`)
}

/** The technician's answer — `POST /jobs/:id/assignment/respond`.
 *
 *  Rejecting and asking for a change require a reason; the server refuses an
 *  empty one with the business rule's own sentence, which the caller shows
 *  rather than replaces. Only the technician the job was offered to may call
 *  this: the route resolves the caller's own technician record and compares it
 *  with the offer, so holding `jobcards:e` is not enough. */
export function respondToAssignment(
  ref: string,
  action: 'accept' | 'reject' | 'request_change',
  reason?: string
): Promise<JobAssignmentOffer> {
  return post(
    `jobs/${encodeURIComponent(ref)}/assignment/respond`,
    reason ? { action, reason } : { action }
  )
}

/** The assigner's reply to a change request — `POST /jobs/:id/assignment/answer`.
 *
 *  Answering re-offers the same job to the same technician with the reply
 *  recorded; assigning it to someone else instead is `assignJob`, which
 *  supersedes the offer. */
export function answerAssignmentChange(ref: string, answer: string): Promise<JobAssignmentOffer> {
  return post(`jobs/${encodeURIComponent(ref)}/assignment/answer`, { answer })
}

/** The offer as the server presents it (`jobAssignmentRow` in the contract). */
export interface JobAssignmentOffer {
  _id: string
  _version: number
  _createdAt: string
  _updatedAt: string
  jobCardId: string
  jobCode: string
  technicianId: string
  technicianName: string
  status: 'offered' | 'accepted' | 'rejected' | 'change_requested'
  reason: string | null
  respondedAt: string | null
  answer: string | null
  answeredAt: string | null
}

/* ── end CC-03 ── */

/** Approves an estimate.
 *
 *  `POST /estimates/:id/approve` — not a field update, an action that runs the
 *  freshness check, the SAR ceiling and segregation of duties in that order
 *  (server `routes/estimates.ts`). The client `canApprove` gate only mirrors
 *  the ceiling and authority so the button reads honestly; the server is the
 *  boundary and answers all three. `ref` is the ULID or the `EST-…` code. */
export function approveEstimate(ref: string, reason?: string): Promise<Record<string, unknown>> {
  return post(`estimates/${encodeURIComponent(ref)}/approve`, reason ? { reason } : {})
}

/** Rejects an estimate. The server requires a reason. */
export function rejectEstimate(ref: string, reason: string): Promise<Record<string, unknown>> {
  return post(`estimates/${encodeURIComponent(ref)}/reject`, { reason })
}

/** Declines one line of an estimate (Sprint 1, P0 — Declined Job Tracking).
 *
 *  `POST /estimates/:id/lines/:lineId/decline` — an action, not a field
 *  update: the server creates the tracked follow-up record atomically with
 *  the decline, snapshotting the line's description and value so the two can
 *  never drift apart. A second decline of the same line while the first is
 *  still active is a 409, which the caller surfaces rather than retries. */
export function declineEstimateLine(
  estimateRef: string,
  lineId: string,
  input: {
    reasonCategory: 'cost' | 'timing' | 'second_opinion' | 'not_urgent' | 'trust' | 'other'
    reasonNotes?: string
    safetySeverity: 'monitor' | 'attention' | 'urgent' | 'unsafe'
    followUpDate?: string
  }
): Promise<Record<string, unknown>> {
  return post(
    `estimates/${encodeURIComponent(estimateRef)}/lines/${encodeURIComponent(lineId)}/decline`,
    input
  )
}

/** `GET /reports/declined-jobs` — lost/recovered revenue, decline reasons and
 *  advisor conversion, all summed server-side (§A10: never re-derived from a
 *  page of rows). */
export function fetchDeclinedJobsReport(): Promise<DeclinedJobsReport> {
  return get('reports/declined-jobs')
}

/** Every money figure is null for a role the `Estimate prices` rule hides. */
export interface DeclinedJobsReport {
  lostRevenueHalalas: number | null
  recoveredRevenueHalalas: number | null
  openCount: number
  resolvedCount: number
  byReason: { reason: string; count: number; valueHalalas: number | null }[]
  byAdvisor: {
    advisorId: string | null
    declinedCount: number
    recoveredCount: number
    recoveredHalalas: number | null
  }[]
}

/** Approves one row of the unified approval queue.
 *
 *  The queue is mixed — estimates, requisitions, purchase orders, insurance
 *  claims, leave requests and contract revisions — and each source has its own approve route. The server names the
 *  right one per row (`approvePath`), so the client posts to the endpoint that
 *  actually decides that document instead of re-deriving it from `kind`; the
 *  first version of this screen posted every decision to
 *  `/estimates/:id/approve`, which is a 404 for every other source.
 *
 *  The path is validated before use. It comes from our own API, but it is
 *  interpolated into a URL, so anything that could escape the API root — a
 *  scheme, a leading slash, a `..` segment — is refused rather than fetched. */
export function approveQueueItem(path: string, body?: Record<string, unknown> | null): Promise<Record<string, unknown>> {
  return post(requireApiPath(path), body ?? {})
}

/** Rejects one row of the queue. Every source that has a reject route requires
 *  a reason, in the body field the row names (`note` on a part request); a row whose `rejectPath` is null has no reject route at all and
 *  must not reach here. */
export function rejectQueueItem(
  path: string,
  reason: string,
  body?: Record<string, unknown> | null,
  reasonField: 'reason' | 'note' = 'reason'
): Promise<Record<string, unknown>> {
  return post(requireApiPath(path), { ...body, [reasonField]: reason })
}

/** A relative, single-rooted API path: no scheme, no host, no leading slash and
 *  no parent segment. */
export function requireApiPath(path: string): string {
  const ok =
    /^[A-Za-z0-9][A-Za-z0-9\-_/.]*$/.test(path) &&
    !path.includes('//') &&
    !path.split('/').includes('..')
  if (!ok) {
    throw new RepositoryError('unsupported', `The server named an action path this client will not call: ${path}`)
  }
  return path
}

/** The estimate's line items, from `GET /estimates/:id/lines`. */
export function fetchEstimateLines(ref: string): Promise<{ rows: EstimateLineRow[] }> {
  return get(`estimates/${encodeURIComponent(ref)}/lines`)
}

/** The line shape the estimates router returns — the raw drizzle row, not a
 *  presented one, so money is in halalas. */
export interface EstimateLineRow {
  id: string
  description: string
  descriptionAr?: string | null
  kind: string
  qty: number
  /** Null for a role that may not see estimate prices. */
  unitPriceHalalas: number | null
  partSku?: string | null
  sort: number
}

export interface EstimateLineInput {
  /** The stored line this one still is; left out for a new line. */
  id?: string
  /** The inspection finding a new line is raised for. */
  findingId?: string
  description: string
  descriptionAr?: string
  kind: 'part' | 'labour'
  qty: number
  unitPriceHalalas: number
  partSku?: string
}

/** A stored line, the estimate's or a canned job's, as the write takes it. */
export function lineToInput(row: {
  description: string
  descriptionAr?: string | null
  kind: string
  qty: number
  unitPriceHalalas: number
  partSku?: string | null
}): EstimateLineInput {
  return {
    description: row.description,
    descriptionAr: row.descriptionAr ?? undefined,
    kind: row.kind === 'labour' ? 'labour' : 'part',
    qty: row.qty,
    unitPriceHalalas: row.unitPriceHalalas,
    partSku: row.partSku ?? undefined,
  }
}

function patch<TResult>(path: string, body: unknown): Promise<TResult> {
  if (!isLive) {
    return Promise.reject(
      new RepositoryError(
        'unsupported',
        'The fixture repository cannot change an estimate. Set VITE_API_URL to run against the API.'
      )
    )
  }
  return apiCall<TResult>('PATCH', path, { body })
}

/** Replaces an estimate's line items — `PATCH /estimates/:id`'s existing
 *  full-replace-and-recompute behaviour (`server/src/routes/estimates.ts`),
 *  the same one editing an estimate's own lines already runs. Applying a
 *  canned job (`CannedJobs.tsx`'s catalog) is this call with the existing
 *  lines plus the package's own, not a second write path: appending would
 *  need a new endpoint, replacing needs none. */
export function replaceEstimateLines(ref: string, lines: EstimateLineInput[]): Promise<Record<string, unknown>> {
  return patch(`estimates/${encodeURIComponent(ref)}`, { lines })
}

/** Sets the last instant the quoted price holds. `reopen` takes an estimate
 *  marked expired back to draft in the same write. */
export function setEstimateValidity(
  ref: string,
  validUntil: string,
  reopen: boolean,
): Promise<Record<string, unknown>> {
  return patch(`estimates/${encodeURIComponent(ref)}`, { validUntil, ...(reopen ? { status: 'draft' } : {}) })
}

/** What to put in front of the user when a stage change is refused.
 *
 *  The API's own wording wins wherever it has any: it is the only party that
 *  knows *which* rule refused — the stage machine, the permission matrix or the
 *  segregation-of-duties trail — and replacing "you performed the repair on
 *  this job card, so you may not also pass its quality check" with "something
 *  went wrong" is a downgrade, not a polish. */
export function transitionFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof RepositoryError) {
    if (error.code === 'unauthenticated') return 'Your session has ended. Sign in and try again.'
    if (error.code === 'network') return 'The server could not be reached. Nothing was saved.'
    return error.message || fallback
  }
  return error instanceof Error && error.message ? error.message : fallback
}

/** A refusal the user cannot fix by retrying: their role, or their own hands
 *  being on both sides of a segregation-of-duties pair. */
export function isRefusal(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.code === 'forbidden' || error.code === 'rule_violated')
  )
}

/** The OBD bridge and the SMS provider are external dependencies (§40): the
 *  server ships them as adapter-plus-mock and refuses the live command with a
 *  503 `external_dependency_unavailable` until a bridge is deployed. A screen
 *  meets that as the honest "not connected yet" state — never a failure toast and
 *  never a faked success. The server carries the status, and older transports may
 *  land it as the code, so both are checked. */
export function isExternalDependency(error: unknown): boolean {
  return (
    error instanceof RepositoryError &&
    (error.status === 503 || error.code === 'external_dependency_unavailable')
  )
}

export { RepositoryError }

/* ── Workshop flow phase 4: the approved work, line by line ── */

/** One approved line as `GET /jobs/:id/work-lines` returns it — no prices.
 *  Mirrors `jobWorkLine` in `packages/contract/src/entities/jobCard.ts`. */
export interface JobWorkLine {
  lineId: string
  estimateId: string
  estimateCode: string
  description: string
  descriptionAr: string | null
  kind: 'part' | 'labour'
  qty: number
  done: boolean
  doneAt: string | null
  doneBy: string | null
  /** The name behind `doneBy`, which is an account id. */
  doneByName: string | null
  note: string | null
}

export interface JobWorkLines {
  jobCardId: string
  stage: string
  rows: JobWorkLine[]
  /** Work the customer said no to on this card, and has not approved since. */
  declined: { id: string; description: string; descriptionAr: string | null }[]
  /** Net minutes of the timers already stopped on the card that this reader
   *  may see. A timer still live is not in it. */
  loggedMinutes: number
}

/** `GET /jobs/:id/work-lines` — the live lines of the card's approved estimates. */
export function fetchWorkLines(jobRef: string): Promise<JobWorkLines> {
  return get(`jobs/${encodeURIComponent(jobRef)}/work-lines`)
}

/** The issued part requests of one job card, as the server presents them. */
export interface IssuedParts {
  jobCardId: string
  jobCode: string
  rows: IssuedPartRow[]
}

/** `GET /jobs/:id/issued-parts` — the parts the storekeeper issued to the
 *  workshop for this job card.
 *
 *  These, and not the card's invoice lines, are the parts the job consumed: an
 *  invoice line is what was *billed* — possibly with a markup, possibly on
 *  another job — while a part request that reached `issued` is what the
 *  workshop was handed for this card. */
export function fetchIssuedParts(jobRef: string): Promise<IssuedParts> {
  return get(`jobs/${encodeURIComponent(jobRef)}/issued-parts`)
}

/** Marks one approved line done, or takes it back. Only while the card is at
 *  repair; the server answers with the card's lines as they now stand. */
export function setWorkLineDone(jobRef: string, lineId: string, done: boolean, note?: string): Promise<JobWorkLines> {
  return post(
    `jobs/${encodeURIComponent(jobRef)}/work-lines/${encodeURIComponent(lineId)}/${done ? 'done' : 'undone'}`,
    note ? { note } : {},
  )
}

/** `POST /job-cards/:id/inspection-findings` — a finding recorded by the
 *  technician during repair (GL-06 starts it at `recorded`). */
export function recordFinding(
  jobRef: string,
  body: { category: string; item: string; severity: 'monitor' | 'attention' | 'urgent' | 'unsafe'; internalNote?: string },
): Promise<Record<string, unknown>> {
  return post(`job-cards/${encodeURIComponent(jobRef)}/inspection-findings`, body)
}

/* ── Diagnostic Report: the write path (D-DiagnosticReport) ──────────────── */

/** The five kinds of diagnostic record, as the route's last segment spells them. */
export type DiagnosticKind = 'stages' | 'findings' | 'parts' | 'labour' | 'copies'

/** Any one diagnostic record body — what a caller holds once it has validated
 *  the body itself, as `DiagnosticRecordForm` does with the contract schema. */
export type DiagnosticCreateBody =
  | DiagnosticStageCreateBody
  | DiagnosticFindingCreateBody
  | DiagnosticPartCreateBody
  | DiagnosticLabourCreateBody
  | DiagnosticCopyCreateBody

/** `POST /job-cards/:id/diagnostic-<kind>` — one record written against the
 *  job card the report is about. The card is the URL's, never the body's: the
 *  server reads it under the caller's own scope before it writes, so a card
 *  the caller cannot see is a 404 and nothing is recorded. Needs `jobcards:e`. */
export function recordDiagnostic(
  jobRef: string,
  kind: 'stages',
  body: DiagnosticStageCreateBody,
): Promise<Record<string, unknown>>
export function recordDiagnostic(
  jobRef: string,
  kind: 'findings',
  body: DiagnosticFindingCreateBody,
): Promise<Record<string, unknown>>
export function recordDiagnostic(
  jobRef: string,
  kind: 'parts',
  body: DiagnosticPartCreateBody,
): Promise<Record<string, unknown>>
export function recordDiagnostic(
  jobRef: string,
  kind: 'labour',
  body: DiagnosticLabourCreateBody,
): Promise<Record<string, unknown>>
export function recordDiagnostic(
  jobRef: string,
  kind: 'copies',
  body: DiagnosticCopyCreateBody,
): Promise<Record<string, unknown>>
/** The kind decided at run time — the form picks one of the five — with a body
 *  the caller has already validated. Last, so the five above match first. */
export function recordDiagnostic(
  jobRef: string,
  kind: DiagnosticKind,
  body: DiagnosticCreateBody,
): Promise<Record<string, unknown>>
export function recordDiagnostic(jobRef: string, kind: DiagnosticKind, body: Record<string, unknown>) {
  return post(`job-cards/${encodeURIComponent(jobRef)}/diagnostic-${kind}`, body)
}

/* ── Workshop flow phase 5: quality control that is recorded ── */

/** One item a garage checks at QC (`workshop.qcChecklist`, D-220). */
export interface QcChecklistItem {
  key: string
  label: string
  labelAr?: string
}

/** `GET /workshop/qc-checklist` — the garage's list, or the standard seven. */
export function fetchQcChecklist(): Promise<{ configured: boolean; items: QcChecklistItem[] }> {
  return get('workshop/qc-checklist')
}

/** `POST /jobs/:id/qc-result` — records one QC attempt; it does not move the
 *  card. A pass needs every item passed; a return needs its reason. */
export function recordQcResult(
  jobRef: string,
  body: { result: 'pass' | 'return'; items: { key: string; passed: boolean }[]; notes?: string; roadTestM?: number; odometerAfterKm?: number },
): Promise<Record<string, unknown>> {
  return post(`jobs/${encodeURIComponent(jobRef)}/qc-result`, body)
}
