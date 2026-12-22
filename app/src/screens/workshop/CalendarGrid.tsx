// Design: project/workshop-flow/AppointmentsCalendar.dc.html
import { useMemo } from 'react'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { Icon } from '@/components/ui/Icon'
import { TONE_CLASSES, statusTone, type StatusTone } from '@/components/ui/StatusChip'
import { minuteOf, durationOf, labelOfMinute, type Appointment } from './schedule'

/** A day / week time grid over appointments — the reusable calendar the
 *  Workshop Flow "Appointments calendar" board draws, kept in the workshop
 *  boundary. `AppointmentCalendar` renders it; `TechnicianSchedule` reuses only
 *  the `schedule.ts` helpers, so the shared surface is the maths, not this
 *  layout.
 *
 *  Two layouts:
 *
 *  - **day** — the board's own: a column per lane (a service bay, or a
 *    technician when the caller groups by them), time running down, a block
 *    per booking sized by its duration, and the orange "now" line across every
 *    column when the day shown is today;
 *  - **week** — a column per day, time running down, kept from before the
 *    board because a garage plans its week on it and the board does not
 *    replace that.
 *
 *  A block is toned by the booking's status (MASTER §2), not by its service,
 *  in the board's four treatments: confirmed is the blue tint, a kept booking
 *  (its job card opened, so the car is in service) solid blue, one still
 *  waiting for the customer to confirm — `awaiting`, or a `no-show` — the
 *  orange tint on a dashed orange edge with an icon, and a cancelled one the
 *  neutral chip. Meaning never rests on colour alone: the status is in the
 *  block's accessible name.
 *
 *  The grid is honest about time: an appointment with no readable start is
 *  not placed at midnight, it is dropped from the grid. Blocks are positioned
 *  by `startMinute` and sized by duration within an 07:00–19:00 window.
 */

const DAY_START = 7 * 60
const DAY_END = 19 * 60
const WINDOW = DAY_END - DAY_START
/** The week view's scale: a 720-minute window in ~576px. */
const WEEK_PX_PER_MIN = 0.8
/** The day view's scale, the board's: 64px an hour. */
const DAY_PX_PER_MIN = 64 / 60

/** One column of the day view. `key` is what `laneOf` returns for a booking
 *  in it; `label` and `sub` are shown in the column head as given — a bay's
 *  or a technician's own name. `blocked` marks a bay taken out of service
 *  (`service_bays.status`), with the reason given when it was blocked. */
export interface CalendarLane {
  key: string
  label: string
  sub?: string
  blocked?: { reason: string | null }
}

export interface CalendarGridProps {
  appointments: readonly Appointment[]
  /** The day the grid is centred on. Week view shows the surrounding Sun–Sat. */
  date: Date
  view: 'day' | 'week'
  onSelect?: (appt: Appointment) => void
  /** The day view's columns, in order. */
  lanes?: readonly CalendarLane[]
  /** Which lane a booking sits in; the bay's name when not given. */
  laneOf?: (appt: Appointment) => string
  /** The booking currently open in the caller's detail panel. */
  selectedKey?: string | null
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** The appointment's calendar day. The live API carries `scheduledDate`; the
 *  fixtures do not, so those fall back to the grid's own day and stay visible
 *  in the demo rather than vanishing. A bare `YYYY-MM-DD` is read as a local
 *  date — `new Date('2026-10-24')` is UTC midnight, which is the day before in
 *  any timezone west of Greenwich. */
export function apptDate(appt: Appointment, fallback: Date): Date {
  const raw = (appt as { scheduledDate?: string | null }).scheduledDate
  if (!raw) return fallback
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed
}

/** The week the grid draws around `date`, Sunday to Saturday. The schedule
 *  reads exactly these days, so what is fetched and what is drawn agree. */
export function weekDays(date: Date): Date[] {
  const weekStart = new Date(date)
  weekStart.setDate(date.getDate() - date.getDay())
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(weekStart.getDate() + i)
    return d
  })
}

/** A stable identity for a booking: the server's id, or for a fixture row
 *  (which has none) its customer and start. */
export function apptKey(appt: Appointment): string {
  return appt._id ?? `${appt.cust}-${minuteOf(appt) ?? ''}`
}

/** The bay a booking is in, trimmed — the day view's default lane. */
export const bayOf = (appt: Appointment): string => (appt.bay ?? '').trim()

