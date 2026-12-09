/** Past-dated bookings and delivery promises (audit M2/B6).
 *
 *  An appointment's `scheduledDate` and a purchase order's `expectedDate` must
 *  be today or later — "today" judged by the organization's own calendar
 *  (`orgTimeZone`, NULL → Asia/Riyadh), not the server's. A date already gone
 *  is refused 422 with both languages, unless the capture carries a supervisor
 *  override with a reason — the same discipline as the odometer rollback
 *  (`odometer.ts`): the override is the acting principal's own, needs the
 *  approve grant (`mayApprove`), and a `supervisorId` naming anyone else is
 *  refused because that person has not authenticated on this request.
 *
 *  Checked on create, and on an edit only when the date actually changes, so
 *  an old booking can still be marked no-show or re-assigned without tripping
 *  over its own history.
 */
import type { PastDateOverride } from '@salis/contract'
import { orgTimeZone } from './db/org-timezone'
import type { Principal, Tx } from './db/tenant'
import { forbidden, ruleViolated } from './http/errors'
import { mayApprove } from './security/permissions'

/** The calendar day at `at` in `timeZone`, as `YYYY-MM-DD` (en-CA gives ISO
 *  order) — the same arithmetic `daily-close.ts` and `maintenance-schedules.ts`
 *  use for the org's business day. */
export function calendarDayIn(timeZone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at)
}

export interface PastDateCheckInput {
  /** The date being written, `YYYY-MM-DD`. */
  date: string
  /** The request-body field the refusal names. */
  field: string
  /** What the date is, in both languages, for the refusal's sentence —
   *  e.g. `{ en: 'appointment date', ar: 'تاريخ الموعد' }`. */
  label: { en: string; ar: string }
  override?: PastDateOverride | null
}

/** Refuses `input.date` when it is before today in the org's own time zone,
 *  unless a supervisor override is carried and the acting principal holds the
 *  approve grant. The override is not stamped onto a column — the generic
 *  audit row already records who wrote the past date; the reason it carried
 *  is checked for presence here and travels in the request body only. */
export async function assertDateNotPast(
  tx: Tx,
  principal: Principal,
  input: PastDateCheckInput,
): Promise<void> {
  const today = calendarDayIn(await orgTimeZone(tx, principal.orgId))
  if (input.date >= today) return

  const reason = input.override?.reason?.trim()
  if (!reason) {
    /* Both languages travel with the refusal: the person at the form acts on
     * this sentence, and the client shows the server's own wording rather
     * than re-deriving it (same rule as the odometer rollback, H3/B5). */
    const refusal = `The ${input.label.en} (${input.date}) is before today (${today}) and needs a supervisor override.`
    throw ruleViolated(refusal, input.field, {
      en: refusal,
      ar: `${input.label.ar} (${input.date}) يسبق تاريخ اليوم (${today}) ويتطلب تجاوزًا من المشرف.`,
    })
  }
  /* The override is the acting principal's own. A named `supervisorId` that is
   * someone else cannot be honoured: that person has not authenticated on this
   * request, so stamping their id would forge the audit trail. */
  if (input.override?.supervisorId && input.override.supervisorId !== principal.userId) {
    throw forbidden(
      'A past-date override is recorded by the supervisor who is signed in; it cannot be given on their behalf.',
    )
  }
  if (!mayApprove(principal)) {
    throw forbidden(`Only a supervisor with approval authority may record a past ${input.label.en}.`)
  }
}
