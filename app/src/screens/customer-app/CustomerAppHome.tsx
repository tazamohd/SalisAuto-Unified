// Design: project/workshop-flow/CustomerHome.dc.html
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { SERVICE_NEAR_DAYS } from '@contract'
import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { portalApi, type CustomerReminders } from '@/data/repository'
import { useWholeCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { formatDate, formatDualDate } from '@/lib/format'
import { greetingBeforeName } from '@/lib/greeting'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { localIsoDate } from '@/screens/call-center/call-log'
import { isInProgress, type AppointmentRow, type VehicleRow } from '@/screens/portals/portal-data'
import type { JobRow, JobStage } from '@/screens/workshop/stages'
import { AppNavyBand } from './bits'
import { nextAppointment } from './bookings'
import { ApprovalPrompt, expectedReady, isWithWorkshop, useCustomerWork, useWhen } from './work'

/** `CustomerHome.dc.html` — the customer's first screen.
 *
 *  Top to bottom, as the board draws it: the greeting, the car in the workshop
 *  with its five stages, whatever waits on the customer's answer, three
 *  shortcuts, their cars, and one suggestion.
 *
 *  Every record is the customer's own by the server's row scope. What each
 *  part rests on:
 *  - **A car in the workshop** is one with an open job card, ready ones
 *    included until they are collected.
 *  - **Expected ready** is the job timer's estimate, or the time the customer
 *    was told. With neither, or while the work is paused, no time is given.
 *  - **Service soon** is the workshop's own service interval counted from the
 *    car's last service (`GET /portal/customer/reminders`), so it is a date,
 *    not a distance. A workshop that set no interval gets no suggestion. */
export function CustomerAppHome() {
  return (
    <CustomerOwnPortal>
      <CustomerAppHomeRecords />
    </CustomerOwnPortal>
  )
}

/** Cars listed here; the garage has the rest. */
const VEHICLES_SHOWN = 5

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

function CustomerAppHomeRecords() {
  const { t } = usePreferences()
  /* Whole collections: an open job, or the next booking, can sit past the
   * API's first page. */
  const vehicles = useWholeCollection('vehicles')
  const jobs = useWholeCollection('jobs')
  const appointments = useWholeCollection('appointments')
  const work = useCustomerWork()
  const reminders = useQuery<CustomerReminders>({
    queryKey: ['portal', 'customer', 'reminders'],
    queryFn: () => portalApi!.customerReminders(),
    enabled: portalApi !== null,
  })

  if (vehicles.isLoading || jobs.isLoading || appointments.isLoading) {
    return (
      <>
        <Greeting />
        <Loading label="Loading..." />
      </>
    )
  }
  const failed = [vehicles, jobs, appointments].find((read) => read.isError)
  if (failed) {
    return (
      <>
        <Greeting />
        <ErrorState
          description={failed.error?.message}
          onRetry={() => {
            void vehicles.refetch()
            void jobs.refetch()
            void appointments.refetch()
          }}
        />
      </>
    )
  }

  const cars = vehicles.data ?? []
  const openJobs = ((jobs.data ?? []) as readonly JobRow[]).filter(isWithWorkshop)
  const activeJob = openJobs.find(isInProgress) ?? openJobs[0]
  const waiting = (work.data?.cards ?? []).filter((card) => card.approval !== null)
  const bookings = appointments.data ?? []
  const next = nextAppointment(bookings)
  const services = new Map((reminders.data?.vehicles ?? []).map((service) => [service.id, service]))
  const rows = cars.map((car) => {
    const inWorkshop = openJobs.some((job) => isJobOf(job, car))
    const service = car._id ? services.get(car._id) : undefined
    return { car, service, inWorkshop, soon: !inWorkshop && isServiceSoon(service) }
  })
  /* A car already booked in needs no suggestion to book. */
  const suggested = rows.find(
    ({ car, soon }) => soon && nextAppointment(bookings.filter((booking) => booking.plate === car.plate)) === undefined
  )

  return (
    <>
      <Greeting />

      {activeJob ? (
        <ActiveJob
          job={activeJob}
          plate={activeJob.plate ?? cars.find((car) => isJobOf(activeJob, car))?.plate}
          awaitingApproval={waiting.some((card) => card.code === activeJob.id)}
        />
      ) : null}

      {waiting.map((card) => (
        <ApprovalPrompt key={card.jobCardId} card={card} />
      ))}
      {work.isError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-orange-tint-border bg-orange-tint p-3 text-xs text-orange-ink"
        >
          <span>{t('We could not check whether anything needs your approval.')}</span>
          <Button variant="secondary" size="md" onClick={() => void work.refetch()}>
            {t('Retry')}
          </Button>
        </div>
      ) : null}

      <nav aria-label={t('Quick actions')} className="grid grid-cols-3 gap-2">
        <Shortcut icon="Calendar" label="Book appointment" to="/customer-portal/booking" />
        <Shortcut icon="Receipt" label="Invoices" to="/customer-app/orders" />
        <Shortcut icon="MessageCircle" label="Workshop chat" to="/portal-communications" />
      </nav>

      <section aria-labelledby="home-vehicles" className="flex flex-col rounded-xl border border-border bg-card px-4 py-1.5">
        <div className="flex min-h-11 items-center justify-between gap-2">
          <h2 id="home-vehicles" className="m-0 text-[15px] font-bold text-heading">
            <Bilingual en="My Vehicles" inline />
          </h2>
          <Link to="/customer-app/garage" className={cn('inline-flex min-h-11 items-center text-[13px] font-semibold text-link', FOCUS)}>
            {t('My Garage')}
          </Link>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Add your car once, and every booking starts from it.')}
          />
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {rows.slice(0, VEHICLES_SHOWN).map((row, index) => (
              <VehicleLine key={row.car._id ?? `${row.car.plate}-${index}`} {...row} />
            ))}
          </ul>
        )}
      </section>

      {next ? <NextBooking booking={next} /> : null}

      {suggested ? <ServiceSuggestion car={suggested.car} service={suggested.service!} /> : null}
    </>
  )
}

