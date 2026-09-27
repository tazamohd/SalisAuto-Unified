/** Call logs (BLK-013 pack R) — a call an agent has handled, as the agent
 *  records it. The Agent Console (`CallCenter.tsx`) creates them and the call
 *  log screen (`CallCenterLogs.tsx`) lists them; `server/drizzle/0037` is the
 *  table.
 *
 *  A record an agent logs, not a telephony feed. There is no queue, active
 *  call, recording, wait time or handle time in this shape, because no
 *  telephony system is integrated to measure them, and a field a person typed
 *  them into would be a fabricated KPI.
 *
 *  What the client may send is deliberately narrow:
 *
 *   - **never**: the agent (always the signed-in principal), the `code`
 *     (CALL-YYYY-NNNN, server-allocated), `durationSeconds` (derived from the
 *     two timestamps), any `*Name`/`*Label`/`jobCode` snapshot (read from the
 *     linked row), `resolvedAt`/`resolvedBy` (from the transition). Zod strips
 *     them, so posting one is silently ignored rather than trusted.
 *   - **only at creation**: `direction`, `phone`, `startedAt` — the facts of
 *     the call. The update schema does not carry them, so a record cannot be
 *     rewritten into a different call; a correction is an audited delete and a
 *     re-log.
 *   - **editable**: disposition, status, notes, the follow-up date, the end
 *     time and the four links.
 *
 *  `status` is the lifecycle column (the generic writer's transition guard
 *  reads `status`); `disposition` is the telephony result and has none.
 */
import { z } from 'zod'
import { isoDate, isoDateTime, phone, ulid } from '../primitives'
import { appRow } from './common'

export const callDirection = z.enum(['inbound', 'outbound'])
export type CallDirection = z.infer<typeof callDirection>

/** A small, telephony-neutral vocabulary with an `other` fallback. Pinned by a
 *  CHECK in the database as well. A per-organization list would need an org
 *  settings table, which this does not invent. */
export const callDisposition = z.enum(['answered', 'no_answer', 'voicemail', 'busy', 'wrong_number', 'other'])
export type CallDisposition = z.infer<typeof callDisposition>

export const callLogStatus = z.enum(['logged', 'follow_up_required', 'resolved'])
export type CallLogStatus = z.infer<typeof callLogStatus>

/** The call-log lifecycle (enforced by `checkTransition('callLog', …)` in
 *  `rules/transitions.ts`).
 *
 *  A logged call either needs nothing more (`resolved`) or somebody owes the
 *  caller a follow-up (`follow_up_required`), which is resolved when it is
 *  made. `resolved` is final (R1): a callback that turns up something new is a
 *  new logged call, with its own time, agent and notes, rather than an old
 *  record reopened and rewritten. Rescheduling a follow-up is a PATCH of
 *  `followUpDue` with no status move. */
export const CALL_LOG_STATUS_TRANSITIONS: Readonly<Record<CallLogStatus, readonly CallLogStatus[]>> = {
  logged: ['follow_up_required', 'resolved'],
  follow_up_required: ['resolved'],
  resolved: [],
}

export const callLogCreate = z.object({
  direction: callDirection,
  /** Trimmed before it is validated, so a pasted number with stray spaces
   *  is stored as the agent meant it. */
  phone: z.string().trim().pipe(phone),
  disposition: callDisposition.default('answered'),
  status: callLogStatus.default('logged'),
  startedAt: isoDateTime,
  endedAt: isoDateTime.optional(),
  customerId: ulid.optional(),
  vehicleId: ulid.optional(),
  appointmentId: ulid.optional(),
  jobCardId: ulid.optional(),
  notes: z.string().max(4000).optional(),
  followUpDue: isoDate.optional(),
})
export type CallLogCreate = z.infer<typeof callLogCreate>

/** Everything but the facts of the call. `null` clears an optional value —
 *  unlinking a customer, dropping a follow-up date, removing an end time. */
export const callLogUpdate = z.object({
  disposition: callDisposition.optional(),
  status: callLogStatus.optional(),
  notes: z.string().max(4000).nullable().optional(),
  followUpDue: isoDate.nullable().optional(),
  endedAt: isoDateTime.nullable().optional(),
  customerId: ulid.nullable().optional(),
  vehicleId: ulid.nullable().optional(),
  appointmentId: ulid.nullable().optional(),
  jobCardId: ulid.nullable().optional(),
})
export type CallLogUpdate = z.infer<typeof callLogUpdate>

/** A call log on the wire. `id` is the CALL code, `_id` the ULID. Snapshots
 *  are `''` when the link is empty; links, timestamps and the duration are
 *  `null` when unknown. */
export const callLogRow = appRow({
  id: z.string(),
  code: z.string(),
  direction: callDirection,
  phone: z.string(),
  disposition: callDisposition,
  status: callLogStatus,
  customerId: ulid.nullable(),
  customerName: z.string(),
  vehicleId: ulid.nullable(),
  vehicleLabel: z.string(),
  appointmentId: ulid.nullable(),
  appointmentLabel: z.string(),
  jobCardId: ulid.nullable(),
  jobCode: z.string(),
  agentId: z.string(),
  agentName: z.string(),
  startedAt: isoDateTime,
  endedAt: isoDateTime.nullable(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  notes: z.string(),
  followUpDue: isoDate.nullable(),
  resolvedAt: isoDateTime.nullable(),
})
export type CallLogRow = z.infer<typeof callLogRow>

/** `GET /call-center/follow-ups?on=YYYY-MM-DD` — the open follow-ups due on or
 *  before `on`. `on` is the client's own calendar date, sent explicitly: the
 *  server assumes no organization time zone. `overdue` and `dueToday` are
 *  counted over every matching row; `rows` is capped, and `truncated` says so. */
export const callLogFollowUps = z.object({
  on: isoDate,
  overdue: z.number().int().nonnegative(),
  dueToday: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  truncated: z.boolean(),
  rows: z.array(callLogRow),
})
export type CallLogFollowUps = z.infer<typeof callLogFollowUps>
