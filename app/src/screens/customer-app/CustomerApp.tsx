// Design: project/workshop-flow/CustomerHome.dc.html (Home) · CustomerJob.dc.html (Service tracking)
import type { ReactNode } from 'react'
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
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Money } from '@/components/ui/Money'
import { Timeline, type TimelineStep } from '@/components/ui/Timeline'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { EmptyState } from '@/components/ui/DataTable'
import { Loading, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { fromHalalas } from '@/screens/finance/money'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import { isDone, isInProgress } from '@/screens/portals/portal-data'
import { localIsoDate } from '@/screens/call-center/call-log'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDualDate, formatTime } from '@/lib/format'
import type { CustomerWorkCard } from '@/data/repository'
import { AppScreenTitle, failureText } from './bits'
import { ApprovalPrompt, cardAwaitingApproval, useCustomerWork, useOpenApproval } from './work'
import { CustomerAppAccount, ProfileErasure } from './CustomerAppProfile'

/** The eleven customer-app screens. They render inside `CustomerAppShell`,
 *  which supplies the 430px frame, header and bottom tab bar. */

/** A plain statement about what this surface cannot do, and who does it
 *  instead.
 *
 *  Four buttons on these screens used to navigate to the route they were
 *  already on — "Add Vehicle", "Apply for Finance", "Policy Documents" and
 *  "File a Claim" — so each rendered as a working control and did nothing. That
 *  is the same failure as a fabricated value, told with a handler instead of a
 *  constant: the control looks capable, the customer acts on it, and nothing
 *  happens. It is worse than saying nothing, because a button invites the click.
 *
 *  None of the three could simply be re-pointed: a customer holds `v` on
 *  `vehicles` and no grant at all on `insurance`, and no `loans` module exists
 *  in the matrix — so there is no screen to send them to that would not answer
 *  403. The honest control is therefore no control, plus the sentence a customer
 *  actually needs: who can do this for them.
 *
 *  Deliberately not a `GapCard`/`ConnectApi` gap marker. Those tell the registry
 *  a screen renders *no* real data, and these screens do — `vehicles`,
 *  `insurancePolicies` and `loanContracts` are real reads. This is one missing
 *  action on an otherwise data-backed screen, so it must not reclassify it. */
function AppNote({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 rounded-xl border border-border bg-inset px-3.5 py-3 text-xs leading-relaxed text-muted">
      {children}
    </p>
  )
}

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
/** `CustomerHome{,.Dark}.dc.html` — the customer's first screen.
 *
 *  Top to bottom, as the board draws it: the greeting with today in both
 *  calendars, the car in the workshop with its stage rail, the orange
 *  approval card when the server says an estimate waits on this customer,
 *  three shortcuts, the vehicles list, and the next booking.
 *
 *  Where the board and the data part ways, the data wins:
 *  - **Ready-by time** is the job card's own `etaAt` (CC-08), shown only while
 *    it is set and not paused. Nothing is estimated here.
 *  - **The third shortcut** is the garage, not the board's "workshop chat":
 *    there is no customer-to-workshop chat channel (G-18), and a tile that
 *    opens nothing is a control over a capability the system lacks. The
 *    garage lost its tab to the board's Invoices tab, so this keeps it one
 *    tap from home.
 *  - **The maintenance suggestion** card is left out: nothing predicts a
 *    customer's next service. The next booking, which is real, takes its
 *    place at the foot of the screen. */

