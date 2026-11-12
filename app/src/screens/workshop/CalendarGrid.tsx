import { useMemo } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { ScrollRegion } from '@/components/ui/ScrollRegion'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, TONE_CLASSES, statusTone, type StatusTone } from '@/components/ui/StatusChip'
import { Card } from '@/components/ui/Card'
import { PlateTag } from '@/components/ui/PlateTag'
import { formatDate } from '@/lib/format'
import { minuteOf, durationOf, labelOfMinute, type Appointment } from './schedule'

/** A day / week time grid over appointments — the reusable calendar the design
 *  shows, kept in the workshop boundary. `AppointmentCalendar` renders it; the
 *  per-technician `TechnicianSchedule` reuses only the `schedule.ts` helpers, so
 *  the shared surface is the maths, not this layout.
 *
 *  Two layouts, as the Workshop Flow "Appointments calendar" draws them:
 *
 *  - **week** — a column per day, time running down, a chip per booking;
 *  - **day** — a row per service bay, time running along the row, so what each
 *    bay is doing all day reads in one glance. The time axis runs with the
 *    reading direction (right to left in Arabic) because it is laid out with
 *    logical insets.
 *
 *  A chip is toned by the booking's status (MASTER §2), not by its service: a
 *  confirmed booking is blue, a kept one solid blue, and one still waiting for
 *  the customer to confirm — `awaiting`, or a `no-show` — is the orange
 *  attention tone, with an icon and its status in words so the meaning never
 *  rests on colour alone.
 *
 *  The grid is honest about time: an appointment with no readable start is not
 *  placed at midnight, it is dropped from the grid (and the caller can count the
 *  difference). Blocks are positioned by `startMinute` and sized by duration
 *  within an 07:00–19:00 window.
 */

const DAY_START = 7 * 60
const DAY_END = 19 * 60
const PX_PER_MIN = 0.8 // 720 minute window → ~576px tall
const WINDOW = DAY_END - DAY_START

export interface CalendarGridProps {
  appointments: readonly Appointment[]
  /** The day the grid is centred on. Week view shows the surrounding Sun–Sat. */
  date: Date
  view: 'day' | 'week'
  onSelect?: (appt: Appointment) => void
  /** A phone shows the range as a list of booking cards instead of the wide
   *  grid (MASTER §10), a day heading over each day's bookings. */
  agenda?: boolean
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** The appointment's calendar day. The live API carries `scheduledDate`; the
 *  fixtures do not, so those fall back to the grid's own day and stay visible
 *  in the demo rather than vanishing. */
function apptDate(appt: Appointment, fallback: Date): Date {
  const raw = (appt as { scheduledDate?: string | null }).scheduledDate
  if (!raw) return fallback
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed
}

const TONE_RULE: Record<StatusTone, string> = {
  neutral: 'border-border-strong',
  progress: 'border-salis-blue',
  done: 'border-salis-navy dark:border-heading',
  attention: 'border-orange-ink',
}

/** Status in words, for the chip's second line. An unknown status is shown as
 *  it came rather than guessed at. */
const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmed',
  awaiting: 'Unconfirmed',
  unconfirmed: 'Unconfirmed',
  'no-show': 'No Show',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function statusText(status: string | undefined): string | null {
  if (!status) return null
  return STATUS_LABEL[status] ?? status.replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase())
}

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

