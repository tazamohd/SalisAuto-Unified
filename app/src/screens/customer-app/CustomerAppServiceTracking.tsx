// Design: project/workshop-flow/CustomerJob.dc.html
import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Fragment, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { AppActionBar, AppListRow } from '@/components/shell/CustomerAppShell'
import { Avatar } from '@/components/ui/Avatar'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading, Skeleton } from '@/components/ui/States'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { customerWorkApi, type CustomerWorkItem, type CustomerWorkTracking } from '@/data/repository'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { useWholeCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { dateLocale, formatKm } from '@/lib/format'
import { DEFAULT_WORKSHOP_TIME_ZONE, workshopDayOf } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isDone, isInProgress } from '@/screens/portals/portal-data'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { AppScreenTitle, failureText } from './bits'
import { cardAwaitingApproval, useCustomerWork, useOpenApproval } from './work'

/** `CustomerJob.dc.html` — one job, followed by the person whose car it is.
 *
 *  The jobs collection says which cars are in the workshop (the server's row
 *  scope, so they are already the customer's own). Everything drawn around the
 *  stages — their times, the released photos, the bay, the advisor, the item
 *  waiting for an answer — is `GET /customer-app/work/:id`, which returns only
 *  what the workshop has released. A build with no API has no such record, so
 *  it draws the stages alone. */

const PHOTOS_SHOWN = 4
const ITEMS_SHOWN = 2
/** Positions on the six-stage rail. */
const CHECK_IN = 0
const INSPECTION = 1
const ESTIMATE = 2
const REPAIR = 3
const QUALITY_CHECK = 4
const PICKUP = 5

/** A job the customer can still follow: a car that is ready but not yet
 *  collected counts, which the status alone calls finished. */
function isOpen(job: JobRow): boolean {
  return job.stage ? job.stage !== 'closed' && job.st !== 'cancelled' : !isDone(job)
}

/** An instant on the workshop's clock: the time today, the date with it on any
 *  other day. */
function useWhen(): (instant: string) => string {
  const { language } = usePreferences()
  return (instant) => {
    const date = new Date(instant)
    const timeZone = DEFAULT_WORKSHOP_TIME_ZONE
    const today = workshopDayOf(date, timeZone) === workshopDayOf(new Date(), timeZone)
    return new Intl.DateTimeFormat(dateLocale(language), {
      ...(today ? {} : { day: 'numeric', month: 'short' }),
      hour: 'numeric',
      minute: '2-digit',
      timeZone,
    }).format(date)
  }
}

function useName(): (named: { ar: string | null | undefined; en: string }) => string {
  const { language, t } = usePreferences()
  return ({ ar, en }) => (language === 'ar' && ar ? ar : t(en))
}

export function CustomerAppServiceTracking() {
  return (
    <CustomerOwnPortal>
      <CustomerAppServiceTrackingRecords />
    </CustomerOwnPortal>
  )
}

