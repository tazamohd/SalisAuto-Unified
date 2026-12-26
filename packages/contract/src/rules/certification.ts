/** Certificate dates. All days are `YYYY-MM-DD` calendar days; the caller
 *  supplies "today" in the organization's own time zone. */
import type { CertificateState } from '../entities/certification'
import { daysUntilExpiry } from '../entities/document-expiry'

/** `day` plus whole months, held to the end of a shorter month. */
export function addMonthsToDay(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number)
  /* `setUTCFullYear`, because `Date.UTC` reads the years 0 to 99 as 19xx. */
  const at = (monthIndex: number, dayOfMonth: number) => {
    const value = new Date(0)
    value.setUTCFullYear(year, monthIndex, dayOfMonth)
    return value
  }
  const last = at(month - 1 + months + 1, 0).getUTCDate()
  return at(month - 1 + months, Math.min(date, last)).toISOString().slice(0, 10)
}

/** A certificate is valid through its expiry date and expired the day after. */
export function certificateStateOn(input: {
  revoked: boolean
  expiresOn: string | null
  reminderDays: number
  today: string
}): { state: CertificateState; daysLeft: number | null } {
  const daysLeft = input.expiresOn === null ? null : daysUntilExpiry(input.expiresOn, input.today)
  if (input.revoked) return { state: 'revoked', daysLeft }
  if (daysLeft === null) return { state: 'valid', daysLeft }
  if (daysLeft < 0) return { state: 'expired', daysLeft }
  return { state: daysLeft <= input.reminderDays ? 'expiring' : 'valid', daysLeft }
}