function Block({
  appt,
  onSelect,
  rtl,
  style,
  compact,
}: {
  appt: Appointment
  onSelect?: (appt: Appointment) => void
  rtl: boolean
  /** Position and size, set by the layout. */
  style: React.CSSProperties
  /** The day lane is one row high: one line of text. */
  compact?: boolean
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
        {compact ? null : ` · ${t(appt.svc)}`}
      </span>
      {!compact && status ? <span className="block truncate text-xs font-semibold leading-4">{t(status)}</span> : null}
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

/** The hour labels down the time gutter of the week view. */
function Gutter({ hours, height }: { hours: readonly number[]; height: number }) {
  return (
    <div className="relative" style={{ height }}>
      {hours.map((m) => (
        <div
          key={m}
          className="absolute inset-x-0 -translate-y-1/2 pe-2 text-end font-mono text-xs text-muted"
          style={{ top: (m - DAY_START) * PX_PER_MIN }}
          dir="ltr"
        >
          {labelOfMinute(m)}
        </div>
      ))}
    </div>
  )
}

export function CalendarGrid({ appointments, date, view, onSelect, agenda }: CalendarGridProps) {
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

  const gridHeight = WINDOW * PX_PER_MIN

  if (agenda) {
    const weekFirst = new Date(date)
    weekFirst.setDate(date.getDate() - date.getDay())
    const span = view === 'day' ? [date] : Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekFirst)
      d.setDate(weekFirst.getDate() + i)
      return d
    })
    const groups = span
      .map((d) => ({
        day: d,
        rows: placeable
          .filter((a) => sameDay(apptDate(a, date), d))
          .sort((a, b) => (minuteOf(a) as number) - (minuteOf(b) as number)),
      }))
      .filter((group) => view === 'day' || group.rows.length > 0)
    if (groups.every((group) => group.rows.length === 0)) {
      return (
        <Card padded>
          <p className="m-0 text-center text-[13px] text-muted">
            {t(view === 'day' ? 'No appointments on this day' : 'No appointments this week')}
          </p>
        </Card>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        {groups.map(({ day, rows }) => (
          <section key={day.toISOString()} className="flex flex-col gap-2">
            <h2 className="m-0 font-display text-base font-bold text-heading">
              {formatDate(day, language, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h2>
            {rows.map((appt) => {
              const tone = statusTone(appt.status)
              const status = statusText(appt.status)
              const inner = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
                      {labelOfMinute(minuteOf(appt) as number)}
                    </span>
                    {status ? (
                      <StatusChip
                        tone={tone}
                        icon={tone === 'attention' ? <Icon name="AlertTriangle" size={12} /> : undefined}
                      >
                        {t(status)}
                      </StatusChip>
                    ) : null}
                  </div>
                  <p className="m-0 text-sm font-semibold text-heading">{appt.cust}</p>
                  <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                    <span>{t(appt.svc)}</span>
                    {appt.plate ? <PlateTag plate={appt.plate} /> : null}
                    {appt.bay ? <span>· {t(appt.bay)}</span> : null}
                  </p>
                </>
              )
              const key = appt._id ?? `${appt.cust}-${minuteOf(appt)}`
              return onSelect ? (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelect(appt)}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-card p-4 text-start',
                    FOCUS
                  )}
                >
                  {inner}
                </button>
              ) : (
                <div key={key} className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
                  {inner}
                </div>
              )
            })}
          </section>
        ))}
      </div>
    )
  }

  if (view === 'day') {
    const forDay = placeable.filter((a) => sameDay(apptDate(a, date), date))
    const lanes = [...new Set(forDay.map((a) => (a.bay ?? '').trim()))].sort((a, b) => a.localeCompare(b))
    return (
      <ScrollRegion label="Calendar" className="rounded-lg border border-border bg-card">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[120px_1fr] border-0 border-b border-solid border-border bg-inset dark:bg-chip">
            <div className="px-3 py-2 text-sm font-semibold text-heading">{t('Bay')}</div>
            <div className="relative h-9 border-0 border-s border-solid border-border">
              {hours.slice(0, -1).map((m) => (
                <span
                  key={m}
                  dir="ltr"
                  className="absolute top-2 ps-1.5 font-mono text-xs text-muted"
                  style={{ insetInlineStart: `${((m - DAY_START) / WINDOW) * 100}%` }}
                >
                  {labelOfMinute(m)}
                </span>
              ))}
            </div>
          </div>
          {forDay.length === 0 ? (
            <p className="m-0 px-4 py-10 text-center text-[13px] text-muted">{t('No appointments on this day')}</p>
          ) : (
            lanes.map((lane) => (
              <div key={lane || 'no-bay'} className="grid grid-cols-[120px_1fr] border-0 border-b border-solid border-border last:border-b-0">
                <div className="flex items-center px-3 text-sm font-semibold text-heading">
                  {lane ? t(lane) : <span className="text-muted">—</span>}
                </div>
                <div className="relative h-16 border-0 border-s border-solid border-border">
                  {hours.slice(1, -1).map((m) => (
                    <div
                      key={m}
                      className="absolute inset-y-0 border-0 border-s border-solid border-border"
                      style={{ insetInlineStart: `${((m - DAY_START) / WINDOW) * 100}%` }}
                    />
                  ))}
                  {forDay
                    .filter((a) => (a.bay ?? '').trim() === lane)
                    .map((appt) => {
                      const start = Math.max(minuteOf(appt) as number, DAY_START)
                      const length = Math.max(30, Math.min(durationOf(appt), DAY_END - start))
                      return (
                        <Block
                          key={appt._id ?? `${appt.cust}-${minuteOf(appt)}`}
                          appt={appt}
                          onSelect={onSelect}
                          rtl={rtl}
                          compact
                          style={{
                            insetInlineStart: `${((start - DAY_START) / WINDOW) * 100}%`,
                            width: `${(length / WINDOW) * 100}%`,
                            top: 4,
                            bottom: 4,
                          }}
                        />
                      )
                    })}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollRegion>
    )
  }

  // Week view — Sun–Sat around `date`.
  const weekStart = new Date(date)
  weekStart.setDate(date.getDate() - date.getDay())
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(weekStart.getDate() + i)
    return d
  })
  const dayNames = rtl
    ? ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <ScrollRegion label="Calendar" className="rounded-lg border border-border bg-card">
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
          <Gutter hours={hours} height={gridHeight} />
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
                    style={{ top: (m - DAY_START) * PX_PER_MIN }}
                  />
                ))}
                {forDay.map((appt) => {
                  const start = minuteOf(appt) as number
                  return (
                    <Block
                      key={appt._id ?? `${appt.cust}-${minuteOf(appt)}`}
                      appt={appt}
                      onSelect={onSelect}
                      rtl={rtl}
                      style={{
                        top: (Math.max(start, DAY_START) - DAY_START) * PX_PER_MIN,
                        height: Math.max(40, Math.min(durationOf(appt), DAY_END - start) * PX_PER_MIN),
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
