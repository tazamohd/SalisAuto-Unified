import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { cn } from '@/lib/cn'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AssignTechnicianControl } from '@/screens/workshop/AssignTechnician'
import { AbsentNote } from './OpsKit'
import type {
  BayBoard,
  BayBoardEntry,
  BayOccupancy,
  TechnicianBoard,
  TechnicianBoardRow,
  UnassignedJobs,
} from './ops-api'
import { ageLabel, clockDuration, minuteOfDay, percent } from './floor-time'

/** The panels `TechBoard.dc.html` draws: the figures, the bay cards, the
 *  technicians and the jobs waiting for one. Every figure is the server's
 *  (`GET /workshop/bays/board`, `/workshop/technicians/board`,
 *  `/workshop/unassigned-jobs`); a value it withholds is left out, never drawn
 *  as a zero. */

/** An error, a first load, or the content. */
export interface PanelRead {
  isLoading: boolean
  error: Error | null
  retry: () => void
}

/* ─────────────────────────────────────────────────────────── the figures */

/** Four tiles. A reader who may see attendance gets the design's four; anyone
 *  else gets the bays in place of the three that rest on attendance. */
export function BoardFigures({
  totals,
  bays,
  waiting,
}: {
  totals: TechnicianBoard['totals']
  bays: BayBoard['totals'] | undefined
  waiting: UnassignedJobs | undefined
}) {
  const { t } = usePreferences()
  if (!totals && !bays && !waiting) return null

  const people = totals
    ? [
        totals.onLeave === null ? null : `${totals.onLeave} ${t('on leave')}`,
        `${totals.onBreak} ${t('on break')}`,
        totals.needsCorrection > 0 ? `${totals.needsCorrection} ${t('missing a clock-out')}` : null,
      ].filter(Boolean).join(' · ')
    : ''

  return (
    <KpiGrid label="Key figures">
      {totals ? (
        <>
          <KpiCard
            label={t('On shift')}
            labelEn="On shift"
            value={`${totals.onShift} / ${totals.technicians}`}
            context={people}
          />
          <KpiCard
            label={t('Utilisation today')}
            labelEn="Utilisation today"
            value={totals.today.utilisationBps === null ? '—' : <span className="text-link">{percent(totals.today.utilisationBps)}</span>}
            context={
              totals.today.clockedMinutes === 0 && totals.onShift === 0
                ? t('Nobody has clocked in today')
                : <Hours part={totals.today.jobMinutes} whole={totals.today.clockedMinutes} label={t('hours on jobs')} />
            }
          />
          <KpiCard
            label={t('Billed ÷ clocked')}
            labelEn="Billed ÷ clocked"
            value={totals.week.billedToClockedBps === null ? '—' : percent(totals.week.billedToClockedBps)}
            context={
              totals.week.billedJobsWithoutDuration > 0
                ? `${t('This week')} · ${totals.week.billedJobsWithoutDuration} ${t('billed with no expected duration')}`
                : <Hours part={totals.week.billedMinutes} whole={totals.week.clockedMinutes} label={t('hours this week')} />
            }
          />
        </>
      ) : bays ? (
        <>
          <KpiCard label={t('Bays')} labelEn="Bays" value={String(bays.bays)} />
          <KpiCard label={t('Free')} labelEn="Free" value={String(bays.free)} />
          <KpiCard
            label={t('Out of Service')}
            labelEn="Out of Service"
            value={String(bays.blocked)}
            tone={bays.blocked > 0 ? 'attention' : 'default'}
          />
        </>
      ) : null}
      {waiting?.complete ? (
        <KpiCard
          label={t('Unassigned jobs')}
          labelEn="Unassigned jobs"
          value={String(waiting.total)}
          tone={waiting.total > 0 ? 'attention' : 'default'}
          context={waiting.late > 0 ? `${waiting.late} ${t('overdue')}` : t('None overdue')}
        />
      ) : null}
    </KpiGrid>
  )
}

function Hours({ part, whole, label }: { part: number; whole: number; label: string }) {
  return (
    <>
      <span dir="ltr" className="font-mono">{`${clockDuration(part)} / ${clockDuration(whole)}`}</span> {label}
    </>
  )
}

/* ─────────────────────────────────────────────────────────────── the bays */