export function CustomerAppHome() {
  const { t, rtl, language } = usePreferences()
  const { userName } = useSession()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const vehicles = useCollection('vehicles')
  const jobs = useCollection('jobs')
  const appointments = useCollection('appointments')
  const work = useCustomerWork()

  /* The greeting is the session's, not a collection's, so it never waits on a
   * fetch: it draws on the first pass, with the loading or error state under it. */
  const today = formatDualDate(new Date())
  const greeting = (
    <div className="flex items-center gap-3">
      <Avatar name={userName} size={44} />
      <div className="min-w-0">
        <Bilingual en="Welcome back" className="block" size="sm" />
        <h1 className="m-0 truncate font-display text-[22px] font-bold text-heading">{userName}</h1>
        {today ? (
          <p className="m-0 truncate text-xs text-muted">
            {today.hijri} · <span dir="ltr" lang="en">{today.gregorian}</span>
          </p>
        ) : null}
      </div>
    </div>
  )

  /** The phone header: `MobilePageHeader` owns the page's one `h1`, and the
   *  greeting the app opens with sits under it as the avatar row — the same
   *  welcome line, the same name, the same date, composed for a phone. */
  const phoneHeader = (
    <>
      <MobilePageHeader icon="Home" title="Home" />
      <div className="flex items-center gap-3">
        <Avatar name={userName} size={44} />
        <div className="min-w-0">
          <Bilingual en="Welcome back" className="block" size="sm" />
          <p className="m-0 truncate text-[15px] font-semibold text-heading">{userName}</p>
          {today ? (
            <p className="m-0 truncate text-xs text-muted">
              {today.hijri} · <span dir="ltr" lang="en">{today.gregorian}</span>
            </p>
          ) : null}
        </div>
      </div>
    </>
  )

  if (vehicles.isLoading || jobs.isLoading || appointments.isLoading) {
    return (
      <>
        {isMobile ? phoneHeader : greeting}
        <Loading label="Loading..." />
      </>
    )
  }
  const failed = vehicles.isError ? vehicles : jobs.isError ? jobs : appointments.isError ? appointments : null
  if (failed) {
    return (
      <>
        {isMobile ? phoneHeader : greeting}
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

  /* The phone composition. The customer app is a 430px frame on every
   * viewport, so this is the layout that actually fits: the active job is one
   * card of labelled lines rather than a wide row, the three shortcuts are
   * full-width rows the finger lands on rather than three tiles across, and
   * the vehicles are cards instead of a list inside a section. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        {phoneHeader}

        {activeJob ? (
          <MobileCard>
            <MobileCardHeader
              title="Active Service"
              trailing={<StatusChip tone="progress">{t('In Service')}</StatusChip>}
            />
            <MonoId id={activeJob.id} className="text-xs font-normal text-muted" />
            <MobileCardRow label="Vehicle" value={activeJob.veh} />
            {serviced && serviced.make === activeJob.veh ? (
              <MobileCardRow label="Plate" value={<span dir="ltr">{serviced.plate}</span>} />
            ) : null}
            {eta ? (
              <MobileCardRow label="Expected ready" value={<span dir="ltr">{eta}</span>} />
            ) : null}
            <ol aria-label={t('Service stages')} className="m-0 grid list-none grid-cols-6 gap-1 p-0">
              {WORKSHOP_STAGES.map((stage, index) => (
                <li key={stage} className="flex min-w-0 flex-col items-center gap-1 text-center">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-1.5 w-full rounded-full',
                      index < reached ? 'bg-salis-blue' : index === reached ? 'bg-salis-orange' : 'bg-border'
                    )}
                  />
                  <span
                    aria-current={index === reached ? 'step' : undefined}
                    className={cn(
                      'truncate text-[11px] leading-tight',
                      index <= reached ? 'font-semibold text-heading' : 'text-muted'
                    )}
                  >
                    {t(stage)}
                  </span>
                </li>
              ))}
            </ol>
            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => navigate('/customer-app/service-tracking')}
            >
              <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} />
              {t('Track service')}
            </Button>
          </MobileCard>
        ) : null}

        {waiting ? <ApprovalPrompt card={waiting} /> : null}

        <nav aria-label={t('Shortcuts')}>
          <MobileList>
            <HomeShortcut icon="CalendarPlus" label="Book Service" to="/customer-portal/booking" />
            <HomeShortcut icon="Receipt" label="Invoices" to="/customer-app/orders" />
            <HomeShortcut icon="Car" label="My Garage" to="/customer-app/garage" />
          </MobileList>
        </nav>

        <div className="flex flex-col gap-2">
          <AppSection
            title={t('My Vehicles')}
            action={
              vehicleRows.length > 0 ? (
                <button
                  type="button"
                  onClick={() => navigate('/customer-app/garage')}
                  className="min-h-[44px] cursor-pointer border-none bg-transparent px-2 font-action text-xs font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
                >
                  {t('View All')}
                </button>
              ) : null
            }
          />
          {vehicleRows.length === 0 ? (
            <EmptyState
              icon="Car"
              title={t('No vehicles yet')}
              description={t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
            />
          ) : (
            <MobileList>
              {vehicleRows.slice(0, 3).map((v) => (
                <MobileCard key={v.plate}>
                  <MobileCardHeader
                    title={v.make}
                    trailing={
                      v.status === 'service' ? <StatusChip tone="progress">{t('In Service')}</StatusChip> : undefined
                    }
                  />
                  <MobileCardRow label="Plate" value={<span dir="ltr">{v.plate}</span>} />
                  {v.mileage ? (
                    <MobileCardRow label="Mileage" value={<span dir="ltr">{v.mileage}</span>} />
                  ) : null}
                </MobileCard>
              ))}
            </MobileList>
          )}
        </div>

        <MobileCard>
          <MobileCardHeader title="Next appointment" />
          {next ? (
            <>
              <MobileCardRow label="Service" value={next.svc} />
              <MobileCardRow label="Time" value={next.time} />
              <MobileCardRow label="Vehicle" value={next.veh} />
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-[13px] text-muted">{t('Status')}</span>
                <StatusChip tone={toneOf(next.status)}>
                  {t(next.status[0].toUpperCase() + next.status.slice(1))}
                </StatusChip>
              </div>
            </>
          ) : (
            <p className="m-0 text-[13px] text-body">{t('No upcoming appointment')}</p>
          )}
        </MobileCard>
      </div>
    )
  }

  return (
    <>
      {greeting}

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
              <p className="m-0 truncate text-[15px] font-semibold text-heading">{t(activeJob.veh)}</p>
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
          <ol aria-label={t('Service stages')} className="m-0 grid list-none grid-cols-6 gap-1 p-0">
            {WORKSHOP_STAGES.map((stage, index) => (
              <li key={stage} className="flex min-w-0 flex-col items-center gap-1 text-center">
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-1.5 w-full rounded-full',
                    index < reached ? 'bg-salis-blue' : index === reached ? 'bg-salis-orange' : 'bg-border'
                  )}
                />
                <span
                  aria-current={index === reached ? 'step' : undefined}
                  className={cn('truncate text-[11px] leading-tight', index <= reached ? 'font-semibold text-heading' : 'text-muted')}
                >
                  {t(stage)}
                </span>
              </li>
            ))}
          </ol>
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

      <nav aria-label={t('Shortcuts')} className="grid grid-cols-3 gap-2.5">
        <HomeTile icon="CalendarPlus" label="Book Service" to="/customer-portal/booking" />
        <HomeTile icon="Receipt" label="Invoices" to="/customer-app/orders" />
        <HomeTile icon="Car" label="My Garage" to="/customer-app/garage" />
      </nav>

      <section aria-labelledby="home-vehicles" className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="home-vehicles" className="m-0 text-[15px] font-bold text-heading">
            {t('My Vehicles')}
          </h2>
          {vehicleRows.length > 0 ? (
            <button
              type="button"
              onClick={() => navigate('/customer-app/garage')}
              className="min-h-[44px] cursor-pointer border-none bg-transparent px-2 font-action text-xs font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
            >
              {t('View All')}
            </button>
          ) : null}
        </div>
        {vehicleRows.length === 0 ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
          />
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {vehicleRows.slice(0, 3).map((v) => (
              <li key={v.plate} className="flex min-h-[60px] items-center justify-between gap-2 border-t border-border first:border-t-0">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-heading">{t(v.make)}</span>
                  <span className="block truncate text-xs text-muted">
                    <span dir="ltr">{v.plate}</span>
                    {v.mileage ? (
                      <>
                        {' · '}
                        <span dir="ltr">{v.mileage}</span>
                      </>
                    ) : null}
                  </span>
                </span>
                {v.status === 'service' ? <StatusChip tone="progress">{t('In Service')}</StatusChip> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="home-next" className="flex flex-col gap-1 rounded-xl border border-blue-tint-border bg-blue-tint p-4">
        <h2 id="home-next" className="m-0 text-xs font-semibold text-blue-ink">
          {t('Next appointment')}
        </h2>
        {next ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="m-0 truncate text-sm text-heading">{t(next.svc)}</p>
              <p className="m-0 truncate text-xs text-muted">{`${t(next.time)} · ${t(next.veh)}`}</p>
            </div>
            <StatusChip tone={toneOf(next.status)}>{t(next.status[0].toUpperCase() + next.status.slice(1))}</StatusChip>
          </div>
        ) : (
          <p className="m-0 text-sm text-heading">{t('No upcoming appointment')}</p>
        )}
      </section>
    </>
  )
}

/** One of the board's three shortcut tiles: 84px, an icon over a label. */
function HomeTile({ icon, label, to }: { icon: string; label: string; to: string }) {
  const { t } = usePreferences()
  return (
    <Link
      to={to}
      className="flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card p-2 text-center text-[13px] font-semibold text-heading no-underline hover:bg-row-hover hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
    >
      <Icon name={icon} size={22} className="text-salis-blue" />
      {t(label)}
    </Link>
  )
}

/** The phone's shortcut: the same destination as the tile, as a full-width row
 *  the finger lands on. Three tiles side by side is the board's desktop
 *  shape; on a phone they stack, so the target is a row rather than a third
 *  of the width. It stays a real link, so the route is in the markup. */
function HomeShortcut({ icon, label, to }: { icon: string; label: string; to: string }) {
  const { t, rtl } = usePreferences()
  return (
    <MobileCard>
      <Link
        to={to}
        className="flex min-h-[44px] items-center gap-3 text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
      >
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
          <Icon name={icon} size={18} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t(label)}</span>
        <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} className="flex-shrink-0 text-muted" />
      </Link>
    </MobileCard>
  )
}

// ── Garage ──────────────────────────────────────────────────────────────────
export function CustomerAppGarage() {
  const { t } = usePreferences()
  const { data: vehicles = [], isLoading, isError, error, refetch } = useCollection('vehicles')
  const isMobile = useIsMobile()

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  /* The phone composition: the page's own title, then one card per car with
   * its plate, mileage and last service as labelled lines — the wide row of
   * the desktop card, laid out as a stack. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <MobilePageHeader icon="Car" title="My Garage" />
        {vehicles.length === 0 ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
          />
        ) : (
          <MobileList>
            {vehicles.map((vehicle) => (
              <MobileCard key={vehicle.plate}>
                <MobileCardHeader
                  title={vehicle.make}
                  trailing={
                    vehicle.status === 'service' ? (
                      <StatusChip tone="progress">{t('In Service')}</StatusChip>
                    ) : undefined
                  }
                />
                <MobileCardRow label="Plate" value={<span dir="ltr">{vehicle.plate}</span>} />
                {vehicle.mileage ? (
                  <MobileCardRow
                    label="Mileage"
                    value={<span dir="ltr" className="font-mono">{vehicle.mileage}</span>}
                  />
                ) : null}
                <MobileCardRow label="Last Service" value={vehicle.last} />
              </MobileCard>
            ))}
          </MobileList>
        )}
        <AppNote>
          {t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
        </AppNote>
      </div>
    )
  }

  return (
    <>
      <Bilingual en="My Garage" as="h2" className="block" />
      {vehicles.length === 0 ? (
        <EmptyState
          icon="Car"
          title={t('No vehicles yet')}
          description={t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
        />
      ) : null}
      {vehicles.map((vehicle) => (
        <Card key={vehicle.plate} dense className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
              <Icon name="Car" size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold text-heading">{t(vehicle.make)}</p>
              <p className="m-0 mt-1">
                <PlateTag plate={vehicle.plate} />
              </p>
            </div>
            {vehicle.status === 'service' ? <StatusChip tone="progress">{t('In Service')}</StatusChip> : null}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted">
            <span dir="ltr" className="font-mono">
              {vehicle.mileage}
            </span>
            <span>
              {t('Last Service')}: {t(vehicle.last)}
            </span>
          </div>
        </Card>
      ))}
      {/* No "Add Vehicle" button. `vehicles` grants `customer` `v` and nothing
        * else — view, no create — so a customer cannot register a vehicle, and
        * no customer-facing create surface exists to send them to. The button
        * that used to sit here navigated to this same route, so it did nothing;
        * replacing a no-op with a route to a screen that would 403 is not an
        * improvement. What the customer needs to know is who *can* add one. */}
      <AppNote>
        {t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
      </AppNote>
    </>
  )
}