function CustomerAppServiceTrackingRecords() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const jobs = useWholeCollection('jobs')
  const work = useCustomerWork()

  const rows = (jobs.data ?? []) as readonly JobRow[]
  const open = rows.filter(isOpen)
  const job = rows.find((row) => row.id === params.get('job')) ?? open.find(isInProgress) ?? open[0]
  const others = open.filter((row) => row !== job)

  const recordId = job?._id
  const tracking = useQuery({
    queryKey: ['customer-app', 'work', recordId],
    queryFn: () => customerWorkApi!.track(recordId!),
    enabled: customerWorkApi !== null && recordId !== undefined,
  })
  /* The approval belongs to this job, not to any job: matched on the card's
   * code, which is the job card number the jobs collection shows as `id`. */
  const waiting = cardAwaitingApproval(work.data?.cards.filter((card) => card.code === job?.id))
  const approval = useOpenApproval(waiting)

  if (!job) {
    return (
      <>
        <AppScreenTitle back="/customer-app/home" title={t('Service Tracking')} />
        {jobs.isLoading ? (
          <Loading label="Loading..." />
        ) : jobs.isError ? (
          <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
        ) : (
          <EmptyState
            icon="Radio"
            title={t('No active service')}
            description={t('A job in progress on one of your vehicles appears here.')}
          />
        )}
      </>
    )
  }

  const record = tracking.data
  const stage = record?.stage ?? job.stage
  const reached = railIndexFor(stage)

  return (
    <>
      <AppScreenTitle
        back="/customer-app/home"
        title={t('Service Tracking')}
        caption={
          <span dir="ltr" translate="no" className="font-mono text-xs text-on-navy-muted">
            {job.id}
          </span>
        }
      />

      <CarCard job={job} record={record} ready={reached === PICKUP} />

      {tracking.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-xs text-orange-ink">
          <span>{failureText(tracking.error, t) ?? t('The details of this job could not be read.')}</span>
          <Button variant="secondary" size="md" onClick={() => void tracking.refetch()}>
            {t('Retry')}
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="tracking-progress" className="flex flex-col gap-1 rounded-lg border border-border bg-card px-4 pb-2 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="tracking-progress" className="m-0 text-[15px] font-bold text-heading">
            <Bilingual en="Progress" inline />
          </h2>
          <p className="m-0 text-xs text-muted">
            <span dir="ltr" className="font-mono">
              {stage === 'closed' ? WORKSHOP_STAGES.length : reached} / {WORKSHOP_STAGES.length}
            </span>{' '}
            <span>{t('stages complete')}</span>
          </p>
        </div>
        <Timeline job={job} record={record} stage={stage} waiting={waiting !== undefined} />
      </section>

      {record ? <WorkshopContact record={record} /> : tracking.isLoading ? <ContactPlaceholder /> : null}

      {others.length > 0 ? (
        <section aria-labelledby="tracking-others" className="flex flex-col gap-2">
          <h2 id="tracking-others" className="m-0 text-xs font-semibold text-muted">
            {t('Your other cars in the workshop')}
          </h2>
          {others.map((row) => (
            <AppListRow
              key={row._id ?? row.id}
              className="rounded-lg"
              icon="Car"
              title={row.veh}
              subtitle={
                <span dir="ltr" className="font-mono">
                  {row.id}
                </span>
              }
              onClick={() => navigate(`/customer-app/service-tracking?job=${encodeURIComponent(row.id)}`)}
            />
          ))}
        </section>
      ) : null}

      {waiting ? (
        <AppActionBar>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {approval.isError ? (
              <p role="alert" className="m-0 text-xs text-orange-ink">
                {failureText(approval.error, t) ?? t('The approval page could not be opened.')}
              </p>
            ) : null}
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => approval.mutate()}
              loading={approval.isPending}
            >
              {reached > ESTIMATE ? t('Review the added item') : t('Review and approve')}
            </Button>
          </div>
        </AppActionBar>
      ) : null}
    </>
  )
}

/** The car, where it stands, and when it should be ready. */
function CarCard({ job, record, ready }: { job: JobRow; record: CustomerWorkTracking | undefined; ready: boolean }) {
  const { t } = usePreferences()
  const when = useWhen()
  const name = useName()
  const plate = record?.plate ?? job.plate
  const places = [record?.branch, record?.bay].filter((place) => place != null)
  const expected = expectedReady(job, record)
  const at = ready ? null : expected.at
  return (
    <section
      aria-labelledby="tracking-car"
      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3.5"
    >
      <div className="min-w-0">
        <h2 id="tracking-car" className="m-0 font-ui text-[15px] font-semibold leading-5 text-body">
          {job.veh}
        </h2>
        <p className="m-0 text-xs text-muted">
          {plate ? (
            <span dir="ltr" translate="no" className="font-mono">
              {plate}
            </span>
          ) : null}
          {places.map((place, index) => (
            <Fragment key={index}>
              {index > 0 || plate ? ' · ' : null}
              {name({ ar: place.nameAr, en: place.name })}
            </Fragment>
          ))}
        </p>
      </div>
      <div className="flex-shrink-0 text-end">
        <p className="m-0 text-[11px] text-muted">{at ? t('Ready around') : t('Expected ready')}</p>
        <p className="m-0 text-lg font-bold text-body">
          {ready ? t('Ready') : expected.paused ? t('Paused') : at ? when(at) : '—'}
        </p>
      </div>
    </section>
  )
}

