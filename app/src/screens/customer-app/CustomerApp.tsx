// Design: project/workshop-flow/CustomerHome.dc.html (Home) · CustomerJob.dc.html (Service tracking)
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  AppListRow,
  AppActionBar,
  AppSection,
} from '@/components/shell/CustomerAppShell'
import {
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
  MobilePageHeader,
} from '@/components/shell/MobileShell'
import { Avatar } from '@/components/ui/Avatar'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { EmptyState } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { isDone, isInProgress } from '@/screens/portals/portal-data'
import { localIsoDate } from '@/screens/call-center/call-log'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDualDate, formatTime } from '@/lib/format'
import { AppNavyBand, AppScreenTitle, failureText } from './bits'
import { ApprovalPrompt, cardAwaitingApproval, useCustomerWork, useOpenApproval } from './work'
import { CustomerAppAccount, ProfileErasure } from './CustomerAppProfile'
import { DeleteAccountSection } from '@/components/account/DeleteAccount'

/** The eleven customer-app screens. They render inside `CustomerAppShell`,
 *  which supplies the 430px frame, header and bottom tab bar. */

/** The booking the home card calls "next": still live (not completed,
 *  cancelled or a no-show), not in the past, and the earliest by date then start
 *  time. The collection's default order is start time of day, so a sort is
 *  needed before the first row means anything. A fixture row without a
 *  `scheduledDate` cannot be placed in time, so it follows every dated one. */
export function nextAppointment<T extends { status: string; scheduledDate?: string | null; startMinute?: number }>(
  rows: readonly T[],
  today: string = localIsoDate()
): T | undefined {
  const live = rows.filter(
    (row) => !TERMINAL_APPOINTMENT.has(row.status) && (row.scheduledDate == null || row.scheduledDate >= today)
  )
  return [...live].sort((a, b) => {
    if (a.scheduledDate == null || b.scheduledDate == null) {
      return a.scheduledDate == null ? (b.scheduledDate == null ? 0 : 1) : -1
    }
    return a.scheduledDate.localeCompare(b.scheduledDate) || (a.startMinute ?? 0) - (b.startMinute ?? 0)
  })[0]
}

const TERMINAL_APPOINTMENT: ReadonlySet<string> = new Set(['completed', 'cancelled', 'no-show'])

// ── Home ────────────────────────────────────────────────────────────────────
/** `C02-Home` in the customer-flow canvas — the customer's first screen.
 *
 *  Top to bottom, as the board draws it: the navy greeting band, the car card
 *  riding over its lower edge (plate, odometer, last visit), the car in the
 *  workshop with its stage rail and the orange approval card when the server
 *  says an estimate waits on this customer, the four quick actions, the next
 *  booking, and the orange "book a service" bar pinned at the foot.
 *
 *  Where the board and the data part ways, the data wins:
 *  - **Ready-by time** is the job card's own `etaAt` (CC-08), shown only while
 *    it is set and not paused. Nothing is estimated here.
 *  - **The "service due" banner** is left out: nothing predicts a customer's
 *    next service, and a mileage the system did not compute would be invented.
 *    The bar's label is "Book service", not the board's "book the 50,000 km
 *    service", for the same reason.
 *  - **Service history** is the bookings screen, whose "Past" list is that
 *    history; there is no separate history screen in the customer app. */

/** How many of the customer's other cars the home card lists under the one
 *  in service; "View All" opens the garage for the rest. */
const OTHER_VEHICLES_SHOWN = 2