// ── Appointments ────────────────────────────────────────────────────────────
export function CustomerAppAppointments() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { data: appointments = [], isLoading, isError, error, refetch } = useCollection('appointments')
  const isMobile = useIsMobile()

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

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
          <MobileList>
            {appointments.slice(0, 4).map((appointment, index) => (
              <MobileCard key={`${appointment.plate}-${index}`}>
                <MobileCardHeader
                  title={appointment.svc}
                  trailing={
                    <StatusChip tone={toneOf(appointment.status)}>
                      {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
                    </StatusChip>
                  }
                />
                <MobileCardRow label="Time" value={appointment.time} />
                <MobileCardRow label="Vehicle" value={appointment.veh} />
                <MobileCardRow label="Plate" value={<span dir="ltr">{appointment.plate}</span>} />
              </MobileCard>
            ))}
          </MobileList>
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
      {appointments.slice(0, 4).map((appointment, index) => (
        <AppListRow
          key={`${appointment.plate}-${index}`}
          icon="Calendar"
          title={t(appointment.svc)}
          subtitle={`${t(appointment.time)} · ${t(appointment.veh)}`}
          trailing={
            <StatusChip tone={toneOf(appointment.status)}>
              {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
            </StatusChip>
          }
        />
      ))}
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
    </>
  )
}