/** The session's own name, so it never waits on a read: it draws on the first
 *  pass, with the loading or error state under it. */
function Greeting() {
  const { t } = usePreferences()
  const { userName } = useSession()
  const now = new Date()
  const today = formatDualDate(now)
  return (
    <AppNavyBand>
      <div className="flex min-w-0 flex-col gap-0.5 ps-2">
        <h1 className="m-0 break-words text-[22px] font-bold leading-[30px] text-on-navy">
          {t(greetingBeforeName(now))} <bdi>{userName}</bdi>
        </h1>
        {today ? (
          <p className="m-0 text-xs text-on-navy-muted">
            <span lang="ar">{today.hijri}</span> · <span dir="ltr" lang="en">{today.gregorian}</span>
          </p>
        ) : null}
      </div>
    </AppNavyBand>
  )
}

/** A job card names its car by record. A fixture row carries the label only. */
function isJobOf(job: JobRow, car: VehicleRow): boolean {
  if (job.vehicleId) return job.vehicleId === car._id
  if (job.plate) return job.plate === car.plate
  return job.veh === car.make
}

type VehicleService = CustomerReminders['vehicles'][number]

/** Past its service date, or within the days the workshop calls near. */
function isServiceSoon(service: VehicleService | undefined): boolean {
  if (!service?.dueOn) return false
  const limit = new Date()
  limit.setDate(limit.getDate() + SERVICE_NEAR_DAYS)
  return service.dueOn <= localIsoDate(limit)
}

// ── The car in the workshop ─────────────────────────────────────────────────
type StepState = 'done' | 'wait' | 'now' | 'todo'

/** The board's five stages. Repair covers the final check, and a car is ready
 *  from delivery until it is collected. */
const STEPS = ['Check-in', 'Inspection', 'Approval', 'Repair', 'Ready'] as const
const APPROVAL = 2
const READY = 4

const STEP_OF: Readonly<Record<JobStage, number>> = {
  checkin: 0,
  inspection: 1,
  estimate: APPROVAL,
  repair: 3,
  qc: 3,
  delivery: READY,
  invoiced: READY,
  closed: READY,
}

const BAR: Readonly<Record<StepState, string>> = {
  done: 'bg-salis-blue',
  wait: 'bg-salis-orange',
  now: 'bg-salis-bright',
  todo: 'bg-border',
}

