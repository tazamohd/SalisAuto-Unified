// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { formatDate, formatDualDate } from '@/lib/format'
import { useWorkshopHours, useWorkshopTimeZone, workshopMinute, workshopToday } from '@/lib/workshopTimeZone'
import { useFormContext } from '@/components/ui/Form'
import { fieldId } from '@/components/ui/form/useZodForm'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { labelOfMinute, parseTimeLabel, type Appointment } from './schedule'
import {
  addDays,
  freeBays,
  freeTechnician,
  slotState,
  startsFor,
  windowFor,
  type DayPicture,
  type RosterEntry,
  type SlotState,
} from './booking-availability'

export { overlaps } from './booking-availability'

/** The booking page's day strip, time grid and bay suggestion
 *  (BookAppointment.dc.html, section 3), writing the form's `scheduledDate`
 *  and `timeLabel`, and `bay` and `technicianId` when the suggestion is taken.
 *
 *  What is offered comes from what the workshop has recorded:
 *
 *  - a day its opening hours close is marked closed and cannot be picked, and
 *    a day's times run from opening to the last start that ends by closing. A
 *    workshop with no hours set is offered 07:00 to 21:00 every day;
 *  - a time is taken when the picked bay already holds a booking that overlaps
 *    the visit or, with no bay picked, when every bay does;
 *  - today's times that have passed on the workshop's clock are not offered.
 *
 *  The server's bay rule is still the authority: a time shown free and taken a
 *  moment later is refused on submit, and the form shows the refusal. */

/** Half-hour slots across the working day a workshop with no hours set is
 *  offered — the same list the edit form's select offers. */
export const SLOT_MINUTES: readonly number[] = startsFor(null)

/** A local calendar date as the contract's `YYYY-MM-DD`. */
export function isoDay(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** Noon in Riyadh on that day: an instant every formatter reads as the day. */
const middayOf = (day: string) => new Date(`${day}T09:00:00Z`)

const SLOT_WORD: Record<SlotState, string> = {
  free: 'Free',
  taken: 'Taken',
  past: 'Time passed',
  late: 'Ends after closing',
}

/** Arrow keys, Home and End move the choice inside a radio group and skip what
 *  cannot be picked, so the group is one Tab stop. */
function useRadioKeys() {
  const { rtl } = usePreferences()
  return (event: KeyboardEvent<HTMLButtonElement>) => {
    const radios = Array.from(
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="radio"]:not([aria-disabled="true"])',
      ) ?? [],
    )
    const at = radios.indexOf(event.currentTarget)
    if (at === -1) return
    const forward = event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
    const back = event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
    const next = forward
      ? (at + 1) % radios.length
      : back
        ? (at - 1 + radios.length) % radios.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? radios.length - 1
            : null
    if (next === null) return
    event.preventDefault()
    radios[next]?.focus()
    radios[next]?.click()
  }
}

