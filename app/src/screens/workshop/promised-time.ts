import { rules } from '@contract'
import { isoFromLocalInput, localDateTimeInput } from '../call-center/call-log'

/** What a promised-time field holds, read the way the server will judge it
 *  (`checkPromisedTime`). `iso` is null for an empty field, which is "nothing
 *  promised" and not an error. `error` is an English source string. */
export function readPromisedTime(value: string, incomplete = false): { iso: string | null; error: string | null } {
  if (incomplete) return { iso: null, error: 'Enter both the date and the time.' }
  if (!value) return { iso: null, error: null }
  const iso = isoFromLocalInput(value)
  if (!iso) return { iso: null, error: 'Enter both the date and the time.' }
  const failure = rules.checkPromisedTime(new Date(iso), new Date())
  return failure ? { iso: null, error: failure.message } : { iso, error: null }
}

/** An instant as the field shows it, on this device's clock. */
export const promisedTimeInput = (iso: string | null | undefined): string => (iso ? localDateTimeInput(new Date(iso)) : '')
