/** The regions of the TechnicianProfile board (BOARD-050) that read
 *  `GET /reports/technician-kpis/:id/board`: the identity line, the week's
 *  tiles, the daily hours, today's time log and the suggestion. */
import type { TechnicianLogEntry, TechnicianOverview, TechnicianOverviewWeek, TechnicianPresence, TechnicianSkill } from '@contract'
import { Card } from '@/components/ui/Card'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { hours, percent } from '@/components/workforce/TechnicianKpis'
import type { Language } from '@/data/types'
import { cn } from '@/lib/cn'
import { localeFor } from '@/lib/formatDate'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SERVICE_LABELS } from '../ai/predictive-kit'
import { typeName } from './certification-parts'
import { useTechnicianCertificates } from './certifications-api'

const PRESENCE: Record<TechnicianPresence, { label: string; tone: StatusTone }> = {
  working: { label: 'Working now', tone: 'done' },
  paused: { label: 'Job paused', tone: 'attention' },
  on_break: { label: 'On break', tone: 'neutral' },
  on_shift: { label: 'On shift', tone: 'progress' },
  off_shift: { label: 'Not clocked in', tone: 'neutral' },
  needs_correction: { label: 'Clock-out needs correction', tone: 'attention' },
}

/** `YYYY-MM-DD` is a day, not an instant, so it is read in UTC. */
const dayLabel = (day: string, language: Language, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(localeFor(language), { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))

const clockTime = (instant: Date, language: Language, timeZone: string) =>
  new Intl.DateTimeFormat(localeFor(language), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone }).format(instant)

const dayIn = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))

const minuteTime = (minute: number, language: Language) => clockTime(new Date(minute * 60_000), language, 'UTC')

export function PresenceChip({ presence }: { presence: TechnicianPresence }) {
  const { t } = usePreferences()
  return <StatusChip tone={PRESENCE[presence].tone}>{t(PRESENCE[presence].label)}</StatusChip>
}

/** The phone app bar's line under the name: «فني أول · منصة 1 · يعمل الآن». */
export function useProfileCaption(board: TechnicianOverview | undefined, specialty?: string): string | undefined {
  const { t, rtl } = usePreferences()
  if (!board) return undefined
  const { person, bay, presence } = board
  return [t(person?.title ?? specialty ?? 'Technician'), bay ? (rtl && bay.nameAr) || bay.name : null, t(PRESENCE[presence].label)]
    .filter(Boolean)
    .join(' · ')
}

/** «فني أول · منصة 1 · 8:00 ص – 6:00 م»: the job title, the bay and today's
 *  published shift, each only when it is recorded. On the phone the first two
 *  are in the page caption already. */
export function IdentityLine({ board, name, specialty }: { board: TechnicianOverview; name: string; specialty?: string }) {
  const { t, rtl, language } = usePreferences()
  const isMobile = useIsMobile()
  const { person, bay, shifts } = board
  const parts = [
    person?.nameAr && person.nameAr !== name ? <span lang="ar">{person.nameAr}</span> : null,
    isMobile ? null : t(person?.title ?? specialty ?? 'Technician'),
    bay && !isMobile ? (rtl && bay.nameAr) || bay.name : null,
    shifts.length > 0
      ? `${t('Shift today')} ${shifts
          .map((shift) => `${minuteTime(shift.startMinute, language)} – ${minuteTime(shift.endMinute, language)}`)
          .join(rtl ? '، ' : ', ')}`
      : null,
  ].filter(Boolean)
  return (
    <span className="text-sm text-muted">
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 ? ' · ' : null}
          <bdi>{part}</bdi>
        </span>
      ))}
    </span>
  )
}

export type WeekId = 'week' | 'lastWeek'
const WEEKS: readonly { id: WeekId; label: string }[] = [
  { id: 'week', label: 'This week' },
  { id: 'lastWeek', label: 'Last week' },
]

/** The four tiles. They follow the week chosen over the daily bars, except
 *  comebacks, which are over every completed job. */
