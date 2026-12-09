/** The appointment form's fixed choices and label helpers, beside the form
 *  itself (`AppointmentForm.tsx`) so the component file stays readable. */
import type { FieldOption } from '@/components/ui/Form'
import { labelOfMinute, parseTimeLabel } from './schedule'

/** Half-hour slots across the working day. A select, not a free-text time:
 *  the grid is drawn in these steps and the server's overlap check is exact
 *  arithmetic, so a typed "9.05" would only ever be refused. */
export const SLOT_OPTIONS: readonly FieldOption[] = (() => {
  const out: FieldOption[] = []
  for (let minute = 7 * 60; minute <= 21 * 60; minute += 30) {
    const label = labelOfMinute(minute)
    out.push({ value: label, label })
  }
  return out
})()

/** The slots, plus the time a booking already has when it is not one of them
 *  — "11:45 AM" from before the grid, or outside 07:00–21:00. A select with no
 *  option for the stored value would show it empty and refuse every other
 *  edit until the booking was rescheduled. */
export function timeOptionsFor(current: string | undefined): readonly FieldOption[] {
  if (!current || SLOT_OPTIONS.some((option) => option.value === current)) return SLOT_OPTIONS
  const minute = parseTimeLabel(current)
  const out = [...SLOT_OPTIONS]
  const after = minute === null ? -1 : out.findIndex((option) => (parseTimeLabel(option.value) ?? 0) > minute)
  out.splice(after === -1 ? out.length : after, 0, { value: current, label: current })
  return out
}

/** The job-card service enum, for the hand-off. Mirrors `jobService` in the
 *  contract (the same list `JobCardForm` offers). */
export const JOB_SERVICE_OPTIONS: readonly FieldOption[] = [
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Repair' },
  { value: 'diagnostic', label: 'Diagnostics' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'tire_service', label: 'Tire Service' },
  { value: 'body_paint', label: 'Body & Paint' },
  { value: 'ac_service', label: 'AC Service' },
  { value: 'oil_change', label: 'Oil Change' },
]

export const PRIORITY_OPTIONS: readonly FieldOption[] = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
  { value: 'urgent', label: 'urgent' },
]

/** How often a booking repeats (MM-10). Two cadences and no more: a garage
 *  states its service interval in weeks or months, and an interval of every
 *  three weeks is a conversation, not a form field. */
export const REPEAT_OPTIONS: readonly FieldOption[] = [
  { value: 'none', label: 'Does Not Repeat' },
  { value: 'weekly', label: 'Every Week' },
  { value: 'monthly', label: 'Every Month' },
]

/** What to do about a date whose bay is already taken. Neither books over an
 *  existing booking — that is the server's bay rule and it does not bend. */
export const CONFLICT_OPTIONS: readonly FieldOption[] = [
  { value: 'skip', label: 'Skip The Clashing Date' },
  { value: 'fail', label: 'Refuse The Whole Series' },
]

/** The garage's booking label that most plainly names a job-card service, so
 *  the hand-off opens pre-selected on the obvious choice. */
export function guessJobService(serviceLabel: string): string {
  const needle = serviceLabel.toLowerCase()
  if (/tire|tyre|wheel|align/.test(needle)) return 'tire_service'
  if (/body|paint|dent/.test(needle)) return 'body_paint'
  if (/\ba\/?c\b|air ?con|cool/.test(needle)) return 'ac_service'
  if (/oil/.test(needle)) return 'oil_change'
  if (/inspect|check|mot/.test(needle)) return 'inspection'
  if (/diagnos|obd|scan|fault/.test(needle)) return 'diagnostic'
  if (/repair|fix|brake|engine|gearbox|transmission/.test(needle)) return 'repair'
  return 'maintenance'
}
