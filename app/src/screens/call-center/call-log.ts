/** The call-log vocabulary, as the API speaks it (BLK-013 pack R).
 *
 *  `packages/contract/src/entities/call-log.ts` owns the authoritative lists
 *  (`callDirection`, `callDisposition`, `callLogStatus`) and the lifecycle
 *  (`CALL_LOG_STATUS_TRANSITIONS`), and the server enforces it. The app does
 *  not depend on that package — `app/package.json` has no `@salis/contract`
 *  entry — so the vocabulary is transcribed here, in one file, the way
 *  `screens/workshop/stages.ts` mirrors the job stage machine.
 *
 *  This is a **display** mirror: it decides which statuses a row's select
 *  offers, never which move is legal. The server runs
 *  `checkTransition('callLog', …)` on every PATCH, and a client that got the
 *  table wrong would be corrected by a 422 rather than allowed through.
 *  `tests/unit/call-log-transitions.test.ts` imports the contract module
 *  directly and fails if the two tables ever disagree.
 */

/** `callDirection`. */
export const CALL_DIRECTIONS = ['inbound', 'outbound'] as const
export type CallDirection = (typeof CALL_DIRECTIONS)[number]

/** `callDisposition` — the telephony result, which has no lifecycle. */
export const CALL_DISPOSITIONS = ['answered', 'no_answer', 'voicemail', 'busy', 'wrong_number', 'other'] as const
export type CallDisposition = (typeof CALL_DISPOSITIONS)[number]

/** `callLogStatus` — the lifecycle column. */
export const CALL_LOG_STATUSES = ['logged', 'follow_up_required', 'resolved'] as const
export type CallLogStatus = (typeof CALL_LOG_STATUSES)[number]

/** `CALL_LOG_STATUS_TRANSITIONS`, transcribed. `resolved` is final: a callback
 *  that turns up something new is a new logged call. */
export const CALL_LOG_STATUS_TRANSITIONS: Readonly<Record<CallLogStatus, readonly CallLogStatus[]>> = {
  logged: ['follow_up_required', 'resolved'],
  follow_up_required: ['resolved'],
  resolved: [],
}

/** The statuses a row at `from` may be set to, current one first — what a
 *  row-level select offers. An unrecognised status offers only itself, so the
 *  select can render it without offering a move the server would refuse. */
export function allowedCallLogStatuses(from: string): readonly string[] {
  const targets = (CALL_LOG_STATUS_TRANSITIONS as Readonly<Record<string, readonly string[]>>)[from] ?? []
  return [from, ...targets]
}

/** What a row-level select on the Logs screen may offer: the lifecycle's
 *  moves, less the one the server would refuse for want of a date.
 *
 *  The `callLogs` writer requires a follow-up date on any row that is (or is
 *  becoming) `follow_up_required`, from the body or the saved row, and 422s on
 *  `followUpDue` otherwise (`server/tests/call-logs.test.ts`). The Logs screen
 *  PATCHes `{ status }` alone and has no date field, so on a row with no saved
 *  `followUpDue` the move can never succeed; offering it would be a control
 *  that always fails. Escalating a call with a date is the Agent Console's
 *  job, which asks for one. */
export function rowStatusOptions(row: { status: string; followUpDue?: string | null }): readonly string[] {
  return allowedCallLogStatuses(row.status).filter(
    (value) => value === row.status || value !== 'follow_up_required' || row.followUpDue != null,
  )
}

/** English source labels, translated through `t()` at the call site. */
export const CALL_STATUS_LABEL: Readonly<Record<CallLogStatus, string>> = {
  logged: 'Logged',
  follow_up_required: 'Follow-up required',
  resolved: 'Resolved',
}

export const CALL_DIRECTION_LABEL: Readonly<Record<CallDirection, string>> = {
  inbound: 'Inbound',
  outbound: 'Outbound',
}

export const CALL_DISPOSITION_LABEL: Readonly<Record<CallDisposition, string>> = {
  answered: 'Answered',
  no_answer: 'No answer',
  voicemail: 'Voicemail',
  busy: 'Busy',
  wrong_number: 'Wrong number',
  other: 'Other',
}

/** Brand hues only — blue for the ordinary states, orange for the one that
 *  asks somebody to act, slate for the finished one. Status green and error red
 *  are forbidden brand-wide (`check-tokens.mjs`). */
export const CALL_STATUS_STYLE: Readonly<Record<string, readonly [string, string]>> = {
  logged: ['var(--tint-blue)', 'var(--salis-blue)'],
  follow_up_required: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  resolved: ['var(--tint-neutral)', 'var(--text-muted)'],
}

/** `m:ss`, or an em dash when the duration is unknown (no end time logged) —
 *  never `0:00`, which would read as a measured zero-second call. Hours roll
 *  into minutes: a call-center call is minutes long, and `75:00` is clearer
 *  than a three-part clock. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '—'
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = String(whole % 60).padStart(2, '0')
  return `${minutes}:${rest}`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The device's own calendar date, `YYYY-MM-DD`, from the local getters. The
 *  follow-up queue is asked for "due on or before today", and today is the
 *  agent's — `toISOString()` would give the UTC date, three hours behind a
 *  workshop in Riyadh at midnight. */
export function localIsoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** The value a `<input type="datetime-local">` shows for `date`, in local time. */
export function localDateTimeInput(date: Date = new Date()): string {
  return `${localIsoDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** A `datetime-local` value (local wall time) as the ISO instant the API
 *  takes, or `null` when it does not parse. */
export function isoFromLocalInput(value: string): string | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}
