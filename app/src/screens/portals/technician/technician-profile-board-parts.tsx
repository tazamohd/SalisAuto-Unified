import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { TimeClockEntryRow, TimeClockSummary } from '@/data/repository'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { ClockFormat } from './time-clock-parts'

/** The composition pieces of the Technician Portal profile, from the
 *  TechnicianProfile artboard (`project/workshop-flow/TechnicianProfile{,.Mobile}.dc.html`).
 *
 *  Drawn from what the time clock and the technician row hold: who they are,
 *  whether they are on the clock, the week's clocked hours (the server's own
 *  `GET /time-clock/summary` total, never a sum of the rows on screen), the
 *  clocked hours per day and today's punches.
 *
 *  Not drawn, because nothing carries it: billed hours, efficiency and the
 *  comebacks count (no per-technician figure is served to the technician's own
 *  profile), the skills and certificate expiry (no table), the bay and shift
 *  window under the name, and the "suggestion only" card (nothing produces it).
 *  The billed series of the daily-hours chart goes with the billed figure. */

const DAYS_IN_WEEK = 7
/** `getUTCDay()` of the day a rota week opens on: Saturday. */
const WEEK_OPENS_ON = 6

export function addDays(iso: string, days: number): string {
  const at = new Date(`${iso}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

/** The Saturday-to-Friday range holding `iso`. */
export function weekRangeOf(iso: string): { from: string; to: string } {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay()
  const from = addDays(iso, -((dow - WEEK_OPENS_ON + DAYS_IN_WEEK) % DAYS_IN_WEEK))
  return { from, to: addDays(from, DAYS_IN_WEEK - 1) }
}

const hours = (minutes: number) => (minutes / 60).toFixed(1)

export function ProfileHero({
  name,
  subtitle,
  status,
  rotaHref,
  jobsHref,
}: {
  name: string
  subtitle: string
  status: 'open' | 'on_break' | null
  rotaHref: string | null
  jobsHref: string
}) {
  const { t } = usePreferences()
  const link =
    'inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'
  return (
    <Card className="flex flex-wrap items-center gap-4 px-6 py-5">
      <span
        aria-hidden="true"
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-salis-blue font-display text-2xl font-bold text-white"
      >
        {name.trim().charAt(0)}
      </span>
      <div className="flex min-w-[220px] flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 font-display text-[28px] font-bold text-heading">{name}</h1>
          {status ? (
            <StatusChip tone={status === 'open' ? 'done' : 'attention'}>
              {t(status === 'open' ? 'On the clock' : 'On break')}
            </StatusChip>
          ) : null}
        </div>
        <span className="text-sm text-muted">{subtitle}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {rotaHref ? (
          <Link to={rotaHref} className={link}>
            {t('Rota')}
          </Link>
        ) : null}
        <Link to={jobsHref} className={link}>
          {t('My Jobs')}
        </Link>
      </div>
    </Card>
  )
}

/** The week's clocked hours — the server's total. Rating and active jobs are
 *  the identity card's, so they are not repeated here. */
export function ProfileFigures({ clockedMinutes }: { clockedMinutes: number | null }) {
  const { t } = usePreferences()
  return (
    <section aria-label={t('This week')}>
      <Card dense className="inline-flex min-w-[220px] flex-col gap-0.5">
        <span className="text-xs text-muted">{t('Clocked this week')}</span>
        <span dir="ltr" className="font-mono text-[22px] font-semibold text-heading">
          {clockedMinutes === null ? '—' : hours(clockedMinutes)}
          {clockedMinutes === null ? null : <span className="ms-1 text-xs text-muted">h</span>}
        </span>
      </Card>
    </section>
  )
}

/** Clocked hours per day, this week or last. One series: the billed hours the
 *  artboard pairs with it are not served here. */
export function DailyHours({
  weeks,
  selected,
  onSelect,
  summary,
  loading,
  failed,
  onRetry,
  live,
  linked,
  weekStart,
}: {
  weeks: readonly { key: string; label: string }[]
  selected: string
  onSelect: (key: string) => void
  summary: TimeClockSummary | undefined
  loading: boolean
  failed: boolean
  onRetry: () => void
  live: boolean
  linked: boolean
  weekStart: string | undefined
}) {
  const { t, language } = usePreferences()
  const minutesOn = (iso: string) => summary?.days.filter((d) => d.date === iso).reduce((sum, d) => sum + d.workedMinutes, 0) ?? 0
  const days = weekStart ? Array.from({ length: DAYS_IN_WEEK }, (_, index) => addDays(weekStart, index)) : []
  const peak = Math.max(60, ...days.map(minutesOn))
  return (
    <Card className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-bold text-heading">{t('Daily hours')}</h2>
        <div role="tablist" aria-label={t('Week')} className="flex gap-1 rounded-lg bg-chip p-1">
          {weeks.map((week) => (
            <button
              key={week.key}
              type="button"
              role="tab"
              aria-selected={week.key === selected}
              onClick={() => onSelect(week.key)}
              className={cn(
                'min-h-9 rounded-md px-3 text-[13px] font-semibold',
                'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                week.key === selected ? 'bg-card text-heading' : 'text-muted',
              )}
            >
              {week.label}
            </button>
          ))}
        </div>
      </div>
      {!live ? (
        <p className="m-0 text-sm text-muted">{t('Hours are measured by the live time clock, which needs the API.')}</p>
      ) : !linked ? (
        <p className="m-0 text-sm text-muted">{t('Your account is not linked to a technician record')}</p>
      ) : failed ? (
        <ErrorState title={t('Attendance could not be loaded')} onRetry={onRetry} />
      ) : loading || !summary ? (
        <Loading inline label="Loading attendance..." />
      ) : (
        <>
          <div className="grid h-[150px] grid-cols-7 items-end gap-2.5 border-b border-border pb-1">
            {days.map((iso) => {
              const minutes = minutesOn(iso)
              return (
                <div
                  key={iso}
                  role="img"
                  aria-label={`${formatDate(`${iso}T00:00:00Z`, language, { weekday: 'long', timeZone: 'UTC' })}: ${hours(minutes)}`}
                  className="flex h-full items-end"
                >
                  <span
                    className="block w-full rounded-t bg-salis-blue"
                    style={{ height: `${Math.round((minutes / peak) * 120)}px` }}
                  />
                </div>
              )
            })}
          </div>
          <div className="grid grid-cols-7 gap-2.5 text-center text-[11px]">
            {days.map((iso) => (
              <span key={iso} className="flex flex-col">
                <span className="font-semibold text-heading">
                  {formatDate(`${iso}T00:00:00Z`, language, { weekday: 'short', timeZone: 'UTC' })}
                </span>
                <span dir="ltr" className="font-mono text-muted">
                  {hours(minutesOn(iso))}
                </span>
              </span>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}

/** Today's punches, from the same own-scoped entries the attendance strip
 *  reads. Each entry is a clock-in, an optional clock-out and its break time. */
export function TodayLog({
  rows,
  fmt,
  today,
  settled,
}: {
  rows: readonly TimeClockEntryRow[]
  fmt: ClockFormat
  today: string | undefined
  /** The entries read answered. A loading or failed read says nothing here: the
   *  attendance strip beside it owns those states, and "nothing today" would
   *  be a claim the screen cannot make. */
  settled: boolean
}) {
  const { t } = usePreferences()
  const mine = rows.filter((row) => row.status !== 'voided' && row.workDate === today)
  return (
    <Card className="flex flex-col px-5 py-2">
      <h2 className="m-0 mt-2 mb-1 text-base font-bold text-heading">{t("Today's time log")}</h2>
      {!settled ? null : mine.length === 0 ? (
        <EmptyState icon="Clock" title="Nothing logged today" description="Your punches for today appear here once you clock in." />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {mine.map((row) => (
            <li key={row._id ?? row.clockInAt} className="flex flex-col gap-1 border-t border-border py-2">
              <LogLine time={fmt.time(row.clockInAt)} text={t('Clock in')} />
              {row.breakMinutes > 0 ? (
                <LogLine time="" text={`${t('Break')} · ${row.breakMinutes} ${t('min')}`} muted />
              ) : null}
              {row.clockOutAt ? (
                <LogLine time={fmt.time(row.clockOutAt)} text={t('Clock out')} />
              ) : (
                <LogLine time="" text={t('In progress')} muted />
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function LogLine({ time, text, muted = false }: { time: string; text: string; muted?: boolean }) {
  return (
    <span className="flex gap-3">
      <span dir="ltr" className="w-16 shrink-0 text-start text-xs font-semibold text-muted">
        {time}
      </span>
      <span className={cn('text-sm', muted ? 'text-muted' : 'font-semibold text-heading')}>{text}</span>
    </span>
  )
}