/** The job timer's live estimate first; with none, the time the customer was
 *  told. A paused job has neither, because the promise no longer holds. */
function expectedReady(job: JobRow, record: CustomerWorkTracking | undefined): { at: string | null; paused: boolean } {
  const { etaAt, etaPaused, promisedAt } = record ?? job
  return { at: etaPaused ? null : (etaAt ?? promisedAt ?? null), paused: etaPaused ?? false }
}

type StepState = 'done' | 'wait' | 'now' | 'todo'

const DOT: Readonly<Record<StepState, string>> = {
  done: 'border-salis-blue bg-salis-blue text-white',
  wait: 'border-salis-orange bg-salis-orange text-on-orange',
  now: 'border-salis-blue bg-card text-blue-ink',
  todo: 'border-border bg-card text-muted',
}

const LABEL: Readonly<Record<StepState, string>> = {
  done: 'text-body',
  wait: 'text-orange-ink',
  now: 'text-blue-ink',
  todo: 'text-muted',
}

const STATE_NAME: Readonly<Record<StepState, string>> = {
  done: 'Done',
  wait: 'Awaiting your approval',
  now: 'In progress',
  todo: 'Pending',
}

interface Step {
  key: string
  state: StepState
  current: boolean
  label: string
  time: string | null
  note?: ReactNode
  photos?: CustomerWorkTracking['inspection']['photos']
}

/** The board's timeline: a finished stage is a blue tick, the one waiting on
 *  the customer an orange exclamation, the one under way a blue ring. */
