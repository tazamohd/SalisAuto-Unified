import type { FieldOption } from '@/components/ui/Form'

/** What opening a job card from a booking still asks for: the kind of job and
 *  its priority. Both ways in use these, the booking's own form and the
 *  arrivals list. */

/** The job-card service enum. Mirrors `jobService` in the contract (the same
 *  list `JobCardForm` offers). */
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

export const JOB_PRIORITY_OPTIONS: readonly FieldOption[] = [
  { value: 'low', label: 'low' },
  { value: 'medium', label: 'medium' },
  { value: 'high', label: 'high' },
  { value: 'urgent', label: 'urgent' },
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