export function CustomerAppHome() {
  const { t, rtl, language } = usePreferences()
  const { userName } = useSession()
  const navigate = useNavigate()
  const vehicles = useCollection('vehicles')
  const jobs = useCollection('jobs')
  /* The whole booking history, not the API's default page: the next visit a
   * customer is waiting for can sit past row 25, and the home card would then
   * say "no upcoming appointment" for a booking that exists. */
  const appointments = useWholeCollection('appointments')
  const work = useCustomerWork()

  /* The greeting is the session's, not a collection's, so it never waits on a
   * fetch: it draws on the first pass, with the loading or error state under it. */
  const today = formatDualDate(new Date())
  const greeting = (
    <AppNavyBand className="pb-14">
      <div className="flex items-center gap-3 ps-2">
        <Avatar name={userName} size={44} />
        <div className="min-w-0">
          <Bilingual en="Welcome back" className="text-on-navy-muted" subClassName="text-on-navy-muted" size="sm" />
          <h1 className="m-0 truncate font-display text-[22px] font-bold leading-[30px] text-on-navy">{userName}</h1>
          {today ? (
            <p className="m-0 truncate text-xs text-on-navy-muted">
              <span lang="ar">{today.hijri}</span> · <span dir="ltr" lang="en">{today.gregorian}</span>
            </p>
          ) : null}
        </div>
      </div>
    </AppNavyBand>
  )

  if (vehicles.isLoading || jobs.isLoading || appointments.isLoading) {
    return (
      <>
        {greeting}
        <Loading label="Loading..." />
      </>
    )
  }
  const failed = vehicles.isError ? vehicles : jobs.isError ? jobs : appointments.isError ? appointments : null
  if (failed) {
    return (
      <>
        {greeting}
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

  const vehicleRows = vehicles.data ?? []
  const jobRows = (jobs.data ?? []) as readonly JobRow[]
  /* Row scope is the server's: the jobs a customer session gets back are
   * already theirs. */
  const activeJob = jobRows.find(isInProgress) ?? jobRows.find((row) => !isDone(row))
  const serviced = vehicleRows.find((v) => v.status === 'service') ?? vehicleRows[0]
  const next = nextAppointment(appointments.data ?? [])
  const waiting = cardAwaitingApproval(work.data?.cards)
  const reached = activeJob ? railIndexFor(activeJob.stage) : -1
  const eta = activeJob && !activeJob.etaPaused && activeJob.etaAt ? formatTime(activeJob.etaAt, language) : null

  return (
    <>
      {greeting}

      {/* The car card rides over the band's lower edge, as the board draws it. */}
      <section
        aria-labelledby="home-vehicles"
        className="relative -mt-[3.75rem] flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="home-vehicles" className="m-0 text-xs font-semibold text-muted">
            {t('My Vehicles')}
          </h2>
          {vehicleRows.length > 1 ? (
            <button
              type="button"
              onClick={() => navigate('/customer-app/garage')}
              className="min-h-[44px] cursor-pointer border-none bg-transparent px-2 font-action text-xs font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
            >
              {t('View All')}
            </button>
          ) : null}
        </div>
        {!serviced ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Add your car once, and every booking starts from it.')}
          />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            <li className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-lg font-bold text-heading">{t(serviced.make)}</p>
                  {serviced.status === 'service' ? (
                    <StatusChip tone="progress">{t('In Service')}</StatusChip>
                  ) : null}
                </div>
                <PlateTag plate={serviced.plate} className="flex-shrink-0 rounded-md border-2 border-heading px-2 py-1 text-[13px]" />
              </div>
              <dl className="m-0 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-page p-2.5">
                  <dt className="text-xs text-muted">{t('Mileage')}</dt>
                  <dd className="m-0 font-mono text-sm font-semibold text-heading" dir="ltr">
                    {serviced.mileage || '—'}
                  </dd>
                </div>
                <div className="rounded-lg bg-page p-2.5">
                  <dt className="text-xs text-muted">{t('Last visit')}</dt>
                  <dd className="m-0 text-sm font-semibold text-heading">{serviced.last ? t(serviced.last) : '—'}</dd>
                </div>
              </dl>
            </li>
            {/* The customer's other cars, one line each; the garage has the rest. */}
            {vehicleRows
              .filter((vehicle) => vehicle !== serviced)
              .slice(0, OTHER_VEHICLES_SHOWN)
              .map((vehicle, index) => (
                <li
                  key={vehicle._id ?? `${vehicle.plate}-${index}`}
                  className="flex items-center justify-between gap-3 border-t border-border pt-3"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-heading">{vehicle.make}</span>
                  <PlateTag plate={vehicle.plate} className="flex-shrink-0" />
                </li>
              ))}
          </ul>
        )}
        <Link
          to="/customer-portal/vehicles"
          className="flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-link no-underline hover:underline"
        >
          <Icon name="Plus" size={16} />
          {t('Add Vehicle')}
        </Link>
      </section>

      {activeJob ? (
        <section aria-labelledby="home-active" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 id="home-active" className="m-0 text-[15px] font-bold text-heading">
                {t('Active Service')}
              </h2>
              <MonoId id={activeJob.id} className="text-xs font-normal text-muted" />
            </div>
            <StatusChip tone="progress">{t('In Service')}</StatusChip>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[10px] bg-inset text-heading">
              <Icon name="Car" size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[15px] font-semibold text-heading">{activeJob.veh}</p>
              {/* A job card carries the vehicle's label, not its plate, so the plate
                * shows only when the customer's car in service is that one. */}
              {serviced && serviced.make === activeJob.veh ? <PlateTag plate={serviced.plate} /> : null}
            </div>
            {eta ? (
              <div className="flex-shrink-0 text-end">
                <p className="m-0 text-[11px] text-muted">{t('Expected ready')}</p>
                <p className="m-0 text-[15px] font-bold text-heading" dir="ltr">
                  {eta}
                </p>
              </div>
            ) : null}
          </div>
          {/* Six labels do not fit six columns at 390px, so the bars carry the
            * rail and only the stage the car is in is written out under it; the
            * others stay readable to a screen reader. */}
          <div className="flex flex-col gap-1.5">
            <ol aria-label={t('Service stages')} className="m-0 grid list-none grid-cols-6 gap-1 p-0">
              {WORKSHOP_STAGES.map((stage, index) => (
                <li key={stage} aria-current={index === reached ? 'step' : undefined} className="flex min-w-0 flex-col">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-1.5 w-full rounded-full',
                      index < reached ? 'bg-salis-blue' : index === reached ? 'bg-salis-orange' : 'bg-border'
                    )}
                  />
                  <span className="sr-only">{t(stage)}</span>
                </li>
              ))}
            </ol>
            {reached >= 0 ? (
              <p aria-hidden="true" className="m-0 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-heading">{t(WORKSHOP_STAGES[reached])}</span>
                <span dir="ltr" className="font-mono text-muted">
                  {reached + 1} / {WORKSHOP_STAGES.length}
                </span>
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => navigate('/customer-app/service-tracking')}
            aria-label={t('Track service')}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <Bilingual en="Track service" inline />
            <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} />
          </button>
        </section>
      ) : null}

      {waiting ? <ApprovalPrompt card={waiting} /> : null}

      <nav aria-labelledby="home-shortcuts" className="flex flex-col gap-2">
        <h2 id="home-shortcuts" className="m-0 text-[15px] font-bold text-heading">
          <Bilingual en="Quick actions" inline />
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <QuickAction icon="CalendarPlus" label="Book Service" to="/customer-portal/booking" />
          <QuickAction icon="Activity" label="Track my car" to="/customer-app/service-tracking" />
          <QuickAction icon="Receipt" label="Invoices" to="/customer-app/orders" />
          <QuickAction icon="History" label="Service history" to="/customer-app/appointments" />
        </div>
      </nav>

      <section aria-labelledby="home-next" className="flex flex-col gap-1 rounded-xl border border-blue-tint-border bg-blue-tint p-4">
        <h2 id="home-next" className="m-0 text-xs font-semibold text-blue-ink">
          {t('Next appointment')}
        </h2>
        {next ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="m-0 truncate text-sm text-heading">{t(next.svc)}</p>
              <p className="m-0 truncate text-xs text-muted">{`${t(next.time)} · ${next.veh}`}</p>
            </div>
            <StatusChip tone={toneOf(next.status)}>{t(next.status[0].toUpperCase() + next.status.slice(1))}</StatusChip>
          </div>
        ) : (
          <p className="m-0 text-sm text-heading">{t('No upcoming appointment')}</p>
        )}
      </section>

      {/* The board's one orange primary, pinned above the tab bar. */}
      <AppActionBar>
        <Button variant="primary" size="lg" className="flex-1" onClick={() => navigate('/customer-portal/booking')}>
          <Icon name="CalendarPlus" size={18} />
          <Bilingual en="Book Service" inline subClassName="text-on-orange" />
        </Button>
      </AppActionBar>
    </>
  )
}

