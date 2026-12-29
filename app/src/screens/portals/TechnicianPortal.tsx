import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { MobileCard, MobileCardHeader, MobileCardRow, MobileList } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Icon } from '@/components/ui/Icon'
import { ServiceBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading, Skeleton } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useWholeCollection } from '@/data/useCollection'
import type { TimeClockEntryRow } from '@/data/repository'
import { isTimedJob, useRunningTimer } from '@/data/running-timer'
import { railIndexFor, railLabelFor, type JobRow } from '@/screens/workshop/stages'
import { StageBadge } from '@/screens/workshop/StageBadge'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { detailRoute, isDone, isInProgress, isStillOpen, todayIso, type AppointmentRow } from './portal-data'
import { assignedFigure, useTechnicianJobSummary } from './technician/technician-job-summary'

/** The technician's home — their jobs, today's schedule, and where each job
 *  stands. `TechnicianPortal.dc.html` is the source; the stat that design fills
 *  with an invented "6.5h logged" is replaced by today's appointment count,
 *  because no time-clock collection exists yet and a number nothing recorded is
 *  a number this product does not print.
 *
 *  The job list arrives already scoped: the technician role reads `own`, so the
 *  server returns the jobs assigned to *their* technician row and nothing else
 *  (F-015's corrected semantics). This screen never re-filters by identity —
 *  the API's answer is the answer, and staff roles holding `portaltech: v` see
 *  the branch's board through the same screen.
 *
 *  Phone: the same board in one column — the queue and today's schedule as
 *  cards, and the current job's «Open Job» in the action bar at the foot of
 *  the screen rather than inside its card. */