export function WeekTiles({ board, weekId }: { board: TechnicianOverview; weekId: WeekId }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { totals, efficiencyBps, leftOutOpenShift } = board[weekId]
  const { completedJobs, comebackJobs, reworkBps } = board.comebacks
  const measured = t(leftOutOpenShift ? 'Billed ÷ clocked, without the days a shift is still open' : 'Billed ÷ clocked')

  return (
    <KpiGrid
      label={WEEKS.find((week) => week.id === weekId)!.label}
      className={isMobile ? 'grid-cols-2 gap-2' : undefined}
    >
      <KpiCard
        dense={isMobile}
        label={t('Clocked hours')}
        labelEn="Clocked hours"
        value={hours(totals.clockedMinutes)}
        context={t('Hours and minutes, from finished shifts')}
      />
      <KpiCard
        dense={isMobile}
        label={t('Billed hours')}
        labelEn="Billed hours"
        value={<span className="text-link">{hours(totals.billedMinutes)}</span>}
        context={t('On the day the invoice was issued')}
      />
      <KpiCard
        dense={isMobile}
        label={t('Efficiency')}
        labelEn="Efficiency"
        value={percent(efficiencyBps)}
        context={
          board.efficiencyTargetPct === null
            ? measured
            : `${t('Target {percent}').replace('{percent}', percent(board.efficiencyTargetPct * 100))} · ${measured}`
        }
      />
      <KpiCard
        dense={isMobile}
        label={t('Comebacks')}
        labelEn="Comebacks"
        value={completedJobs > 0 ? String(comebackJobs) : '—'}
        context={
          completedJobs > 0
            ? t('of {n} completed jobs · {percent}')
                .replace('{n}', String(completedJobs))
                .replace('{percent}', percent(reworkBps))
            : t('No completed jobs yet')
        }
      />
    </KpiGrid>
  )
}

/** What the open shift does to the hours shown, in the week it began. */
function OpenShiftNote({ shift, week }: { shift: TechnicianOverview['openShift']; week: TechnicianOverviewWeek }) {
  const { t, language } = usePreferences()
  if (!shift || shift.day < week.start || shift.day > week.end) return null
  return (
    <span>
      {shift.minutes === null
        ? t('The shift from {day} has no clock-out. Correct it so its hours can count.').replace(
            '{day}',
            dayLabel(shift.day, language, { weekday: 'long', day: 'numeric', month: 'long' }),
          )
        : t('Shift still open: {time} so far, added at clock-out.').replace('{time}', hours(shift.minutes))}
    </span>
  )
}