/** One of the board's four quick-action tiles: an icon over a two-line label,
 *  88px tall, two across. A real link, so the route is in the markup. */
function QuickAction({ icon, label, to }: { icon: string; label: string; to: string }) {
  return (
    <Link
      to={to}
      className="flex min-h-[88px] flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5 text-heading no-underline hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
    >
      <Icon name={icon} size={22} className="text-salis-blue dark:text-salis-bright" />
      <Bilingual en={label} size="sm" className="flex flex-col font-bold" />
    </Link>
  )
}

// ── Garage ──────────────────────────────────────────────────────────────────
/* The garage graduated into its own file — the one customer screen the frame
 * does not draw. It is re-exported here so the route table's lazy import
 * (`lazyNamed(() => import('@/screens/customer-app/CustomerApp'), 'CustomerAppGarage')`)
 * still finds the named export it asks for. */
export { CustomerAppGarage } from './CustomerAppGarage'

// ── Appointments ────────────────────────────────────────────────────────────
/** The customer's own bookings — all of them, and the ones still to come
 *  first.
 *
 *  The list was the API's default page of 25 rows trimmed to four cards, so a
 *  customer with more than four bookings saw four of them and had no way to
 *  reach the rest: the history behind the next visit was invisible. The whole
 *  collection is read now, split into the visits still to come and the ones
 *  behind them, and each booking opens its own record — the date, the bay,
 *  the technician — instead of one line of it.
 *
 *  Row scope is the server's, as everywhere in the customer app: the rows a
 *  customer session gets back are already theirs.
 */