function Timeline({
  job,
  record,
  stage,
  waiting,
}: {
  job: JobRow
  record: CustomerWorkTracking | undefined
  stage: string | undefined
  waiting: boolean
}) {
  const { t } = usePreferences()
  const steps = useSteps(job, record, stage, waiting)
  return (
    <ol aria-label={t('Progress')} className="m-0 flex list-none flex-col p-0">
      {steps.map((step, index) => (
        <li key={step.key} aria-current={step.current ? 'step' : undefined} className="flex gap-3">
          <div aria-hidden="true" className="flex w-6 flex-shrink-0 flex-col items-center pt-3">
            <span
              className={cn(
                'box-border flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 text-xs font-bold',
                DOT[step.state]
              )}
            >
              {step.state === 'done' ? <Icon name="Check" size={12} strokeWidth={3} /> : step.state === 'wait' ? '!' : null}
            </span>
            {index < steps.length - 1 ? (
              <span className={cn('min-h-4 w-0.5 flex-1', step.state === 'done' ? 'bg-salis-blue' : 'bg-border')} />
            ) : null}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className={cn('text-sm font-semibold', LABEL[step.state])}>
                {step.label}
                <span className="sr-only">
                  {' — '}
                  <span>{t(STATE_NAME[step.state])}</span>
                </span>
              </span>
              {step.time ? <span className="flex-shrink-0 whitespace-nowrap text-xs text-muted">{step.time}</span> : null}
            </div>
            {step.note ? <div className="text-xs text-muted">{step.note}</div> : null}
            {step.photos && step.photos.length > 0 ? <PhotoStrip photos={step.photos} jobCode={job.id} /> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}

function useSteps(
  job: JobRow,
  record: CustomerWorkTracking | undefined,
  stage: string | undefined,
  waiting: boolean
): Step[] {
  const { t } = usePreferences()
  const when = useWhen()
  const reached = railIndexFor(stage)
  const expected = expectedReady(job, record)

  const steps = WORKSHOP_STAGES.map((name, index): Step => {
    const current = index === reached && stage !== 'closed'
    const state: StepState =
      index < reached || stage === 'closed' ? 'done' : !current ? 'todo' : waiting && index === ESTIMATE ? 'wait' : 'now'
    const visit = record?.stages.find((entry) => railIndexFor(entry.stage) === index)
    const time =
      state === 'done'
        ? visit?.finishedAt && when(visit.finishedAt)
        : state === 'wait'
          ? record?.waiting && when(record.waiting.sentAt)
          : state === 'now'
            ? index === PICKUP && visit?.startedAt
              ? when(visit.startedAt)
              : t('Now')
            : index === PICKUP && expected.at
              ? `~${when(expected.at)}`
              : '—'
    return {
      key: name,
      state,
      current,
      label: t(stepLabel(index, state, record)),
      time: time || null,
      note: <StepNote index={index} state={state} job={job} record={record} />,
      photos: index === INSPECTION ? record?.inspection.photos : undefined,
    }
  })

  /* Work found after the first estimate was agreed waits beside the stage
   * that is under way, as the board draws it. */
  if (waiting && reached > ESTIMATE) {
    steps.splice(reached, 0, {
      key: 'added-item',
      state: 'wait',
      current: false,
      label: t('Added item needs your approval'),
      time: record?.waiting ? when(record.waiting.sentAt) : null,
      note: <WaitingItem record={record} />,
    })
  }
  return steps
}

function stepLabel(index: number, state: StepState, record: CustomerWorkTracking | undefined): string {
  switch (index) {
    case CHECK_IN:
      return state === 'done' ? 'Checked in' : 'Check-in'
    case INSPECTION:
      return 'Multi-point check'
    case ESTIMATE:
      if (state === 'wait') return 'Needs your approval'
      return state === 'done' && record?.approved ? 'Estimate approval' : 'Estimate'
    case REPAIR:
      return state === 'now' ? 'Repair in progress' : 'Repair'
    case QUALITY_CHECK:
      return 'Quality Check'
    default:
      return 'Ready for pickup'
  }
}

/** What the workshop recorded under a stage. Nothing recorded, nothing said. */
function StepNote({
  index,
  state,
  job,
  record,
}: {
  index: number
  state: StepState
  job: JobRow
  record: CustomerWorkTracking | undefined
}) {
  const { t } = usePreferences()
  if (index === CHECK_IN) return <CheckInNote job={job} record={record} />
  if (index === INSPECTION && record && state !== 'todo') return <InspectionNote inspection={record.inspection} />
  if (index === ESTIMATE && state === 'wait') return <WaitingItem record={record} />
  if (index === ESTIMATE && record?.approved) {
    return (
      <>
        <Money halalas={record.approved.totalHalalas} /> {t('VAT included')}
      </>
    )
  }
  if (index === REPAIR && record) return <RepairNote record={record} started={state !== 'todo'} />
  if (index === QUALITY_CHECK && state === 'todo') return <>{t('A final check before the car is handed back')}</>
  if (index === PICKUP) {
    if (state === 'todo') return <>{t('We send you a notification here when it is ready')}</>
    if (state === 'now') {
      return (
        <Link to="/customer-app/orders" className="inline-flex min-h-11 items-center font-semibold text-link">
          {t('See the pickup code and invoice')}
        </Link>
      )
    }
  }
  return null
}

function CheckInNote({ job, record }: { job: JobRow; record: CustomerWorkTracking | undefined }) {
  const { t } = usePreferences()
  const odometerKm = record ? record.checkIn.odometerKm : job.odometerKm
  const fuelEighths = record ? record.checkIn.fuelEighths : job.fuelEighths
  return (
    <>
      {odometerKm != null ? <span>{formatKm(odometerKm, t('km'))}</span> : null}
      {odometerKm != null && fuelEighths != null ? ' · ' : null}
      {fuelEighths != null ? (
        <span>
          {t('Fuel')} <span dir="ltr">{fuelEighths}/8</span>
        </span>
      ) : null}
    </>
  )
}

/** Counts of what was released, never a verdict on the car: a finding still
 *  with the workshop is not here, so "nothing critical" cannot be said. */
function InspectionNote({ inspection }: { inspection: CustomerWorkTracking['inspection'] }) {
  const { t } = usePreferences()
  const counts = [
    { label: 'Photos', count: inspection.photos.length },
    { label: 'Findings', count: inspection.releasedFindings },
    { label: 'Urgent', count: inspection.criticalFindings },
  ].filter(({ count }) => count > 0)
  return <>{counts.map(({ label, count }) => `${t(label)}: ${count}`).join(' · ')}</>
}

function WaitingItem({ record }: { record: CustomerWorkTracking | undefined }) {
  const { t } = usePreferences()
  if (!record?.waiting) return null
  return (
    <>
      <Items items={record.waiting.items} />
      <div>
        <Money halalas={record.waiting.totalHalalas} /> {t('VAT included')}
      </div>
    </>
  )
}

/** Who is doing the work, once it has begun, and what was agreed. */
function RepairNote({ record, started }: { record: CustomerWorkTracking; started: boolean }) {
  const { t } = usePreferences()
  const technician = started ? record.technician : null
  return (
    <>
      {technician ? t('Technician {name}').replace('{name}', `\u2068${technician.name}\u2069`) : null}
      {technician && record.approved ? ' · ' : null}
      {record.approved ? <Items items={record.approved.work} /> : null}
    </>
  )
}

function Items({ items }: { items: readonly CustomerWorkItem[] }) {
  const { t } = usePreferences()
  const name = useName()
  const more = items.length - ITEMS_SHOWN
  return (
    <>
      {items
        .slice(0, ITEMS_SHOWN)
        .map((item) => name({ ar: item.descriptionAr, en: item.description }))
        .join(' + ')}
      {more > 0 ? ` ${t('and {n} more').replace('{n}', String(more))}` : null}
    </>
  )
}

/** The first of the released photos, opening the inspection report that holds
 *  them all. */
function PhotoStrip({ photos, jobCode }: { photos: CustomerWorkTracking['inspection']['photos']; jobCode: string }) {
  const { t } = usePreferences()
  const name = useName()
  const more = photos.length - PHOTOS_SHOWN
  return (
    <Link
      to={`/customer-portal/health-check-report?id=${encodeURIComponent(jobCode)}`}
      className="mt-1.5 flex w-fit items-center gap-1.5 rounded-md text-xs font-semibold text-link no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
    >
      <span className="sr-only">{t('Open the inspection report')}</span>
      {photos.slice(0, PHOTOS_SHOWN).map((photo) => (
        <Thumbnail key={photo.id} photoId={photo.id} alt={name({ ar: photo.itemAr, en: photo.item })} />
      ))}
      {more > 0 ? <span dir="ltr">+{more}</span> : null}
    </Link>
  )
}

function Thumbnail({ photoId, alt }: { photoId: string; alt: string }) {
  const { src } = useAuthenticatedMediaUrl(`inspection-media/${encodeURIComponent(photoId)}/file`)
  const frame = 'h-11 w-14 flex-shrink-0 rounded-[6px] border border-border'
  return src ? (
    <img src={src} alt={alt} className={cn(frame, 'object-cover')} />
  ) : (
    <span role="img" aria-label={alt} className={cn(frame, 'flex items-center justify-center bg-inset text-muted')}>
      <Icon name="Camera" size={18} />
    </span>
  )
}

const CONTACT_LINK =
  'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border border-border text-body no-underline hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** Holds the contact card's place while the record is read. */
function ContactPlaceholder() {
  const { t } = usePreferences()
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
      <span role="status" className="sr-only">
        {t('Loading...')}
      </span>
      <Skeleton className="h-10 w-10 flex-shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-11 w-11 flex-shrink-0 rounded-md" />
    </div>
  )
}

/** Who is looking after the job. The call goes to the branch's own number and
 *  the message to the workshop's thread about this job. */
function WorkshopContact({ record }: { record: CustomerWorkTracking }) {
  const { t } = usePreferences()
  const name = useName()
  const branch = record.branch ? name({ ar: record.branch.nameAr, en: record.branch.name }) : t('Workshop')
  return (
    <section aria-label={t('Contact')} className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
      <span aria-hidden="true">
        <Avatar name={record.advisor?.name ?? branch} size={40} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-semibold text-body">{record.advisor?.name ?? branch}</p>
        <p className="m-0 truncate text-xs text-muted">{record.advisor ? t('Your service advisor') : t('Your workshop')}</p>
      </div>
      {record.branch?.phone ? (
        <a href={`tel:${record.branch.phone.replace(/\s+/g, '')}`} aria-label={t('Call the workshop')} className={CONTACT_LINK}>
          <Icon name="Phone" size={18} />
        </a>
      ) : null}
      <Link
        to={`/portal-communications?job=${encodeURIComponent(record.jobCardId)}`}
        aria-label={t('Message the workshop')}
        className={CONTACT_LINK}
      >
        <Icon name="MessageCircle" size={18} />
      </Link>
    </section>
  )
}