/** The daily bars, with the choice of week the tiles follow too. */
export function DailyHours({
  board,
  weekId,
  onWeek,
}: {
  board: TechnicianOverview
  weekId: WeekId
  onWeek: (id: WeekId) => void
}) {
  const { t, language } = usePreferences()
  const shown = board[weekId]
  const peak = Math.max(60, ...shown.days.flatMap((day) => [day.clockedMinutes, day.billedMinutes]))
  const height = (minutes: number) => ({ height: `${(Math.max(0, minutes) / peak) * 100}%` })

  return (
    <Card padded>
      <Tabs value={weekId} onChange={(id) => onWeek(id as WeekId)} variant="pill" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle label="Daily hours" />
          <TabList label="Week">
            {WEEKS.map((week) => (
              <Tab key={week.id} id={week.id}>
                {t(week.label)}
              </Tab>
            ))}
          </TabList>
        </div>
        <TabPanel key={weekId} id={weekId} className="flex flex-col gap-2">
          <div className="grid h-[150px] grid-cols-7 items-end gap-1 border-b border-border pb-1 desktop:gap-2.5">
            {shown.days.map((day) => (
              <div
                key={day.start}
                role="img"
                aria-label={t('{day}: clocked {clocked}, billed {billed}')
                  .replace('{day}', dayLabel(day.start, language, { weekday: 'long', day: 'numeric', month: 'long' }))
                  .replace('{clocked}', hours(day.clockedMinutes))
                  .replace('{billed}', hours(day.billedMinutes))}
                className="grid h-full grid-cols-2 items-end gap-[3px]"
              >
                <span className="rounded-t bg-border" style={height(day.clockedMinutes)} />
                <span
                  className={cn('rounded-t', day.start === board.today ? 'bg-salis-bright' : 'bg-salis-blue')}
                  style={height(day.billedMinutes)}
                />
              </div>
            ))}
          </div>
          {/* Said by each bar's label already. */}
          <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-center text-[11px] desktop:gap-2.5">
            {shown.days.map((day) => (
              <span key={day.start} className="flex min-w-0 flex-col">
                <span className={cn('font-semibold', day.start === board.today ? 'text-link' : 'text-heading')}>
                  {dayLabel(day.start, language, { weekday: 'short' })}
                </span>
                <span dir="ltr" className="font-mono text-muted">{day.clockedMinutes ? hours(day.clockedMinutes) : '—'}</span>
                <span dir="ltr" className="font-mono text-link">{day.billedMinutes ? hours(day.billedMinutes) : '—'}</span>
              </span>
            ))}
          </div>
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm bg-border" />
              {t('Clocked')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm bg-salis-blue" />
              {t('Billed')}
            </span>
            <OpenShiftNote shift={board.openShift} week={shown} />
          </p>
        </TabPanel>
      </Tabs>
    </Card>
  )
}

const LOG_TITLE: Record<TechnicianLogEntry['kind'], string> = {
  clock_in: 'Clock In',
  break: 'On break',
  clock_out: 'Clock Out',
  job_start: 'Job work',
  job_pause: 'Paused',
  job_resume: 'Resumed',
}

const PAUSE_NOTE = {
  yes: 'not counted',
  no: 'counted as work',
  pending: 'waiting for approval',
} as const

export function TimeLog({ board }: { board: TechnicianOverview }) {
  const { t, rtl, language } = usePreferences()
  const time = (iso: string) => clockTime(new Date(iso), language, board.timeZone)

  const title = (line: TechnicianLogEntry) => {
    const words = t(LOG_TITLE[line.kind])
    if (line.pause) return `${words} · ${rtl ? line.pause.reasonAr : line.pause.reasonEn}`
    if (!line.job) return words
    if (line.kind === 'job_resume') return <>{words} <bdi>{line.job.code}</bdi></>
    return <><bdi>{line.job.code}</bdi>{line.job.vehicle ? <> · <bdi>{line.job.vehicle}</bdi></> : null}</>
  }

  const stale = board.presence === 'needs_correction'
  const ongoing = (line: TechnicianLogEntry, length: string) => {
    /* Nobody ended the shift, so how long this has really run is unknown. */
    if (stale) return t('Needs correction')
    return `${t(line.paused ? 'Job paused' : 'In progress now')} · ${length}`
  }

  const length = (line: TechnicianLogEntry): string | null => {
    if (line.minutes === null) return null
    const spent = hours(line.minutes)
    if (line.pause) return line.endedAt || !stale ? `${spent} · ${t(PAUSE_NOTE[line.pause.counts])}` : t('Needs correction')
    if (line.kind === 'clock_out') return `${t('Worked')} ${spent}`
    if (line.endedAt) return `${t('Until')} ${time(line.endedAt)} · ${spent}`
    return ongoing(line, spent)
  }

  const note = (line: TechnicianLogEntry) =>
    [line.carriedOver ? t('Carried over from an earlier day') : null, length(line)].filter(Boolean).join(' · ')

  /** The day of a line that did not begin today. */
  const earlierDay = (line: TechnicianLogEntry) => {
    const day = dayIn(line.at, board.timeZone)
    return day === board.today ? null : dayLabel(day, language, { day: 'numeric', month: 'short' })
  }

  return (
    <Card padded className="flex flex-col gap-1">
      <SectionTitle label="Today's time log" />
      {board.log.length === 0 ? (
        <p className="m-0 py-2 text-sm text-muted">{t('Nothing logged today')}</p>
      ) : (
        <ol aria-label={t("Today's time log")} className="m-0 list-none p-0">
          {board.log.map((line, index) => {
            const text = note(line)
            const day = earlierDay(line)
            return (
              <li key={index} className="flex min-h-[52px] gap-3 border-t border-border py-2">
                <time dateTime={line.at} className="w-16 flex-shrink-0 text-xs font-semibold text-muted">
                  {day ? <span className="block">{day}</span> : null}
                  {time(line.at)}
                </time>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-heading">{title(line)}</span>
                  {text ? <span className="text-xs text-muted">{text}</span> : null}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

/** The board's «Suggestion only» card, from two recorded facts: a service this
 *  technician finishes under its expected time, and a certificate about to
 *  expire. */
export function BoardSuggestion({ board }: { board: TechnicianOverview }) {
  const { t, rtl } = usePreferences()
  const certificates = useTechnicianCertificates(board.technicianId, true)
  /* A failed refresh keeps the last rows, which may be out of date. */
  const checked = certificates.isSuccess
  const expiring = certificates.data?.rows.find((row) => row.state === 'expiring')
  const faster = board.fasterService
  return (
    <Card tint="blue" className="flex flex-col gap-1.5 px-4 py-3.5">
      <h2 className="m-0 text-xs font-semibold text-blue-ink">{t('Suggestion only')}</h2>
      {faster ? (
        <p className="m-0 text-sm text-heading">
          {t('{service}: {percent} under the expected time over {n} jobs in the last 12 months. Consider giving them the harder jobs of this kind.')
            .replace('{service}', t(SERVICE_LABELS[faster.service] ?? faster.service))
            .replace('{percent}', percent(faster.fasterBps))
            .replace('{n}', String(faster.jobs))}
        </p>
      ) : null}
      {expiring ? (
        <p className="m-0 text-sm text-heading">
          {t('{certificate} expires in {n} days. Renew it before then.')
            .replace('{certificate}', typeName(expiring, rtl))
            .replace('{n}', String(expiring.daysLeft ?? 0))}
        </p>
      ) : null}
      {certificates.isError ? (
        <p className="m-0 text-sm text-heading">{t('Certificates could not be read, so none is checked here.')}</p>
      ) : !checked ? (
        <p className="m-0 text-sm text-heading">{t('Loading certificates...')}</p>
      ) : null}
      {checked && !faster && !expiring ? (
        <p className="m-0 text-sm text-heading">
          {t('No suggestion yet. One appears when 10 completed jobs of one service beat their expected time, or a certificate is about to expire.')}
        </p>
      ) : null}
    </Card>
  )
}

/** «كهرباء L2»: what the workshop recorded they can do, each with its level
 *  when it was assessed. The specialty is there too unless it is on the list. */
export function SkillChips({ skills, specialty }: { skills: readonly TechnicianSkill[]; specialty?: string }) {
  const { t, rtl } = usePreferences()
  const listed = skills.some((skill) => skill.name.toLowerCase() === specialty?.trim().toLowerCase())
  if (skills.length === 0 && !specialty) return <p className="m-0 text-sm text-muted">{t('No skills recorded')}</p>
  return (
    <ul aria-label={t('Skills')} className="m-0 flex list-none flex-wrap gap-2 p-0">
      {specialty && !listed ? (
        <li><StatusChip tone="progress">{t(specialty)}</StatusChip></li>
      ) : null}
      {skills.map((skill) => (
        <li key={skill.name}>
          <StatusChip tone="progress">
            <bdi>{(rtl && skill.nameAr) || t(skill.name)}</bdi>
            {skill.level ? (
              <>
                {' '}
                <span aria-hidden="true" dir="ltr" className="font-mono">{`L${skill.level}`}</span>
                <span className="sr-only">{t('Level {n}').replace('{n}', String(skill.level))}</span>
              </>
            ) : null}
          </StatusChip>
        </li>
      ))}
    </ul>
  )
}

/** A section heading with its English reading beside it in Arabic. */
export function SectionTitle({ label }: { label: string }) {
  const { t, rtl } = usePreferences()
  return (
    <h2 className="m-0 text-base font-bold text-heading">
      {t(label)}
      {rtl ? <span lang="en" className="text-xs font-normal text-muted"> · {label}</span> : null}
    </h2>
  )
}