const OCCUPANCY_LABEL: Record<BayOccupancy, string> = {
  free: 'Free',
  occupied: 'Occupied',
  blocked: 'Out of service',
  unknown: 'Not visible to you',
}
const OCCUPANCY_TONE: Record<BayOccupancy, StatusTone> = {
  occupied: 'done',
  free: 'neutral',
  blocked: 'attention',
  unknown: 'neutral',
}

/** One bay as the board draws it: a car being worked on is a blue card with a
 *  bar of timed against expected work; a car on hold, or a bay out of service,
 *  is dashed; a free bay is plain and names its next booking. */
export function BayCard({
  bay,
  bookingsKnown,
  actions,
}: {
  bay: BayBoardEntry
  /** Whether the reader sees everyone's bookings, so none can be stated. */
  bookingsKnown: boolean
  actions?: ReactNode
}) {
  const { t, rtl, language } = usePreferences()
  const { job } = bay
  const hold = job?.holds[0]
  const stopped = bay.occupancy === 'blocked' || hold !== undefined
  const timed = job !== null && job.workedMinutes !== null
  const over = timed && job.expectedMinutes !== null && job.workedMinutes! > job.expectedMinutes

  return (
    <Card
      dense
      tint={job && !stopped ? 'blue' : undefined}
      data-bay={bay.code}
      className={cn(
        'flex flex-col gap-1.5',
        stopped && 'border-2 border-dashed bg-page',
        job && !stopped && 'border-salis-blue',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 min-w-0 truncate text-[15px] font-bold text-heading">
          {rtl && bay.nameAr ? bay.nameAr : bay.name}
          {/* The margin sits outside the left-to-right run, or it lands on the
              far side of the code in Arabic. */}
          <span className="ms-2 text-xs font-normal text-muted">
            <span dir="ltr" className="font-mono">{bay.code}</span>
          </span>
        </h3>
        {hold ? (
          <StatusChip tone="attention">
            {t(hold === 'parts' ? 'Waiting for parts' : 'Awaiting approval')}
          </StatusChip>
        ) : (
          <StatusChip tone={OCCUPANCY_TONE[bay.occupancy]}>{t(OCCUPANCY_LABEL[bay.occupancy])}</StatusChip>
        )}
      </div>
      {job ? (
        <>
          <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm font-semibold text-heading">
            {job.vehicle ?? '—'}
            {job.code ? <MonoId id={job.code} /> : null}
          </p>
          <p className="m-0 text-xs text-muted">
            {bay.technician?.name ?? t('Unassigned')}
            {job.service ? ` · ${t(job.service)}` : ''}
            {timed ? (
              <>
                {' · '}
                <span dir="ltr" className="font-mono">
                  {clockDuration(job.workedMinutes!)}
                  {job.expectedMinutes !== null ? ` / ${clockDuration(job.expectedMinutes)}` : ''}
                </span>{' '}
                {t('hours worked')}
              </>
            ) : null}
          </p>
          {timed && job.expectedMinutes !== null ? (
            <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-pill bg-border">
              <span
                className={cn('block h-full rounded-pill', over ? 'bg-salis-orange' : 'bg-salis-blue')}
                style={{ width: `${Math.min(100, Math.round((job.workedMinutes! * 100) / job.expectedMinutes))}%` }}
              />
            </span>
          ) : null}
          {over ? (
            <p className="m-0 flex items-center gap-1 text-xs font-semibold text-orange-ink">
              <Icon name="Clock" size={13} />
              {t('Over the expected duration')}
            </p>
          ) : null}
        </>
      ) : bay.occupancy === 'blocked' ? (
        <p className="m-0 text-xs text-muted">{bay.blockedReason ?? t('No reason recorded')}</p>
      ) : null}
      {bay.nextBooking && bay.occupancy !== 'blocked' ? (
        <p className="m-0 text-xs text-muted">
          {t('Next')}: <bdi className="font-mono">{minuteOfDay(bay.nextBooking.startMinute, language)}</bdi>
          {` · ${bay.nextBooking.customer} · ${bay.nextBooking.vehicle}`}
        </p>
      ) : bay.occupancy === 'free' && bookingsKnown ? (
        <p className="m-0 text-xs text-muted">{t('No more bookings here today')}</p>
      ) : null}
      {actions ? <div className="mt-auto flex flex-wrap gap-2 pt-1">{actions}</div> : null}
    </Card>
  )
}

/* ──────────────────────────────────────────────────────── the technicians */

const STATE: Record<NonNullable<TechnicianBoardRow['state']>, { label: string; tone: StatusTone }> = {
  working: { label: 'Working now', tone: 'done' },
  paused: { label: 'Job paused', tone: 'neutral' },
  available: { label: 'Free now', tone: 'progress' },
  on_break: { label: 'On break', tone: 'neutral' },
  on_leave: { label: 'On leave', tone: 'neutral' },
  off: { label: 'Off shift', tone: 'neutral' },
}

/** What to call a technician: what they are doing when the reader may see it,
 *  otherwise what the job cards alone say. Null when the reader may see neither. */
export function technicianStatus(row: TechnicianBoardRow): { label: string; tone: StatusTone } | null {
  if (row.state) return STATE[row.state]
  if (row.bay) return { label: 'In a bay', tone: 'done' }
  if (row.activeJobs === null) return null
  return { label: row.activeJobs > 0 ? 'Has jobs' : 'No active job', tone: 'neutral' }
}

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join('')

export function TechniciansPanel({ rows, read }: { rows: readonly TechnicianBoardRow[] | undefined; read: PanelRead }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col px-4 py-2 sm:px-6">
      <h2 className="mb-2 mt-2.5 font-display text-base font-bold text-heading">
        <Bilingual en="Technicians" inline />
        {rows?.some((row) => row.currentJob) ? (
          <span className="ms-2 text-xs font-normal text-muted">{t('Time on this job')}</span>
        ) : null}
      </h2>
      {read.error ? (
        <ErrorState description={read.error.message} onRetry={read.retry} />
      ) : read.isLoading || !rows ? (
        <Loading label="Loading technicians..." />
      ) : rows.length === 0 ? (
        <EmptyState icon="Users" title={t('No technicians yet')} description={t('Technicians added to this workshop appear here.')} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => <TechnicianLine key={row.id} row={row} />)}
        </ul>
      )}
    </Card>
  )
}