export function TechnicianPortal() {
  const { t } = usePreferences()
  const { userName, roleLabel, can } = useSession()
  const isMobile = useIsMobile()

  /* The technician's whole queue, not the API's default page of 25 rows. The
   * header counts are the technician's own counts — assigned, in progress,
   * completed — and a job past row 25 was on the server and missing from
   * them, so a technician with a busy week was told they had fewer jobs than
   * they did. `useWholeCollection` reads the pages until one comes back
   * short, so the counts and the queue are the same set. */
  const jobs = useWholeCollection('jobs')
  /* The QC inspector holds `portaltech` but not `appointments`, so for them the
   * read would only ever 403 and paint an error over a working portal. Asked
   * only of a role that may read it; otherwise the schedule is left out. */
  const mayReadSchedule = can('appointments', 'v')
  const appointments = useWholeCollection('appointments', undefined, { enabled: mayReadSchedule })
  /* The shift chip's truth: this technician's own punches, newest first. The
   *  live build reads them through the same collection the attendance screen
   *  does; a build with no API holds no punches (the fixture stays empty by
   *  design — a punch is stamped by the server's clock), so the chip says
   *  "Not on shift" rather than pretending. Until the collection answers,
   *  nothing is claimed at all. */
  const punches = useCollection('timeClockEntries', { sort: 'clockInAt:desc', pageSize: 10 })
  const entries = (punches.data ?? []) as readonly TimeClockEntryRow[]
  const openPunch = entries.find((entry) => entry.clockOutAt === null && entry.status !== 'voided')

  const summary = useTechnicianJobSummary()
  const rows = (jobs.data ?? []) as readonly JobRow[]
  const active = rows.filter(isStillOpen)
  /* The job being timed is the current one, whatever stage it has moved to. */
  const timedEntry = useRunningTimer().data?.entry
  const current = rows.find((row) => isTimedJob(timedEntry, row)) ?? rows.find(isInProgress) ?? active[0]
  const queue = active.filter((row) => row !== current)

  const today = todayIso()
  const schedule = ((appointments.data ?? []) as readonly AppointmentRow[]).filter(
    (row) => !row.scheduledDate || row.scheduledDate === today
  )

  /* "Assigned" is the server's figure (4.3.1): the job cards assigned to this
   * technician that are still open, counted in SQL over every row the
   * technician may see. The two beside it are this board's own: the cards in
   * progress and the cards it has finished. */
  const stats = [
    { label: 'Assigned', value: assignedFigure(summary) },
    { label: 'In Progress', value: rows.filter(isInProgress).length },
    { label: 'Completed', value: rows.filter(isDone).length },
    ...(mayReadSchedule ? [{ label: 'Today', value: schedule.length }] : []),
  ] as const

  return (
    <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-4">
      {/* Gradient hero — greeting, role, today's numbers. */}
      <section
        aria-label={t('Technician Portal')}
        className="flex flex-col gap-3.5 rounded-2xl bg-salis-gradient p-4 text-white shadow-[0_8px_24px_rgba(10,94,215,.25)]"
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/20 text-base font-extrabold"
            >
              {userName.trim()[0] ?? '?'}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold leading-tight">
                {t('Welcome')}, {userName}
              </p>
              <p className="text-xs leading-tight opacity-80">{roleLabel}</p>
            </div>
          </div>
          {/* The shift state, as a link: it both says where the technician
           *  stands and lands on the one screen that can change it. Rendered
           *  only once the punches have answered — a chip that guessed while
           *  the collection was in flight would claim a shift it had not
           *  read. */}
          {punches.isLoading ? null : (
            <Link
              to="/technician-portal-time-clock"
              className="flex flex-shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white no-underline transition-colors hover:bg-white/25 hover:no-underline"
            >
              <Icon name="Clock" size={12} aria-hidden />
              {t(openPunch ? (openPunch.status === 'on_break' ? 'On break' : 'On shift') : 'Not on shift')}
            </Link>
          )}
        </div>
        <dl className={mayReadSchedule ? 'grid grid-cols-2 gap-2 sm:grid-cols-4' : 'grid grid-cols-3 gap-2'}>
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-[10px] bg-white/10 p-2.5 text-center">
              <dd className="font-display text-xl font-black leading-none" dir="ltr">
                {/* A skeleton numeral, not an ellipsis: the tile's number is
                 *  still arriving and '…' is a character a screen reader
                 *  announces and a reader parses as data. The block mirrors
                 *  the numeral's shape so the tile does not jump when it
                 *  lands. */}
                {jobs.isLoading || appointments.isLoading || summary.loading ? (
                  <Skeleton className="mx-auto h-6 w-10" />
                ) : (
                  stat.value
                )}
              </dd>
              <dt className="mt-1 text-[10px] leading-tight opacity-80">{t(stat.label)}</dt>
            </div>
          ))}
        </dl>
      </section>

      {jobs.isLoading ? (
        <Loading label={t('Loading your jobs...')} />
      ) : jobs.isError ? (
        <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      ) : rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="Wrench"
            title={t('No jobs assigned to you')}
            description={t('Jobs appear here as soon as the workshop assigns one to you.')}
          />
        </Card>
      ) : (
        <>
          {current ? <CurrentJobCard job={current} isMobile={isMobile} /> : null}

          {queue.length > 0 ? (
            <>
              <h2 className="font-display text-[13px] font-bold text-heading">{t('Up Next')}</h2>
              {/* The queue is a wide row on a desktop and a card on a phone:
                  the same jobs, the same stage, the same destination. */}
              {isMobile ? (
                <MobileList>
                  {queue.map((job) => (
                    <MobileCard key={job.id}>
                      <Link
                        to={detailRoute(job.id)}
                        className="flex flex-col gap-2 no-underline hover:no-underline"
                      >
                        <MobileCardHeader
                          leading={
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-[13px] font-semibold text-heading">
                                {job.cust}
                              </span>
                              <span className="truncate font-mono text-[11px] text-muted" dir="ltr">
                                {job.id}
                              </span>
                            </div>
                          }
                          trailing={<ServiceBadge value={job.svc} label={t(serviceLabel(job.svc))} />}
                        />
                        <MobileCardRow label="Vehicle">{job.veh}</MobileCardRow>
                        <span className="self-start">
                          <StageBadge job={job} />
                        </span>
                        <span
                          role="img"
                          aria-label={`${t('Stage')}: ${t(railLabelFor(job.stage))}`}
                          className="flex items-center gap-1"
                        >
                          {WORKSHOP_STAGES.map((_, index) => (
                            <span
                              key={index}
                              aria-hidden
                              className={
                                'h-1.5 w-1.5 rounded-full ' +
                                (index < railIndexFor(job.stage)
                                  ? 'bg-salis-blue/50'
                                  : index === railIndexFor(job.stage)
                                    ? 'bg-salis-blue'
                                    : 'bg-border-strong')
                              }
                            />
                          ))}
                        </span>
                      </Link>
                    </MobileCard>
                  ))}
                </MobileList>
              ) : (
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {queue.map((job) => (
                  <li key={job.id}>
                    <Link
                      to={detailRoute(job.id)}
                      className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3.5 no-underline transition-colors hover:border-salis-blue hover:no-underline"
                    >
                      <span className="flex flex-shrink-0 rounded-lg bg-salis-blue/[.08] p-1.5 text-salis-blue">
                        <Icon name="Wrench" size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-heading">
                          {job.cust}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {job.veh}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span className="font-mono text-[11px] font-semibold text-heading" dir="ltr">
                          {job.id}
                        </span>
                        <ServiceBadge value={job.svc} label={t(serviceLabel(job.svc))} />
                        <StageBadge job={job} />
                        {/* The stage as dots — the board's at-a-glance answer
                         *  to "where is this one". One image per row, its
                         *  accessible name the stage itself, so a reader gets
                         *  the same fact the dots draw. */}
                        <span
                          role="img"
                          aria-label={`${t('Stage')}: ${t(railLabelFor(job.stage))}`}
                          className="flex items-center gap-1"
                        >
                          {WORKSHOP_STAGES.map((_, index) => (
                            <span
                              key={index}
                              aria-hidden
                              className={
                                'h-1.5 w-1.5 rounded-full ' +
                                (index < railIndexFor(job.stage)
                                  ? 'bg-salis-blue/50'
                                  : index === railIndexFor(job.stage)
                                    ? 'bg-salis-blue'
                                    : 'bg-border-strong')
                              }
                            />
                          ))}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              )}
            </>
          ) : null}
        </>
      )}

      {mayReadSchedule ? (
        <>
          {/* Today's board: a wide row on a desktop, a card on a phone. */}
          <h2 className="font-display text-[13px] font-bold text-heading">{t("Today's Schedule")}</h2>
          {appointments.isLoading ? (
            <Loading inline label="Loading schedule..." />
          ) : appointments.isError ? (
            <ErrorState
              description={appointments.error?.message}
              onRetry={() => void appointments.refetch()}
            />
          ) : schedule.length === 0 ? (
            <Card className="p-5">
              <EmptyState
                icon="Calendar"
                title={t('Nothing scheduled today')}
                description={t('Appointments for your bay appear here.')}
              />
            </Card>
          ) : isMobile ? (
            <MobileList>
              {schedule.map((slot, index) => (
                <MobileCard key={slot._id ?? `${t(slot.time)}-${index}`}>
                  <MobileCardHeader
                    title={slot.svc}
                    trailing={
                      <span className="flex flex-col items-end">
                        <span className="font-mono text-[11px] font-semibold text-heading" dir="ltr">
                          {t(slot.time)}
                        </span>
                        <span className="block text-[10px] text-muted" dir="ltr">
                          {slot.mins} {t('min')}
                        </span>
                      </span>
                    }
                  />
                  <MobileCardRow label="Vehicle">{slot.veh}</MobileCardRow>
                  <MobileCardRow label="Bay">{t(slot.bay)}</MobileCardRow>
                </MobileCard>
              ))}
            </MobileList>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {schedule.map((slot, index) => (
                <li
                  key={slot._id ?? `${t(slot.time)}-${index}`}
                  className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3"
                >
                  <span className="flex flex-shrink-0 rounded-lg bg-tint-bright p-1.5 text-salis-bright-ink">
                    <Icon name="Clock" size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-heading">
                    {t(slot.svc)}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {slot.veh} · {t(slot.bay)}
                  </span>
                </span>
                <span className="text-end">
                  <span className="font-mono text-[11px] font-semibold text-heading" dir="ltr">
                    {t(slot.time)}
                  </span>
                  <span className="block text-[10px] text-muted" dir="ltr">
                    {slot.mins} {t('min')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        </>
      ) : null}

      {/* The screen's one primary action, on a phone in the action bar at the
          foot of the screen rather than inside the card — a thumb reaches the
          bottom of a phone, not the middle of a card. */}
      {isMobile && current ? (
        <BottomActionBar>
          <Link
            to={detailRoute(current.id)}
            className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-md bg-salis-orange px-6 font-ui text-[15px] font-semibold text-on-orange no-underline hover:no-underline"
          >
            <Icon name="ClipboardCheck" size={15} />
            {t('Open Job')}
          </Link>
        </BottomActionBar>
      ) : null}
    </div>
  )
}

/** The job in the technician's hands right now — bordered blue as the design
 *  draws it, with the stage rail position as its progress. */
function CurrentJobCard({ job, isMobile }: { job: JobRow; isMobile: boolean }) {
  const { t } = usePreferences()
  const reached = railIndexFor(job.stage)
  const total = WORKSHOP_STAGES.length
  const pct = Math.round(((reached + 1) / total) * 100)

  return (
    <Card className="flex flex-col gap-3 border-[1.5px] border-salis-blue p-4 shadow-[0_4px_16px_var(--tint-blue)]">
      <div className="flex items-center gap-2">
        <span className="flex rounded-lg bg-salis-gradient p-1.5 text-white">
          <Icon name="Wrench" size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-heading">{t('Current Job')}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-muted" dir="ltr">
            {job.id}
          </p>
        </div>
        <StageBadge job={job} />
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className="text-[10px] text-muted">{t('Customer')}</dt>
          <dd className="mt-0.5 text-[13px] font-semibold text-heading">{job.cust}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted">{t('Vehicle')}</dt>
          <dd className="mt-0.5 text-[13px] text-body">{job.veh}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted">
            {t('Stage')}: {t(railLabelFor(job.stage))}
          </span>
          <span className="font-mono font-bold text-salis-blue" dir="ltr">
            {reached + 1}/{total}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('Stage')}
          className="h-1.5 rounded-full bg-inset"
        >
          <div className="h-full rounded-full bg-salis-gradient" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* The two things a technician does mid-job without leaving the board:
       *  ask parts for it, and attach a photo to it. Secondary to Open Job,
       *  which stays the primary action — the parts request is a detour and
       *  the photo belongs to the job's own evidence. */}
      <div className={isMobile ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-2'}>
        <Link
          to={`/technician-portal-parts?job=${encodeURIComponent(job.id)}`}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card font-action text-[12px] font-semibold text-heading no-underline transition-colors hover:border-salis-blue hover:no-underline"
        >
          <Icon name="Package" size={13} />
          {t('Request parts')}
        </Link>
        <Link
          to={detailRoute(job.id)}
          className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card font-action text-[12px] font-semibold text-heading no-underline transition-colors hover:border-salis-blue hover:no-underline"
        >
          <Icon name="Camera" size={13} />
          {t('Add photo')}
        </Link>
      </div>

      {/* On a phone the primary sits in the action bar at the foot of the
          screen instead — see the bar the screen renders below the board. */}
      {isMobile ? null : (
        <Link
          to={detailRoute(job.id)}
          className="flex h-11 items-center justify-center gap-2 rounded-lg bg-salis-gradient font-action text-[13px] font-semibold text-white no-underline shadow-[0_4px_12px_rgba(10,94,215,.25)] transition-transform hover:-translate-y-px hover:no-underline"
        >
          <Icon name="ClipboardCheck" size={15} />
          {t('Open Job')}
        </Link>
      )}
    </Card>
  )
}

function serviceLabel(value: string): string {
  return value.replace(/_/g, ' ')
}

export type { JobRow }