const STEP_TEXT: Readonly<Record<StepState, string>> = {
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

function ActiveJob({ job, plate, awaitingApproval }: { job: JobRow; plate: string | undefined; awaitingApproval: boolean }) {
  const { t, rtl } = usePreferences()
  const when = useWhen()
  const reached = STEP_OF[job.stage as JobStage] ?? 0
  const ready = reached === READY
  const expected = expectedReady(job)
  const readyBy = expected.paused ? t('Paused') : expected.at ? when(expected.at) : null

  return (
    <section aria-labelledby="home-active" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="home-active" className="m-0 text-base font-bold text-heading">
            {ready ? t('Your car is ready') : t('Your car is in service')}
          </h2>
          <MonoId id={job.id} className="text-xs font-normal text-muted" />
        </div>
        <StatusChip tone="progress">{ready ? t('Ready') : t('In progress')}</StatusChip>
      </div>

      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[10px] bg-inset text-heading">
          <Icon name="Car" size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[15px] font-semibold text-body">{job.veh}</p>
          {plate ? (
            <p className="m-0 font-mono text-[13px] text-muted">
              <span dir="ltr" translate="no">
                {plate}
              </span>
            </p>
          ) : null}
        </div>
        {!ready && readyBy ? (
          <div className="flex-shrink-0 text-end">
            <p className="m-0 text-[11px] text-muted">{t('Expected ready')}</p>
            <p className="m-0 text-[15px] font-bold text-body">{readyBy}</p>
          </div>
        ) : null}
      </div>

      <ol aria-label={t('Service stages')} className="m-0 grid list-none grid-cols-5 gap-1 p-0">
        {STEPS.map((step, index) => {
          const state: StepState =
            awaitingApproval && index === APPROVAL ? 'wait' : index < reached ? 'done' : index === reached ? 'now' : 'todo'
          return (
            <li
              key={step}
              aria-current={index === reached ? 'step' : undefined}
              className={cn('flex min-w-0 flex-col gap-1.5 text-[11px] font-semibold leading-4', STEP_TEXT[state])}
            >
              <span aria-hidden="true" className={cn('h-1.5 rounded-full', BAR[state])} />
              <span>
                {t(step)}
                <span className="sr-only">
                  {' — '}
                  <span>{t(STATE_NAME[state])}</span>
                </span>
              </span>
            </li>
          )
        })}
      </ol>

      <Link
        to={`/customer-app/service-tracking?job=${encodeURIComponent(job.id)}`}
        className={cn('inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-link', FOCUS)}
      >
        {t('Track details')}
        <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
      </Link>
    </section>
  )
}

// ── The rest of the page ────────────────────────────────────────────────────
function Shortcut({ icon, label, to }: { icon: string; label: string; to: string }) {
  const { t } = usePreferences()
  return (
    <Link
      to={to}
      className={cn(
        'flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-1 text-center text-[13px] font-semibold leading-5 text-body no-underline hover:bg-row-hover hover:no-underline',
        FOCUS
      )}
    >
      <Icon name={icon} size={22} className="text-salis-blue dark:text-salis-bright" />
      {t(label)}
    </Link>
  )
}

/** The car's name is what the customer or the counter typed, so it is never
 *  translated. */
function VehicleLine({
  car,
  service,
  inWorkshop,
  soon,
}: {
  car: VehicleRow
  service: VehicleService | undefined
  inWorkshop: boolean
  soon: boolean
}) {
  const { t, language } = usePreferences()
  /* The row carries the reading with its unit in English; no reading is a 0. */
  const km = car.mileage?.replace(/\s*km$/, '')
  const lastService = service?.lastServiceOn ? formatDate(service.lastServiceOn, language) : null
  return (
    <li className="flex min-h-[60px] items-center gap-3 border-t border-border py-2">
      <div className="min-w-0 flex-1">
        <p className="m-0 text-sm font-semibold text-body">{car.make}</p>
        <p className="m-0 text-xs text-muted">
          <span dir="ltr" translate="no" className="font-mono">
            {car.plate}
          </span>
          {!inWorkshop && lastService ? (
            <>
              {' · '}
              {t('Last service')} {lastService}
            </>
          ) : km && km !== '0' ? (
            <>
              {' · '}
              {km} {t('km')}
            </>
          ) : null}
        </p>
      </div>
      {inWorkshop ? (
        <StatusChip tone="progress">{t('In the workshop')}</StatusChip>
      ) : soon ? (
        <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
          {t('Service soon')}
        </StatusChip>
      ) : null}
    </li>
  )
}

function NextBooking({ booking }: { booking: AppointmentRow }) {
  const { t, language } = usePreferences()
  const day = booking.scheduledDate ? formatDate(booking.scheduledDate, language) : null
  return (
    <section aria-labelledby="home-next" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <h2 id="home-next" className="m-0 text-xs font-semibold text-muted">
          {t('Next appointment')}
        </h2>
        <p className="m-0 text-sm font-semibold text-body">{[day, t(booking.time)].filter(Boolean).join(' · ')}</p>
        <p className="m-0 text-xs text-muted">
          {t(booking.svc)} · {booking.veh}
        </p>
      </div>
      <StatusChip tone={toneOf(booking.status)}>
        {t(booking.status[0].toUpperCase() + booking.status.slice(1))}
      </StatusChip>
    </section>
  )
}

function ServiceSuggestion({ car, service }: { car: VehicleRow; service: VehicleService }) {
  const { t, language } = usePreferences()
  const sentence =
    service.state === 'overdue'
      ? t('{car}: periodic service was due on {date}. Would you like to book?')
      : t('{car}: periodic service is due by {date}. Would you like to book?')
  return (
    <section
      aria-labelledby="home-suggestion"
      className="flex flex-col gap-1.5 rounded-xl border border-blue-tint-border bg-blue-tint px-3.5 py-3"
    >
      <h2 id="home-suggestion" className="m-0 text-xs font-semibold text-blue-ink">
        {t('Suggestion only')}
      </h2>
      <p className="m-0 text-[13px] text-body">
        {sentence.replace('{car}', () => `\u2068${car.make}\u2069`).replace('{date}', () => formatDate(service.dueOn!, language))}
      </p>
      <Link
        to="/customer-portal/booking"
        className={cn('inline-flex min-h-11 items-center self-start text-[13px] font-semibold text-link', FOCUS)}
      >
        {t('Book appointment')}
      </Link>
    </section>
  )
}