// ── Service tracking ────────────────────────────────────────────────────────
/** The six workshop stages as a vertical rail, filled to wherever the job
 *  card's real `stage` is — same helper `JobDetail.tsx` uses server-side.
 *  No timestamps: the audit log holds when each transition happened and no
 *  endpoint exposes it to a client yet, so a stamp here would be invented. */
const STAGE_ICONS = ['ClipboardCheck', 'SearchCheck', 'Calculator', 'Wrench', 'ShieldCheck', 'Car'] as const

function timelineFor(stage: string | undefined): TimelineStep[] {
  const reached = railIndexFor(stage)
  return WORKSHOP_STAGES.map((label, index) => ({
    icon: STAGE_ICONS[index] ?? 'Circle',
    label,
    done: index <= reached,
  }))
}

/** `CustomerJob{,.Dark}.dc.html` — one job, tracked from the customer side.
 *
 *  The board's title row with the job card number, the car with its
 *  ready-by time, the stage timeline, and the orange "review the added item"
 *  action pinned at the foot when an estimate is waiting on the customer.
 *
 *  Left out, because no field holds them: per-stage times and notes, the
 *  inspection photos on a step, and the service-advisor card with call and
 *  chat. A job card carries an advisor id at most — no name or phone a
 *  customer may see — and there is no customer chat channel (G-18). */