export function CustomerAppAppointments() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { data: appointments = [], isLoading, isError, error, refetch } = useWholeCollection('appointments')
  const isMobile = useIsMobile()
  const [detail, setDetail] = useState<RowOf<'appointments'> | null>(null)

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  /* A booking with no date cannot be placed in time, so it follows every
   * dated one — the same rule the home card's "next" uses. */
  const today = localIsoDate()
  const dateOf = (a: RowOf<'appointments'>) => a.scheduledDate ?? ''
  const upcoming = appointments
    .filter((a) => !TERMINAL_APPOINTMENT.has(a.status) && (a.scheduledDate == null || a.scheduledDate >= today))
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
  const past = appointments
    .filter((a) => TERMINAL_APPOINTMENT.has(a.status) || (a.scheduledDate != null && a.scheduledDate < today))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)))

  /* The phone composition: the page's own title, then one card per booking
   * with its time, vehicle and plate as labelled lines. The booking action
   * stays the frame's own sticky bar, because a phone's bottom edge belongs
   * to the primary action and the tab bar already owns the space below it. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <MobilePageHeader icon="Calendar" title="My Bookings" />
        {appointments.length === 0 ? (
          <EmptyState
            icon="Calendar"
            title={t('No upcoming appointment')}
            description={t('Book a service and it appears here.')}
          />
        ) : (
          <>
            {upcoming.length > 0 ? (
              <section aria-label={t('Upcoming')} className="flex flex-col gap-2">
                <h2 className="m-0 text-xs font-semibold text-muted">{t('Upcoming')}</h2>
                <MobileList>
                  {upcoming.map((appointment, index) => (
                    <BookingCard
                      key={`${appointment.plate}-${index}`}
                      booking={appointment}
                      onOpen={() => setDetail(appointment)}
                    />
                  ))}
                </MobileList>
              </section>
            ) : null}
            {past.length > 0 ? (
              <section aria-label={t('Past')} className="flex flex-col gap-2">
                <h2 className="m-0 text-xs font-semibold text-muted">{t('Past')}</h2>
                <MobileList>
                  {past.map((appointment, index) => (
                    <BookingCard
                      key={`${appointment.plate}-${index}`}
                      booking={appointment}
                      onOpen={() => setDetail(appointment)}
                    />
                  ))}
                </MobileList>
              </section>
            ) : null}
          </>
        )}
        <AppActionBar>
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            onClick={() => navigate('/customer-portal/booking')}
          >
            <Icon name="CalendarPlus" size={18} />
            {t('Book Service')}
          </Button>
        </AppActionBar>
        {detail ? <BookingDetails booking={detail} onClose={() => setDetail(null)} /> : null}
      </div>
    )
  }

  return (
    <>
      <AppSection title={t('My Bookings')} />
      {appointments.length === 0 ? (
        <EmptyState
          icon="Calendar"
          title={t('No upcoming appointment')}
          description={t('Book a service and it appears here.')}
        />
      ) : null}
      {upcoming.length > 0 ? (
        <section aria-label={t('Upcoming')} className="flex flex-col gap-2">
          <h2 className="m-0 text-xs font-semibold text-muted">{t('Upcoming')}</h2>
          {upcoming.map((appointment, index) => (
            <AppListRow
              key={`${appointment.plate}-${index}`}
              icon="Calendar"
              title={t(appointment.svc)}
              subtitle={`${t(appointment.time)} · ${appointment.veh}`}
              trailing={
                <StatusChip tone={toneOf(appointment.status)}>
                  {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
                </StatusChip>
              }
              onClick={() => setDetail(appointment)}
            />
          ))}
        </section>
      ) : null}
      {past.length > 0 ? (
        <section aria-label={t('Past')} className="flex flex-col gap-2">
          <h2 className="m-0 text-xs font-semibold text-muted">{t('Past')}</h2>
          {past.map((appointment, index) => (
            <AppListRow
              key={`${appointment.plate}-${index}`}
              icon="Calendar"
              title={t(appointment.svc)}
              subtitle={`${t(appointment.time)} · ${appointment.veh}`}
              trailing={
                <StatusChip tone={toneOf(appointment.status)}>
                  {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
                </StatusChip>
              }
              onClick={() => setDetail(appointment)}
            />
          ))}
        </section>
      ) : null}
      {/* Goes to the form that actually books: `portals/CustomerPortalBooking.tsx`
        * is the one screen that writes an appointment (real `vehicles` and
        * `services`, taken slots derived from real `appointments`, a real
        * `POST /appointments`), so this points there rather than growing a
        * second appointment-writer with its own idea of which bays are free. */}
      <AppActionBar>
        <Button variant="primary" size="lg" className="flex-1" onClick={() => navigate('/customer-portal/booking')}>
          <Icon name="CalendarPlus" size={18} />
          {t('Book Service')}
        </Button>
      </AppActionBar>
      {detail ? <BookingDetails booking={detail} onClose={() => setDetail(null)} /> : null}
    </>
  )
}