/** The board's block treatments, per tone. */
const BLOCK_TONE: Record<StatusTone, string> = {
  progress: 'border border-solid border-salis-blue bg-blue-tint text-blue-ink',
  done: 'border border-solid border-salis-blue bg-salis-blue text-white',
  attention: 'border border-dashed border-salis-orange bg-orange-tint text-orange-ink',
  hot: 'border border-solid border-salis-orange bg-salis-orange text-on-orange',
  neutral: 'border border-solid border-border bg-chip text-muted',
}

/** The week view's left rule, per tone — its chips are narrow, so the tone is
 *  carried by a 3px edge over the chip fill rather than a full border. */
const TONE_RULE: Record<StatusTone, string> = {
  neutral: 'border-border-strong',
  progress: 'border-salis-blue',
  done: 'border-salis-navy dark:border-heading',
  attention: 'border-orange-ink',
  hot: 'border-salis-orange',
}

/** Status in words, for a block's second line and accessible name. An unknown
 *  status is shown as it came rather than guessed at. */
const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmed',
  awaiting: 'Unconfirmed',
  unconfirmed: 'Unconfirmed',
  'no-show': 'No Show',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export function statusText(status: string | undefined): string | null {
  if (!status) return null
  return STATUS_LABEL[status] ?? status.replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** "9:00 AM–10:30 AM", clipped to the day. LTR; render inside `dir="ltr"`. */
export function rangeLabel(appt: Appointment): string {
  const start = minuteOf(appt) as number
  return `${labelOfMinute(start)}–${labelOfMinute(Math.min(start + durationOf(appt), 24 * 60 - 1))}`
}

/** One booking in the day view's column. */
function ColumnBlock({
  appt,
  onSelect,
  selected,
  rtl,
  style,
}: {
  appt: Appointment
  onSelect?: (appt: Appointment) => void
  selected: boolean
  rtl: boolean
  style: React.CSSProperties
}) {
  const { t } = usePreferences()
  const tone = statusTone(appt.status)
  const status = statusText(appt.status)
  const label = [appt.cust, labelOfMinute(minuteOf(appt) as number), status ? t(status) : null]
    .filter(Boolean)
    .join(' · ')
  const body = (
    <>
      <span dir="ltr" lang="en" className="block truncate text-start font-mono text-[11px] font-semibold leading-4">
        {rangeLabel(appt)}
      </span>
      <span className="flex items-center gap-1 truncate text-[13px] font-semibold leading-5">
        {tone === 'attention' ? <Icon name="AlertTriangle" size={12} className="shrink-0" /> : null}
        <span className="truncate">{appt.cust}</span>
      </span>
      <span className="block truncate text-[11px] leading-4 opacity-80">
        {[t(appt.svc), appt.plate].filter(Boolean).join(' · ')}
      </span>
    </>
  )
  const className = cn(
    'absolute inset-x-1 box-border flex flex-col gap-px overflow-hidden rounded-lg px-2 py-1.5 text-start',
    BLOCK_TONE[tone],
    selected && 'outline outline-[3px] outline-offset-1 outline-salis-orange',
  )
  if (!onSelect) {
    return (
      <div className={className} style={style} title={label}>
        {body}
      </div>
    )
  }
  return (
    <button
      type="button"
      dir={rtl ? 'rtl' : 'ltr'}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      onClick={() => onSelect(appt)}
      className={cn(className, 'cursor-pointer font-ui transition-[filter] duration-200 hover:brightness-95 dark:hover:brightness-110', !selected && FOCUS)}
      style={style}
    >
      {body}
    </button>
  )
}

/** One booking in the week view's day column. */
function WeekBlock({
  appt,
  onSelect,
  rtl,
  style,
}: {
  appt: Appointment
  onSelect?: (appt: Appointment) => void
  rtl: boolean
  style: React.CSSProperties
}) {
  const { t } = usePreferences()
  const tone = statusTone(appt.status)
  const status = statusText(appt.status)
  const start = minuteOf(appt) as number
  const body = (
    <>
      <span className="flex items-center gap-1 truncate text-xs font-semibold">
        {tone === 'attention' ? <Icon name="AlertTriangle" size={12} className="shrink-0" /> : null}
        <span className="truncate">{appt.cust}</span>
      </span>
      <span className="block truncate text-xs leading-4">
        <span dir="ltr" className="font-mono">{labelOfMinute(start)}</span>
        {` · ${t(appt.svc)}`}
      </span>
      {status ? <span className="block truncate text-xs font-semibold leading-4">{t(status)}</span> : null}
    </>
  )
  const className = cn(
    'absolute overflow-hidden rounded-md border-0 border-s-[3px] border-solid px-1.5 py-1 text-start',
    TONE_CLASSES[tone],
    TONE_RULE[tone],
    onSelect && cn('cursor-pointer transition-[filter] duration-200 hover:brightness-95 dark:hover:brightness-110', FOCUS)
  )
  const label = [appt.cust, t(appt.svc), status ? t(status) : null].filter(Boolean).join(' · ')
  if (onSelect) {
    return (
      <button
        type="button"
        dir={rtl ? 'rtl' : 'ltr'}
        aria-label={label}
        title={label}
        onClick={() => onSelect(appt)}
        className={className}
        style={style}
      >
        {body}
      </button>
    )
  }
  return (
    <div className={className} style={style} title={label}>
      {body}
    </div>
  )
}

/** The hour labels down a time gutter. */
function Gutter({ hours, height, pxPerMin }: { hours: readonly number[]; height: number; pxPerMin: number }) {
  return (
    <div className="relative" style={{ height }}>
      {hours.map((m) => (
        <div
          key={m}
          className="absolute inset-x-0 -translate-y-1/2 pe-2 text-end font-mono text-xs text-muted first:translate-y-0"
          style={{ top: (m - DAY_START) * pxPerMin }}
          dir="ltr"
        >
          {labelOfMinute(m)}
        </div>
      ))}
    </div>
  )
}

/** Minutes past midnight now, or null when it falls outside the window. */
function nowMinute(now: Date): number | null {
  const minute = now.getHours() * 60 + now.getMinutes()
  return minute >= DAY_START && minute <= DAY_END ? minute : null
}

export function CalendarGrid({ appointments, date, view, onSelect, lanes, laneOf = bayOf, selectedKey }: CalendarGridProps) {
  const { t, rtl, language } = usePreferences()

  const hours = useMemo(() => {
    const out: number[] = []
    for (let m = DAY_START; m <= DAY_END; m += 60) out.push(m)
    return out
  }, [])

  const placeable = useMemo(
    () => appointments.filter((a) => minuteOf(a) !== null),
    [appointments]
  )

  if (view === 'day') {
    const forDay = placeable.filter((a) => sameDay(apptDate(a, date), date))
    const columns: readonly CalendarLane[] =
      lanes ?? [...new Set(forDay.map(laneOf))].sort((a, b) => a.localeCompare(b)).map((key) => ({ key, label: key }))
    const height = WINDOW * DAY_PX_PER_MIN
    const now = sameDay(date, new Date()) ? nowMinute(new Date()) : null
    const template = `64px repeat(${Math.max(columns.length, 1)}, minmax(120px, 1fr))`
    return (
      <ScrollRegion label="Day schedule" className="rounded-xl border border-border bg-card">
        <div style={{ minWidth: 64 + Math.max(columns.length, 1) * 120 }}>
          <div
            className="grid rounded-t-xl border-0 border-b border-solid border-border bg-page"
            style={{ gridTemplateColumns: template }}
          >
            <span />
            {columns.map((lane) => (
              <span
                key={lane.key || 'none'}
                className="flex min-w-0 flex-col items-center border-0 border-s border-solid border-border px-1 py-2.5 text-center"
              >
                <span className="max-w-full truncate text-sm font-semibold text-heading">
                  {lane.label ? t(lane.label) : '—'}
                </span>
                {lane.sub ? <span className="max-w-full truncate text-[11px] text-muted">{lane.sub}</span> : null}
              </span>
            ))}
          </div>
          <div className="relative grid" style={{ gridTemplateColumns: template, height }}>
            <Gutter hours={hours.slice(0, -1)} height={height} pxPerMin={DAY_PX_PER_MIN} />
            {columns.map((lane) => (
              <div key={lane.key || 'none'} className="relative border-0 border-s border-solid border-border">
                {hours.map((m) => (
                  <span
                    key={m}
                    aria-hidden
                    className="absolute inset-x-0 h-px bg-chip"
                    style={{ top: (m - DAY_START) * DAY_PX_PER_MIN }}
                  />
                ))}
                {lane.blocked ? (
                  /* The board's blocked bay: the column dashed for the whole
                   * window. A blocked bay has no end time, so it covers the
                   * day; any booking still in it is drawn over it. */
                  <div
                    data-blocked-bay
                    className="absolute inset-x-1 bottom-0.5 top-0.5 flex flex-col gap-0.5 rounded-lg border-2 border-dashed border-border bg-page px-2 py-1.5 text-muted"
                  >
                    <span className="flex items-center gap-1 text-xs font-semibold">
                      <Icon name="Construction" size={12} />
                      {t('Bay blocked')}
                    </span>
                    {lane.blocked.reason ? <span className="text-[11px] leading-snug">{lane.blocked.reason}</span> : null}
                  </div>
                ) : null}
                {forDay
                  .filter((a) => laneOf(a) === lane.key)
                  .map((appt) => {
                    const start = Math.max(minuteOf(appt) as number, DAY_START)
                    const length = Math.max(30, Math.min(durationOf(appt), DAY_END - start))
                    const key = apptKey(appt)
                    return (
                      <ColumnBlock
                        key={key}
                        appt={appt}
                        onSelect={onSelect}
                        selected={selectedKey === key}
                        rtl={rtl}
                        style={{ top: (start - DAY_START) * DAY_PX_PER_MIN + 2, height: length * DAY_PX_PER_MIN - 4 }}
                      />
                    )
                  })}
              </div>
            ))}
            {now !== null ? (
              <div
                aria-hidden
                data-now-line
                className="pointer-events-none absolute end-0 start-14 h-[3px] bg-salis-orange"
                style={{ top: (now - DAY_START) * DAY_PX_PER_MIN }}
              >
                <span className="absolute -start-1.5 -top-1 h-[11px] w-[11px] rounded-full bg-salis-orange" />
              </div>
            ) : null}
          </div>
          {forDay.length === 0 ? (
            <p className="m-0 border-0 border-t border-solid border-border px-4 py-6 text-center text-[13px] text-muted">
              {t('No appointments on this day')}
            </p>
          ) : null}
        </div>
      </ScrollRegion>
    )
  }

  // Week view — Sun–Sat around `date`.
  const gridHeight = WINDOW * WEEK_PX_PER_MIN
  const days = weekDays(date)
  /* The weekday names from the platform's calendar data for the session's
   * language, not a hand-kept list. */
  const dayNames = days.map((d) => formatDate(d, language, { weekday: 'short' }))

  return (
    <ScrollRegion label="Calendar" className="rounded-xl border border-border bg-card">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-[56px_repeat(7,1fr)] border-0 border-b border-solid border-border bg-inset dark:bg-chip">
          <div />
          {days.map((d, i) => {
            const today = sameDay(d, new Date())
            return (
              <div
                key={d.toISOString()}
                aria-current={today ? 'date' : undefined}
                className={cn(
                  'border-0 border-s border-solid border-border py-2 text-center',
                  today && 'bg-blue-tint'
                )}
              >
                <p className={cn('m-0 text-xs font-semibold', today ? 'text-blue-ink' : 'text-muted')}>{dayNames[i]}</p>
                <p className={cn('m-0 mt-0.5 font-mono text-lg font-semibold', today ? 'text-blue-ink' : 'text-heading')} dir="ltr">
                  {d.getDate()}
                </p>
              </div>
            )
          })}
        </div>
        <div className="grid grid-cols-[56px_repeat(7,1fr)]">
          <Gutter hours={hours} height={gridHeight} pxPerMin={WEEK_PX_PER_MIN} />
          {days.map((d) => {
            const forDay = placeable.filter((a) => sameDay(apptDate(a, date), d))
            return (
              <div
                key={d.toISOString()}
                className="relative border-0 border-s border-solid border-border"
                style={{ height: gridHeight }}
              >
                {hours.map((m) => (
                  <div
                    key={m}
                    className="absolute inset-x-0 border-0 border-t border-solid border-border"
                    style={{ top: (m - DAY_START) * WEEK_PX_PER_MIN }}
                  />
                ))}
                {forDay.map((appt) => {
                  const start = minuteOf(appt) as number
                  return (
                    <WeekBlock
                      key={apptKey(appt)}
                      appt={appt}
                      onSelect={onSelect}
                      rtl={rtl}
                      style={{
                        top: (Math.max(start, DAY_START) - DAY_START) * WEEK_PX_PER_MIN,
                        height: Math.max(40, Math.min(durationOf(appt), DAY_END - start) * WEEK_PX_PER_MIN),
                        insetInlineStart: 4,
                        insetInlineEnd: 4,
                      }}
                    />
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </ScrollRegion>
  )
}