export function CustomerAppServiceTracking() {
  const { t, language } = usePreferences()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const work = useCustomerWork()
  const isMobile = useIsMobile()
  const rows = jobs as readonly JobRow[]
  /* Row scope is the server's, same as every other customer-app screen: the
   * jobs a customer session gets back are already theirs. */
  const active = rows.find(isInProgress) ?? rows.find((row) => !isDone(row))
  /* The approval belongs to this job, not to any job: matched on the card's
   * code, which is the job card number the jobs collection shows as `id`. */
  const waiting = cardAwaitingApproval(work.data?.cards.filter((card) => card.code === active?.id))

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const steps = active ? timelineFor(active.stage) : []
  const done = steps.filter((step) => step.done).length
  const eta = active && !active.etaPaused && active.etaAt ? formatTime(active.etaAt, language) : null

  /* The phone composition. The back chevron and the two-line heading are the
   * app's own idiom and stay — this screen is reached from the home card —
   * but the car and the stage rail become two cards of labelled lines, which
   * is what a 430px frame carries without a wide row. */
  if (isMobile) {
    return (
      <div className="flex flex-col gap-3.5">
        <AppScreenTitle
          back="/customer-app/home"
          title={t('Service Tracking')}
          caption={active ? <MonoId id={active.id} className="text-xs font-normal text-muted" /> : undefined}
        />
        {!active ? (
          <EmptyState
            icon="Radio"
            title={t('No active service')}
            description={t('A job in progress on one of your vehicles appears here.')}
          />
        ) : (
          <>
            <MobileCard>
              <MobileCardHeader
                title="Active Service"
                trailing={active.etaPaused ? <StatusChip tone="neutral">{t('Paused')}</StatusChip> : undefined}
              />
              <MobileCardRow label="Vehicle" value={active.veh} />
              <MobileCardRow
                label="stages complete"
                value={
                  <span dir="ltr" className="font-mono">
                    {done} / {steps.length}
                  </span>
                }
              />
              {eta ? (
                <MobileCardRow label="Expected ready" value={<span dir="ltr">{eta}</span>} />
              ) : null}
            </MobileCard>

            <MobileCard>
              <MobileCardHeader title="Progress" />
              <Timeline steps={steps} />
            </MobileCard>

            {waiting ? <ReviewItemBar card={waiting} /> : null}
          </>
        )}
      </div>
    )
  }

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

  return (
    <>
      <AppScreenTitle back="/customer-app/home" title={t('Service Tracking')} caption={<MonoId id={active.id} className="text-xs font-normal text-muted" />} />

      <section aria-labelledby="tracking-car" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="min-w-0">
          <p className="m-0 text-xs text-muted">{t('Active Service')}</p>
          <h2 id="tracking-car" className="m-0 truncate text-[15px] font-bold text-heading">
            {t(active.veh)}
          </h2>
          <p className="m-0 mt-0.5 text-xs text-muted">
            <span dir="ltr" className="font-mono">
              {done} / {steps.length}
            </span>{' '}
            {t('stages complete')}
          </p>
        </div>
        {eta ? (
          <div className="flex-shrink-0 text-end">
            <p className="m-0 text-[11px] text-muted">{t('Expected ready')}</p>
            <p className="m-0 text-lg font-bold text-heading" dir="ltr">
              {eta}
            </p>
          </div>
        ) : active.etaPaused ? (
          <StatusChip tone="neutral">{t('Paused')}</StatusChip>
        ) : null}
      </section>

      <section aria-labelledby="tracking-progress" className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        <h2 id="tracking-progress" className="m-0 text-[15px] font-bold text-heading">
          {t('Progress')}
        </h2>
        <Timeline steps={steps} />
      </section>

      {waiting ? <ReviewItemBar card={waiting} /> : null}
    </>
  )
}

