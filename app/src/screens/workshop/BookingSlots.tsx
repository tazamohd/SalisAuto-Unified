// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/cn'
import { formatDate, formatDualDate } from '@/lib/format'
import { useFormContext } from '@/components/ui/Form'
import { fieldId } from '@/components/ui/form/useZodForm'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { labelOfMinute, minuteOf, durationOf, type Appointment } from './schedule'

/** The booking page's day strip and time grid (BookAppointment.dc.html,
 *  section 3), writing the form's `scheduledDate` and `timeLabel`.
 *
 *  A time is shown as taken only when the bay picked above already holds a
 *  booking that overlaps it for the duration asked — read from that bay's
 *  bookings on that date, the same `startMinute` arithmetic the server's bay
 *  rule uses. Until a bay is picked every slot is offered, and the line under
 *  the grid says why. The server's rule is still the authority: a time shown
 *  free and taken a moment later is refused on submit, and the form shows the
 *  refusal.
 *
 *  The board also marks Friday "closed"; no working-hours setting exists, so
 *  no day is marked closed here rather than one being guessed. */

/** Half-hour slots across the working day — the same list the edit form's
 *  select offers. */
export const SLOT_MINUTES: readonly number[] = (() => {
  const out: number[] = []
  for (let minute = 7 * 60; minute <= 21 * 60; minute += 30) out.push(minute)
  return out
})()

/** A local calendar date as the contract's `YYYY-MM-DD`. */
export function isoDay(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** Bookings that still hold their bay: a cancelled or no-show one does not. */
const holdsBay = (appt: Appointment) => appt.status !== 'cancelled' && appt.status !== 'no-show'

/** Does a booking of `length` minutes from `start` overlap any of these? */
export function overlaps(start: number, length: number, taken: readonly Appointment[]): boolean {
  const end = start + length
  return taken.some((appt) => {
    const from = minuteOf(appt)
    if (from === null) return false
    return from < end && start < from + durationOf(appt)
  })
}

export function BookingSlots() {
  const { t, language } = usePreferences()
  const form = useFormContext()
  const [today] = useState(() => new Date())
  const date = String(form.values.scheduledDate ?? '')
  const time = String(form.values.timeLabel ?? '')
  const bay = String(form.values.bay ?? '').trim()
  const length = Number(form.values.durationMins) > 0 ? Number(form.values.durationMins) : 30

  /* The two pickers are not `Field`s, so they register themselves: the error
   * summary then links to them, and a refused submit focuses them. */
  const { registerField } = form
  useEffect(() => registerField('scheduledDate', 'Date'), [registerField])
  useEffect(() => registerField('timeLabel', 'Time'), [registerField])

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const day = new Date(today)
        day.setDate(today.getDate() + i)
        return day
      }),
    [today],
  )

  const bookings = useCollection(
    'appointments',
    { filter: { scheduledDate: date, bay }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(date && bay) },
  )
  const taken = useMemo(
    () =>
      ((bookings.data ?? []) as readonly Appointment[]).filter(
        (appt) => holdsBay(appt) && (appt.bay ?? '').trim() === bay && (appt.scheduledDate ?? date) === date,
      ),
    [bookings.data, bay, date],
  )

  const pick = (name: 'scheduledDate' | 'timeLabel', value: string) => {
    form.setValue(name, value)
    form.markTouched(name)
  }

  const dateError = form.submitted || form.touched.scheduledDate ? form.errors.scheduledDate : undefined
  const timeError = form.submitted || form.touched.timeLabel ? form.errors.timeLabel : undefined
  const timeNote = !bay
    ? t('Pick a bay to see which times are free.')
    : bookings.isLoading
      ? t('Checking the bay…')
      : bookings.isError
        ? t('Could not read this bay’s bookings. Every time is offered; the server still checks the bay.')
        : null

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label={t('Day')}
        aria-describedby={dateError ? `${fieldId(form.id, 'scheduledDate')}-error` : undefined}
        className="grid grid-cols-4 gap-2 sm:grid-cols-7"
      >
        {days.map((day, index) => {
          const value = isoDay(day)
          const on = value === date
          const dual = formatDualDate(day)
          return (
            <button
              key={value}
              id={index === 0 ? fieldId(form.id, 'scheduledDate') : undefined}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick('scheduledDate', value)}
              className={cn(
                'flex min-h-16 cursor-pointer flex-col items-center justify-center gap-px rounded-lg border px-0.5 py-1.5 font-ui',
                on ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <span className="text-[13px] font-semibold">
                {index === 0 ? t('Today') : formatDate(day, language, { weekday: 'long' })}
              </span>
              {language === 'ar' && dual ? <span className="max-w-full truncate text-[11px] opacity-80">{dual.hijri}</span> : null}
              <span dir="ltr" lang="en" className="font-mono text-[11px] opacity-80">
                {formatDate(day, 'en', { weekday: 'short', day: 'numeric' })}
              </span>
            </button>
          )
        })}
      </div>
      {dateError ? (
        <p id={`${fieldId(form.id, 'scheduledDate')}-error`} className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={13} />
          {t(dateError)}
        </p>
      ) : null}

      <div
        role="radiogroup"
        aria-label={t('Time')}
        aria-describedby={timeError ? `${fieldId(form.id, 'timeLabel')}-error` : undefined}
        className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6"
      >
        {SLOT_MINUTES.map((minute, index) => {
          const label = labelOfMinute(minute)
          const busy = Boolean(bay && date) && overlaps(minute, length, taken)
          const on = label === time && !busy
          return (
            <button
              key={label}
              id={index === 0 ? fieldId(form.id, 'timeLabel') : undefined}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={busy}
              aria-label={`${label} · ${t(busy ? 'Taken' : 'Free')}`}
              onClick={() => {
                if (!busy) pick('timeLabel', label)
              }}
              className={cn(
                'flex min-h-[52px] flex-col items-center justify-center gap-px rounded-lg border font-ui',
                busy
                  ? 'cursor-not-allowed border-transparent bg-page text-muted line-through'
                  : on
                    ? 'cursor-pointer border-salis-orange bg-salis-orange text-on-orange'
                    : 'cursor-pointer border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <span dir="ltr" className="font-mono text-[13px] font-semibold">{label}</span>
              <span className="text-[11px]">{t(busy ? 'Taken' : on ? 'Selected' : 'Free')}</span>
            </button>
          )
        })}
      </div>
      {timeError ? (
        <p id={`${fieldId(form.id, 'timeLabel')}-error`} className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={13} />
          {t(timeError)}
        </p>
      ) : timeNote ? (
        <p className="m-0 text-xs text-muted">{timeNote}</p>
      ) : null}
    </div>
  )
}
