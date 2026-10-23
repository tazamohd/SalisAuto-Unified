/** Live service tracking (CC-08): which job moves tell the customer, and the
 *  arithmetic behind the live ETA. Pure: no I/O and no clock — every "now" is
 *  an argument, as in `job-timer.ts`.
 *
 *  **The ETA.** The brief's formula is `start + expected − elapsed`. Taken with
 *  `elapsed` as wall-clock time since the start it would never move, so
 *  `elapsed` here is the *worked* time (clocked minus approved/automatic
 *  pauses, the job timer's own net-time rule): the ETA is "now plus the work
 *  still owed", which is `start + expected + pausedTime` rewritten. While the
 *  timer runs the ETA holds still; a pause stops the clock on the work, so
 *  when the timer resumes the ETA lands later by exactly the length of the
 *  pause. While paused there is no honest ETA, so none is stated.
 */

/** The moves a customer is told about, in the order a job normally meets them. */
export const SERVICE_MOVE_EVENTS = [
  'started',
  'paused',
  'waiting_parts',
  'waiting_approval',
  'work_finished',
  'ready_for_delivery',
] as const
export type ServiceMoveEvent = (typeof SERVICE_MOVE_EVENTS)[number]

/** Which move a pause is, from its reason code. `waiting_customer` and the
 *  rest (prayer, break, other) are plain pauses: the customer is told the work
 *  is paused, not why a technician stepped away. */
export function serviceMoveForPauseReason(reasonCode: string): ServiceMoveEvent {
  if (reasonCode === 'waiting_parts') return 'waiting_parts'
  if (reasonCode === 'waiting_approval') return 'waiting_approval'
  return 'paused'
}

/** Minutes of work still owed on a job. Never negative. */
export function remainingWorkMinutes(expectedMinutes: number, workedMinutes: number): number {
  return Math.max(0, expectedMinutes - workedMinutes)
}

/** The job's estimated finish, as epoch milliseconds, or null when it cannot be
 *  stated: no expected duration recorded, or the work is paused. */
export function jobEtaMs(input: {
  expectedMinutes: number | null
  workedMinutes: number
  paused: boolean
  nowMs: number
}): number | null {
  if (input.expectedMinutes === null || input.paused) return null
  return input.nowMs + remainingWorkMinutes(input.expectedMinutes, input.workedMinutes) * 60_000
}

/** Upper bound on an expected duration: ten days of working time, in minutes.
 *  A guard against a typo, not a business rule. */
export const EXPECTED_MINUTES_MAX = 14_400

/** The customer-facing wording of each move, per language. The server files
 *  these into the customer's inbox; the app never composes them. */
export const SERVICE_MOVE_TEXT: Readonly<
  Record<ServiceMoveEvent, { en: { title: string; body: string }; ar: { title: string; body: string } }>
> = {
  started: {
    en: { title: 'Work has started', body: 'The technician has started work on your vehicle (job {code}).' },
    ar: { title: 'بدأ العمل', body: 'بدأ الفني العمل على مركبتك (أمر العمل {code}).' },
  },
  paused: {
    en: { title: 'Work is paused', body: 'Work on your vehicle (job {code}) is paused for a short while.' },
    ar: { title: 'تم إيقاف العمل مؤقتاً', body: 'تم إيقاف العمل على مركبتك (أمر العمل {code}) لفترة قصيرة.' },
  },
  waiting_parts: {
    en: { title: 'Waiting for parts', body: 'Work on your vehicle (job {code}) is waiting for parts.' },
    ar: { title: 'بانتظار القطع', body: 'العمل على مركبتك (أمر العمل {code}) بانتظار وصول القطع.' },
  },
  waiting_approval: {
    en: { title: 'Waiting for approval', body: 'Work on your vehicle (job {code}) is waiting for an approval.' },
    ar: { title: 'بانتظار الاعتماد', body: 'العمل على مركبتك (أمر العمل {code}) بانتظار اعتماد.' },
  },
  work_finished: {
    en: { title: 'Work finished', body: 'The work on your vehicle (job {code}) is finished and is going to quality check.' },
    ar: { title: 'انتهى العمل', body: 'انتهى العمل على مركبتك (أمر العمل {code}) وهي في طريقها لفحص الجودة.' },
  },
  ready_for_delivery: {
    en: { title: 'Ready for delivery', body: 'Your vehicle (job {code}) is ready for pick-up.' },
    ar: { title: 'جاهزة للتسليم', body: 'مركبتك (أمر العمل {code}) جاهزة للاستلام.' },
  },
}

/** The wording for one move in one language, with the job code filled in. */
export function serviceMoveMessage(
  event: ServiceMoveEvent,
  language: 'en' | 'ar',
  jobCode: string,
): { title: string; body: string } {
  const text = SERVICE_MOVE_TEXT[event][language]
  return { title: text.title, body: text.body.replace('{code}', jobCode) }
}