/** The board's pinned orange "Review item": opens the approval page through a
 *  freshly minted link, the same request the Orders work card makes. */
function ReviewItemBar({ card }: { card: CustomerWorkCard }) {
  const { t } = usePreferences()
  const open = useOpenApproval(card)
  return (
    <AppActionBar>
      <div className="flex flex-1 flex-col gap-1.5">
        <Button variant="primary" size="lg" className="w-full" onClick={() => open.mutate()} loading={open.isPending} disabled={open.isPending}>
          {t('Review and approve')}
        </Button>
        {open.isError ? (
          <p role="alert" className="m-0 text-xs text-orange-ink">
            {failureText(open.error, t) ?? t('The approval page could not be opened.')}
          </p>
        ) : null}
      </div>
    </AppActionBar>
  )
}

// ── Wallet · Orders · Marketplace · Notifications · Insurance ────────────────
// Graduated to their own files in BLK-013 (pack AH1) and the NS7 portal slice,
// each on a real source: `CustomerAppWallet.tsx`, `CustomerAppOrders.tsx`,
// `CustomerAppMarketplace.tsx`, `CustomerAppNotifications.tsx` and
// `CustomerAppInsurance.tsx`.

// ── Loans ───────────────────────────────────────────────────────────────────
/** Real endpoint: `GET /api/v1/loan-contracts`. Row scope is meant to be the
 *  server's, the same way `CustomerAppVehicles` reads `vehicles` — never
 *  trimmed by identity in the browser.
 *
 *  **That scoping does not exist yet.** The collection is gated on the
 *  `accounting` RBAC module, which has no `customer` entry in `PERMS` at all —
 *  unlike `vehicles`/`appointments`/`invoices`/`jobs`/`estimates`, which
 *  `rbac.ts`'s `PORTAL_SURFACE` comment names as exactly what the customer
 *  portal is scoped to read. A customer-role session hits a 403 here today,
 *  which is why `ErrorState` (not a fabricated contract) is what a real
 *  customer sees until the matrix carries a module — or a `customerId`-scoped
 *  grant — for loans. No `customerId` is filtered client-side either:
 *  `SessionUser` carries no customer-record id to filter by, and row scoping
 *  belongs on the server, not invented here. */