function TechnicianLine({ row }: { row: TechnicianBoardRow }) {
  const { t } = usePreferences()
  const status = technicianStatus(row)
  const job = row.currentJob ?? (row.bay ? { code: row.bay.jobCode, vehicle: row.bay.vehicle } : null)
  return (
    <li className="border-0 border-t border-solid border-border">
      <Link
        to={`/technician-management?tech=${encodeURIComponent(row.id)}`}
        className="flex min-h-[64px] items-center gap-3 py-1.5 text-body no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
            status?.tone === 'done' ? 'bg-salis-blue text-white' : 'bg-chip text-heading',
          )}
        >
          {initials(row.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-heading">{row.name}</span>
            {status ? <StatusChip tone={status.tone}>{t(status.label)}</StatusChip> : null}
          </span>
          <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
            <span>{row.specialty ? t(row.specialty) : t('Technician')}</span>
            {job ? (
              <>
                {/* Each dot stays with what follows it when the line wraps. */}
                <span className="whitespace-nowrap">· <MonoId id={job.code} /></span>
                {job.vehicle ? <span>· {job.vehicle}</span> : null}
              </>
            ) : null}
          </span>
          {row.needsCorrection ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-orange-ink">
              <Icon name="AlertTriangle" size={13} />
              {t('The last shift has no clock-out')}
            </span>
          ) : null}
        </span>
        {row.currentJob || row.efficiencyBps !== null ? (
          <span className="flex shrink-0 flex-col items-end gap-0.5">
            {row.currentJob ? (
              <span className="text-sm font-semibold text-heading">
                <span className="sr-only">{t('Time on this job')} </span>
                <span dir="ltr" className="font-mono">{clockDuration(row.currentJob.workedMinutes)}</span>
              </span>
            ) : null}
            {row.efficiencyBps !== null ? (
              <span className="text-xs text-muted">
                {t('Efficiency')} <span dir="ltr" className="font-mono">{percent(row.efficiencyBps)}</span>
              </span>
            ) : null}
          </span>
        ) : null}
      </Link>
    </li>
  )
}

/* ──────────────────────────────────────────────────────── the waiting jobs */

/** Jobs on the floor with no technician. Assigning is the job card's own
 *  `AssignTechnicianControl`, opened for one job at a time, so the role gate,
 *  the duration advice and the server's refusals are the ones the job card
 *  already has. The list beside each name says what that technician is doing. */