/** One booking, as a card of labelled lines. The card is the control: it
 *  opens the booking's own record. */
function BookingCard({ booking, onOpen }: { booking: RowOf<'appointments'>; onOpen: () => void }) {
  const { t } = usePreferences()
  return (
    <MobileCard>
      <button type="button" onClick={onOpen} className="flex w-full flex-col gap-2 text-start">
        <MobileCardHeader
          title={booking.svc}
          trailing={
            <StatusChip tone={toneOf(booking.status)}>
              {t(booking.status[0].toUpperCase() + booking.status.slice(1))}
            </StatusChip>
          }
        />
        <MobileCardRow label="Time" value={booking.time} />
        <MobileCardRow label="Vehicle" value={booking.veh} />
        <MobileCardRow label="Plate" value={<span dir="ltr">{booking.plate}</span>} />
      </button>
    </MobileCard>
  )
}

/** The booking's own record, opened from the list. Every line is a field the
 *  row carries — nothing the screen made up, and no number it invented. */
function BookingDetails({ booking, onClose }: { booking: RowOf<'appointments'>; onClose: () => void }) {
  const { t } = usePreferences()
  const fields: Array<{ label: string; value: ReactNode }> = [
    { label: t('Date'), value: booking.scheduledDate || '—' },
    { label: t('Time'), value: booking.time },
    { label: t('Service'), value: booking.svc },
    { label: t('Vehicle'), value: booking.veh },
    { label: t('Plate'), value: <span dir="ltr">{booking.plate}</span> },
    { label: t('Technician'), value: booking.tech || '—' },
    { label: t('Bay'), value: booking.bay || '—' },
    { label: t('Duration'), value: booking.mins ? `${booking.mins} ${t('min')}` : '—' },
  ]
  return (
    <Modal
      open
      onClose={onClose}
      icon="Calendar"
      title="Booking details"
      subject={booking.plate}
      footer={
        <Button onClick={onClose}>{t('Close')}</Button>
      }
    >
      <dl className="m-0 grid grid-cols-2 gap-3">
        {fields.map((field) => (
          <div key={field.label}>
            <dt className="text-[11px] text-muted">{field.label}</dt>
            <dd className="m-0 text-sm font-semibold text-heading">{field.value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  )
}

// ── Service tracking ────────────────────────────────────────────────────────
/** `C06-Track` in the customer-flow canvas — one job, tracked from the
 *  customer side.
 *
 *  The navy band carries the title, the job card number and the ready-by
 *  panel; under it the orange "an estimate waits for you" card when the server
 *  says one does, the six workshop stages as a vertical rail, and what the
 *  workshop recorded at check-in (`C05-CheckIn`).
 *
 *  The rail is filled to the job card's real `stage` — the same helper
 *  `JobDetail.tsx` uses. Left out, because no field holds them: per-stage
 *  times (the audit log has them and no endpoint shows them to a customer),
 *  the technician card with chat (a job card carries an id at most, and there
 *  is no customer chat channel, G-18), and the intake photos, fuel level and
 *  signature the check-in board draws — none is readable by a customer. */
export function CustomerAppServiceTracking() {
  const { t, rtl, language } = usePreferences()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const work = useCustomerWork()
  const rows = jobs as readonly JobRow[]
  /* Row scope is the server's, same as every other customer-app screen: the
   * jobs a customer session gets back are already theirs. */
  const active = rows.find(isInProgress) ?? rows.find((row) => !isDone(row))
  /* The approval belongs to this job, not to any job: matched on the card's
   * code, which is the job card number the jobs collection shows as `id`. */
  const waiting = cardAwaitingApproval(work.data?.cards.filter((card) => card.code === active?.id))
  const open = useOpenApproval(waiting)

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  if (!active) {
    return (
      <>
        <AppScreenTitle back="/customer-app/home" title={t('Service Tracking')} />
        <EmptyState
          icon="Radio"
          title={t('No active service')}
          description={t('A job in progress on one of your vehicles appears here.')}
        />
      </>
    )
  }

  /* The stage the car is in is reached but not complete, so only the stages
   * before it count as done. */
  const reached = railIndexFor(active.stage)
  const eta = !active.etaPaused && active.etaAt ? formatTime(active.etaAt, language) : null
  const stageLabel = WORKSHOP_STAGES[reached] ?? WORKSHOP_STAGES[0]

  return (
    <>
      <AppScreenTitle
        back="/customer-app/home"
        title={t('Service Tracking')}
        caption={
          <span dir="ltr" className="font-mono text-xs text-on-navy-muted">
            {active.id}
          </span>
        }
      >
        <section
          aria-labelledby="tracking-car"
          className="flex items-center justify-between gap-3 rounded-xl border border-navy-line bg-navy-raised p-3.5"
        >
          <div className="min-w-0">
            <p className="m-0 text-xs text-on-navy-muted">{t('Expected ready')}</p>
            <p className="m-0 font-display text-xl font-bold text-on-navy" dir={eta ? 'ltr' : undefined}>
              {eta ?? (active.etaPaused ? t('Paused') : '—')}
            </p>
            <h2 id="tracking-car" className="m-0 truncate text-xs font-normal text-on-navy-idle">
              {active.veh}
            </h2>
          </div>
          <StatusChip tone={waiting ? 'attention' : 'progress'}>{waiting ? t('Awaiting your approval') : t(stageLabel)}</StatusChip>
        </section>
      </AppScreenTitle>

      {waiting ? (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => open.mutate()}
            disabled={open.isPending}
            aria-busy={open.isPending}
            aria-label={t('Review and approve')}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-salis-orange bg-card p-3.5 text-start text-heading focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-orange-tint text-orange-ink">
              <Icon name="AlertTriangle" size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">{t('Approval needed')}</span>
              <span className="block text-xs text-muted">
                {t('An estimate is waiting for your approval.')}{' '}
                <span dir="ltr" className="font-mono">
                  {waiting.approval?.estimateCode}
                </span>
              </span>
            </span>
            <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={20} className="flex-shrink-0 text-link" />
          </button>
          {open.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {failureText(open.error, t) ?? t('The approval page could not be opened.')}
            </p>
          ) : null}
        </div>
      ) : null}

      <section aria-labelledby="tracking-progress" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <h2 id="tracking-progress" className="m-0 text-[15px] font-bold text-heading">
          <Bilingual en="Progress" inline />
        </h2>
        <p className="m-0 text-xs text-muted">
          <span dir="ltr" className="font-mono">
            {reached} / {WORKSHOP_STAGES.length}
          </span>{' '}
          {t('stages complete')}
        </p>
        <StageRail reached={reached} waiting={!!waiting} />
      </section>

      {active.odometerKm != null ? (
        <section aria-labelledby="tracking-checkin" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
          <h2 id="tracking-checkin" className="m-0 text-[15px] font-bold text-heading">
            <Bilingual en="Check-in" inline />
          </h2>
          <dl className="m-0">
            <dt className="text-xs text-muted">{t('Odometer')}</dt>
            <dd className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">
              {active.odometerKm.toLocaleString('en-US')} km
            </dd>
          </dl>
        </section>
      ) : null}
    </>
  )
}

/** The board's vertical stage rail: a done stage is a blue dot with a tick,
 *  the stage the car is in is orange (an exclamation while it waits on the
 *  customer, its number otherwise), and the stages to come are outlined. */
function StageRail({ reached, waiting }: { reached: number; waiting: boolean }) {
  const { t } = usePreferences()
  return (
    <ol aria-label={t('Progress')} className="m-0 flex list-none flex-col p-0">
      {WORKSHOP_STAGES.map((stage, index) => {
        const done = index < reached
        const now = index === reached
        const last = index === WORKSHOP_STAGES.length - 1
        return (
          <li key={stage} aria-current={now ? 'step' : undefined} className="flex gap-3">
            <div className="flex w-6 flex-shrink-0 flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'box-border flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                  done
                    ? 'bg-salis-blue text-white'
                    : now
                      ? 'bg-salis-orange text-on-orange'
                      : 'border-2 border-border bg-card text-muted'
                )}
              >
                {done ? <Icon name="Check" size={14} strokeWidth={3} /> : now && waiting ? '!' : <span dir="ltr">{index + 1}</span>}
              </span>
              {!last ? (
                <span aria-hidden="true" className={cn('min-h-5 w-0.5 flex-1', done ? 'bg-salis-blue' : 'bg-border')} />
              ) : null}
            </div>
            <div className="flex-1 pb-4">
              <span
                className={cn(
                  'text-sm',
                  done ? 'font-semibold text-heading' : now ? 'font-bold text-orange-ink' : 'text-muted'
                )}
              >
                {t(stage)}
              </span>
              <span className="sr-only">
                {' — '}
                <span>{done ? t('Done') : now ? t('In progress') : t('Pending')}</span>
              </span>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// ── Wallet · Orders · Marketplace · Notifications · Insurance ────────────────
// Graduated to their own files in BLK-013 (pack AH1) and the NS7 portal slice,
// each on a real source: `CustomerAppWallet.tsx`, `CustomerAppOrders.tsx`,
// `CustomerAppMarketplace.tsx`, `CustomerAppNotifications.tsx` and
// `CustomerAppInsurance.tsx`.

// ── Profile ─────────────────────────────────────────────────────────────────
/** `CustomerApp.Profile.dc.html` — "My account". The account section (read and
 *  edit) and the erasure request live in `./CustomerAppProfile` — the file
 *  crossed its 1000-line ceiling with them in it, and their header carries the
 *  full account-and-erasure story. What stays here is the frame the board
 *  draws: the avatar row, the menu rows (every destination a real screen) and
 *  the logout. The two panels mount by name, so the registry credits this
 *  screen with exactly the reads they make. */
export function CustomerAppProfile() {
  const { t } = usePreferences()
  const { userName, roleLabel, signOut } = useSession()
  const navigate = useNavigate()

  return (
    <>
      <div className="flex flex-col items-center gap-2 py-3">
        <Avatar name={userName} size={64} />
        <p className="text-sm font-bold text-heading">{userName}</p>
        <p className="text-xs text-muted">{roleLabel}</p>
      </div>

      <CustomerAppAccount />

      <AppListRow icon="Wallet" title={t('Wallet')} onClick={() => navigate('/customer-app/wallet')} />
      <AppListRow icon="Package" title={t('My Orders')} onClick={() => navigate('/customer-app/orders')} />
      <AppListRow icon="Bell" title={t('Notifications')} onClick={() => navigate('/customer-app/notifications')} />
      <AppListRow icon="Shield" title={t('Insurance')} onClick={() => navigate('/customer-app/insurance')} />
      <AppListRow icon="Banknote" title={t('Loans')} onClick={() => navigate('/customer-app/loans')} />
      <AppListRow
        icon="LogOut"
        tone="orange"
        title={t('Logout')}
        onClick={() => {
          signOut()
          navigate('/login', { replace: true })
        }}
      />

      <ProfileErasure />
      <DeleteAccountSection compact customer />
    </>
  )
}