export function CustomerAppLoans() {
  const { t } = usePreferences()
  const { data: contracts = [], isLoading, isError, error, refetch } = useCollection('loanContracts')

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <>
      <AppSection title={t('Loans')} />
      {contracts.length === 0 ? (
        <EmptyState
          icon="Banknote"
          title={t('No active finance')}
          description={t('Vehicle finance and instalment plans appear here.')}
        />
      ) : (
        contracts.map((contract) => (
          <div
            key={contract._id ?? contract.contractNumber}
            className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
                {contract.contractNumber}
              </span>
              <StatusChip tone={toneOf(contract.status)}>
                {t(contract.status[0].toUpperCase() + contract.status.slice(1))}
              </StatusChip>
            </div>
            <p className="text-[13px] text-body">{t('Monthly instalment')}</p>
            <div className="flex items-center justify-between border-t border-border pt-2 text-xs text-muted">
              <span>{contract.start}</span>
              <Money sar={fromHalalas(contract.monthlyInstalmentHalalas)} className="font-semibold text-heading" />
            </div>
          </div>
        ))
      )}
      {/* No "Apply for Finance" button. It navigated to this same route, and
        * there is nothing to route it to: no finance application exists
        * anywhere — no endpoint, no table, and no `loans` module in the RBAC
        * enum at all (F-034). `loanContracts` is gated on `accounting`, which
        * has no `customer` entry, so the read above 403s for a real customer
        * session too. An apply button would be a control over a capability the
        * system does not have. */}
      <AppNote>
        {t('Finance is arranged with the workshop or a lender. Applications are not taken in this app.')}
      </AppNote>
    </>
  )
}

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
    </>
  )
}