export function BookingSlots({
  bays,
  roster,
  compact = false,
}: {
  /** The bays that can take a booking: the name a booking stores, and the one
   *  this reader sees. */
  bays: readonly { name: string; label: string }[]
  roster: readonly RosterEntry[]
  compact?: boolean
}) {
  const { t, language } = usePreferences()
  const form = useFormContext()
  const timeZone = useWorkshopTimeZone()
  const { hours, isError: hoursFailed } = useWorkshopHours()
  const onRadioKey = useRadioKeys()
  /* The clock moves on while the page stays open: a time that has passed stops
   * being offered, and at midnight the strip starts from the new day. */
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const today = workshopToday(timeZone, now)
  const date = String(form.values.scheduledDate ?? '')
  const time = String(form.values.timeLabel ?? '')
  const bay = String(form.values.bay ?? '').trim()
  const length = Number(form.values.durationMins) > 0 ? Number(form.values.durationMins) : 30

  /* The two pickers are not `Field`s, so they register themselves: the error
   * summary then links to them, and a refused submit focuses them. */
  const { registerField } = form
  useEffect(() => registerField('scheduledDate', 'Date'), [registerField])
  useEffect(() => registerField('timeLabel', 'Time'), [registerField])

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today])

  const read = useCollection(
    'appointments',
    { filter: { scheduledDate: date }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(date) },
  )
  const bookings = useMemo(
    () => ((read.data ?? []) as readonly Appointment[]).filter((appt) => (appt.scheduledDate ?? date) === date),
    [read.data, date],
  )

  const picture: DayPicture = {
    window: date ? windowFor(date, hours) : null,
    nowMinute: date === today ? workshopMinute(timeZone, now) : date && date < today ? 24 * 60 : null,
    bookings,
    bays: bays.map((entry) => entry.name),
    bay,
  }
  const starts = startsFor(picture.window)

  const pick = (name: 'scheduledDate' | 'timeLabel', value: string) => {
    form.setValue(name, value)
    form.markTouched(name)
  }

  /* A time stays chosen only while it can still be booked: a longer visit,
   * another bay or another day can take it away, and the summary must not go
   * on naming it. */
  const minute = parseTimeLabel(time)
  const lost =
    Boolean(date) &&
    minute !== null &&
    !read.isLoading &&
    (!starts.includes(minute) || slotState(minute, length, picture) !== 'free')
  const [dropped, setDropped] = useState('')
  const { setValue } = form
  useEffect(() => {
    if (!lost) return
    setDropped(time)
    setValue('timeLabel', '')
  }, [lost, time, setValue])
  useEffect(() => {
    if (time) setDropped('')
  }, [time])

  const dateError = form.submitted || form.touched.scheduledDate ? form.errors.scheduledDate : undefined
  const timeError =
    !dropped && (form.submitted || form.touched.timeLabel) ? form.errors.timeLabel : undefined
  const timeNote = !date
    ? t('Pick a day to see which times are free.')
    : read.isLoading
      ? t('Checking the bookings…')
      : read.isError
        ? t('Could not read this day’s bookings. Every time is offered; the server still checks the bay.')
        : hoursFailed
          ? t('Could not read the opening hours, so they are not applied here.')
          : null

  const firstDay = days.find((day) => windowFor(day, hours) !== 'closed')
  const states = starts.map((start) => slotState(start, length, picture))
  const firstFree = starts[states.indexOf('free')]

  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label={t('Day')}
        aria-describedby={dateError ? `${fieldId(form.id, 'scheduledDate')}-error` : undefined}
        className={compact ? 'flex gap-1.5 overflow-x-auto p-0.5' : 'grid grid-cols-4 gap-1.5 sm:grid-cols-7'}
      >
        {days.map((value, index) => {
          const day = middayOf(value)
          const closed = windowFor(value, hours) === 'closed'
          const on = value === date && !closed
          const hijri = formatDualDate(day)?.hijri.split(' ').slice(1, 3).join(' ')
          return (
            <button
              key={value}
              id={value === (firstDay ?? days[0]) ? fieldId(form.id, 'scheduledDate') : undefined}
              type="button"
              role="radio"
              onKeyDown={onRadioKey}
              aria-checked={on}
              aria-disabled={closed}
              tabIndex={on || (!date && value === firstDay) ? 0 : -1}
              onClick={() => {
                if (!closed) pick('scheduledDate', value)
              }}
              className={cn(
                'flex min-h-16 flex-col items-center justify-center gap-px rounded-md border px-0.5 py-1.5 font-ui',
                compact && 'w-[72px] flex-shrink-0',
                closed
                  ? 'cursor-not-allowed border-dashed border-border bg-page text-muted'
                  : on
                    ? 'cursor-pointer border-salis-blue bg-salis-blue text-white'
                    : 'cursor-pointer border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <span className="text-[13px] font-semibold">
                {index === 0 ? t('Today') : formatDate(day, language, { weekday: 'long', timeZone: 'Asia/Riyadh' })}
              </span>
              {closed ? (
                <span className="text-[11px]">{t('Closed')}</span>
              ) : language === 'ar' && hijri ? (
                <span className="max-w-full truncate text-[11px]">{hijri}</span>
              ) : null}
              <span dir="ltr" lang="en" className="font-mono text-[11px]">
                {formatDate(day, 'en', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Riyadh' })}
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
        className="grid grid-cols-4 gap-1.5 lg:grid-cols-6"
      >
        {starts.map((start, index) => {
          const label = labelOfMinute(start)
          const state = states[index]!
          const off = state !== 'free'
          const on = label === time && !off
          return (
            <button
              key={label}
              id={index === 0 ? fieldId(form.id, 'timeLabel') : undefined}
              type="button"
              role="radio"
              onKeyDown={onRadioKey}
              aria-checked={on}
              aria-disabled={off}
              aria-label={`${label} · ${t(SLOT_WORD[state])}`}
              tabIndex={on || (minute === null && start === (firstFree ?? starts[0])) ? 0 : -1}
              onClick={() => {
                if (!off) pick('timeLabel', label)
              }}
              className={cn(
                'flex min-h-[52px] flex-col items-center justify-center gap-px rounded-md border px-0.5 font-ui',
                off
                  ? 'cursor-not-allowed border-transparent bg-page text-muted'
                  : on
                    ? 'cursor-pointer border-salis-orange bg-salis-orange text-on-orange'
                    : 'cursor-pointer border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <span dir="ltr" className={cn('whitespace-nowrap font-mono text-xs font-semibold lg:text-[13px]', off && 'line-through')}>
                {label}
              </span>
              <span className="text-center text-[11px] leading-tight">{t(on ? 'Selected' : SLOT_WORD[state])}</span>
            </button>
          )
        })}
      </div>
      <p role="status" className={cn('m-0 text-xs', dropped ? 'flex items-center gap-1.5 font-semibold text-orange-ink' : 'text-muted')}>
        {dropped ? (
          <>
            <Icon name="AlertTriangle" size={13} />
            {t('{time} is no longer free for this booking. Pick another time.').replace('{time}', `\u2066${dropped}\u2069`)}
          </>
        ) : timeError ? null : (
          timeNote
        )}
      </p>
      {timeError ? (
        <p id={`${fieldId(form.id, 'timeLabel')}-error`} className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={13} />
          {t(timeError)}
        </p>
      ) : null}

      <BaySuggestion
        start={!read.isLoading && !read.isError && !lost ? minute : null}
        length={length}
        bookings={bookings}
        bays={bays}
        roster={roster}
      />
    </div>
  )
}

/** Which bay and technician are free for the whole visit. Read from the day's
 *  bookings, so it claims only that: free, not suited. A person takes it or
 *  picks others in the fields below; it goes once a bay is picked. */
function BaySuggestion({
  start,
  length,
  bookings,
  bays,
  roster,
}: {
  start: number | null
  length: number
  bookings: readonly Appointment[]
  bays: readonly { name: string; label: string }[]
  roster: readonly RosterEntry[]
}) {
  const { t, tPair } = usePreferences()
  const form = useFormContext()
  if (form.values.bay || bays.length === 0) return null
  if (start === null) {
    return <p className="m-0 text-xs text-muted">{t('Pick a time and a free bay is suggested.')}</p>
  }
  const [name] = freeBays(start, length, { bookings, bays: bays.map((entry) => entry.name) })
  const bay = bays.find((entry) => entry.name === name)
  if (!bay) return null
  const technician = form.values.technicianId ? null : freeTechnician(start, length, bookings, roster)
  const heading = tPair('Suggestion only')
  return (
    <section
      aria-label={t('Suggestion only')}
      className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-tint-border bg-blue-tint p-3.5 text-blue-ink"
    >
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="text-xs font-semibold">
          {heading.primary}
          {heading.secondary ? ` · ${heading.secondary}` : null}
        </span>
        <span className="text-[13px]">
          <b>{[bay.label, technician?.name].filter(Boolean).join(' · ')}</b> — {t('free for the whole visit')}
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          form.setValue('bay', bay.name)
          form.markTouched('bay')
          if (technician) form.setValue('technicianId', technician.id)
          /* The card goes once it is used. Focus moves to the technician, not
             the bay, whose list would open over the page on focus. */
          document.getElementById(fieldId(form.id, 'technicianId'))?.focus()
        }}
        className="min-h-11 cursor-pointer rounded-lg border border-salis-blue bg-card px-3.5 font-ui text-[13px] font-semibold text-blue-ink"
      >
        {t('Use this suggestion')}
      </button>
    </section>
  )
}