export function UnassignedQueue({
  waiting,
  read,
  technicians,
}: {
  waiting: UnassignedJobs | undefined
  read: PanelRead
  technicians: readonly TechnicianBoardRow[]
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const [open, setOpen] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const statusOf = (id: string) => {
    const row = technicians.find((technician) => technician.id === id)
    const status = row ? technicianStatus(row) : null
    return status ? t(status.label) : undefined
  }

  return (
    <Card className="flex flex-col px-4 py-2 sm:px-5">
      <h2 className="mb-1 mt-2.5 font-display text-base font-bold text-heading">
        <Bilingual en="Unassigned" inline />
        {waiting?.complete ? (
          <span className="ms-2 inline-block font-mono text-label font-normal text-muted">{waiting.total}</span>
        ) : null}
      </h2>
      {done ? (
        <p role="status" className="m-0 flex items-center gap-1.5 py-2 text-[13px] font-semibold text-blue-ink">
          <Icon name="CheckCircle" size={14} />
          {done}
        </p>
      ) : null}
      {read.error ? (
        <ErrorState description={read.error.message} onRetry={read.retry} />
      ) : read.isLoading || !waiting ? (
        <Loading label="Loading job cards..." />
      ) : !waiting.complete ? (
        <div className="py-3">
          <AbsentNote>{t('You see only the job cards assigned to you, so jobs with no technician are not listed here.')}</AbsentNote>
        </div>
      ) : waiting.jobs.length === 0 ? (
        <EmptyState icon="CheckCircle" title={t('Every job has a technician')} description={t('Jobs waiting for a technician appear here.')} />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {waiting.jobs.map((job) => (
            <li key={job.id} className="flex flex-col gap-2.5 border-0 border-t border-solid border-border py-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold text-heading">{job.customer ?? '—'}</span>
                  <span className="text-xs text-muted">
                    {[job.vehicle, job.service ? t(job.service) : null].filter(Boolean).join(' · ')}
                    {job.expectedMinutes !== null ? ` · ${ageLabel(job.expectedMinutes, t)}` : ''}
                  </span>
                  <JobTimes job={job} />
                  <MonoId id={job.code} />
                </span>
                <JobWait job={job} />
              </div>
              {can('jobcards', 'e') ? (
                open === job.id ? (
                  <AssignTechnicianControl
                    job={{ _id: job.id, id: job.code, expectedMinutes: job.expectedMinutes, assignedTechId: null }}
                    statusOf={statusOf}
                    onAssigned={(name) => {
                      setDone(`${job.customer ?? job.code} · ${t('Offered to')} ${name}`)
                      setOpen(null)
                      void client.invalidateQueries({ queryKey: ['workshop-ops'] })
                    }}
                  />
                ) : (
                  <Button
                    variant="secondary"
                    aria-label={`${t('Assign technician')} · ${job.code}`}
                    onClick={() => { setDone(null); setOpen(job.id) }}
                  >
                    <Icon name="UserPlus" size={16} />
                    {t('Assign technician')}
                  </Button>
                )
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {waiting?.complete && waiting.total > waiting.jobs.length ? (
        <p className="m-0 border-0 border-t border-solid border-border py-3 text-xs text-muted">
          {`${t('Showing the most urgent')} ${waiting.jobs.length} ${t('of')} ${waiting.total}`}
        </p>
      ) : null}
    </Card>
  )
}

/** The booked start and the promised time, whichever the job has. */
function JobTimes({ job }: { job: UnassignedJobs['jobs'][number] }) {
  const { t, language } = usePreferences()
  const times = [
    ['Booked for', job.bookedStartAt],
    ['Promised for', job.promisedAt],
  ].filter((entry): entry is [string, string] => entry[1] !== null)
  if (times.length === 0) return null
  return (
    <span className="flex flex-col text-xs text-muted">
      {times.map(([label, at]) => (
        <span key={label}>
          {t(label)} <bdi>{formatDate(at, language, DATE_TIME)}</bdi>
        </span>
      ))}
    </span>
  )
}

/** Late in orange with an icon and the word; otherwise how long it has waited. */
function JobWait({ job }: { job: UnassignedJobs['jobs'][number] }) {
  const { t } = usePreferences()
  if (job.lateMinutes !== null) {
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-orange-ink">
        <Icon name="Clock" size={13} />
        {`${t('Overdue by')} ${ageLabel(job.lateMinutes, t)}`}
      </span>
    )
  }
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(job.waitingSince)) / 60_000))
  return <span className="text-xs font-semibold text-muted">{`${t('Waiting for')} ${ageLabel(minutes, t)}`}</span>
}
