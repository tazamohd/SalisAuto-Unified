import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  AppListRow,
  AppActionBar,
  AppSection,
} from '@/components/shell/CustomerAppShell'
import { DeleteAccountSection } from '@/components/account/DeleteAccount'
import { Avatar } from '@/components/ui/Avatar'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { MonoId } from '@/components/ui/MonoId'
import { PlateTag } from '@/components/ui/PlateTag'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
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
export function CustomerAppHome() {
  const { t, rtl } = usePreferences()
  const { userName } = useSession()
  const navigate = useNavigate()
  const vehicles = useCollection('vehicles')
  const jobs = useCollection('jobs')
  const appointments = useCollection('appointments')

  if (vehicles.isLoading || jobs.isLoading || appointments.isLoading) return <Loading label="Loading..." />
  const failed = vehicles.isError ? vehicles : jobs.isError ? jobs : appointments.isError ? appointments : null
  if (failed) {
    return (
      <ErrorState
        description={failed.error?.message}
        onRetry={() => {
          void vehicles.refetch()
          void jobs.refetch()
          void appointments.refetch()
        }}
      />
    )
  }

  const vehicleRows = vehicles.data ?? []
  const jobRows = (jobs.data ?? []) as readonly JobRow[]
  const inService = vehicleRows.find((v) => v.status === 'service')
  const vehicle = inService ?? vehicleRows[0]
  /* Row scope is the server's: the jobs a customer session gets back are
   * already theirs. */
  const activeJob = jobRows.find(isInProgress) ?? jobRows.find((row) => !isDone(row))
  const next = nextAppointment(appointments.data ?? [])

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar name={userName} size={40} />
        <div className="min-w-0">
          <Bilingual en="Welcome back" className="block" size="sm" />
          <p className="m-0 truncate text-sm font-bold text-heading">{userName}</p>
        </div>
      </div>

      {vehicle ? (
        <Card dense className="flex items-center gap-3">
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
        </Card>
      ) : (
        <EmptyState
          icon="Car"
          title={t('No vehicles yet')}
          description={t('Vehicles are registered by the workshop. Ask them to add one and it appears here.')}
        />
      )}

      {activeJob ? (
        <Card dense className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Bilingual en="Active Service" as="h2" className="block" />
            <MonoId id={activeJob.id} />
          </div>
          <StageProgressBar current={railIndexFor(activeJob.stage) + 1} className="px-0" />
          <button
            type="button"
            onClick={() => navigate('/customer-app/service-tracking')}
            aria-label={t('Track service')}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <Bilingual en="Track service" inline />
            <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={16} />
          </button>
        </Card>
      ) : null}

      <Card dense className="flex flex-col gap-1">
        <Bilingual en="Next appointment" as="h2" className="block" />
        {next ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="m-0 truncate text-sm text-body">{t(next.svc)}</p>
              <p className="m-0 truncate text-xs text-muted">{`${t(next.time)} · ${t(next.veh)}`}</p>
            </div>
            <StatusChip tone={toneOf(next.status)}>{t(next.status[0].toUpperCase() + next.status.slice(1))}</StatusChip>
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">{t('No upcoming appointment')}</p>
        )}
      </Card>

      <AppSection
        title={t('My Vehicles')}
        action={
          <button
            type="button"
            onClick={() => navigate('/customer-app/garage')}
            className="min-h-[44px] cursor-pointer border-none bg-transparent px-2 font-action text-xs font-semibold text-link focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            {t('View All')}
          </button>
        }
      />
      {vehicleRows.slice(0, 3).map((v) => (
        <AppListRow
          key={v.plate}
          icon="Car"
          title={t(v.make)}
          subtitle={<PlateTag plate={v.plate} className="border-none px-0" />}
          onClick={() => navigate('/customer-app/garage')}
          trailing={v.status === 'service' ? <StatusChip tone="progress">{t('In Service')}</StatusChip> : null}
        />
      ))}

      <AppActionBar>
        <Button variant="primary" size="lg" className="flex-1" onClick={() => navigate('/customer-portal/booking')}>
          <Icon name="CalendarPlus" size={18} />
          <Bilingual en="Book service" ar="حجز موعد" inline subClassName="text-on-orange" />
        </Button>
      </AppActionBar>
    </>
  )
}

// ── Garage ──────────────────────────────────────────────────────────────────
export function CustomerAppGarage() {
  const { t } = usePreferences()
  const { data: vehicles = [], isLoading, isError, error, refetch } = useCollection('vehicles')

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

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

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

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

export function CustomerAppServiceTracking() {
  const { t } = usePreferences()
  const { data: jobs = [], isLoading, isError, error, refetch } = useCollection('jobs')
  const rows = jobs as readonly JobRow[]
  /* Row scope is the server's, same as every other customer-app screen: the
   * jobs a customer session gets back are already theirs. */
  const active = rows.find(isInProgress) ?? rows.find((row) => !isDone(row))

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  if (!active) {
    return (
      <>
        <AppSection title={t('Service Tracking')} />
        <EmptyState
          icon="Radio"
          title={t('No active service')}
          description={t('A job in progress on one of your vehicles appears here.')}
        />
      </>
    )
  }

  const steps = timelineFor(active.stage)
  const done = steps.filter((step) => step.done).length

  return (
    <>
      <Card dense className="flex flex-col gap-2">
        <Bilingual en="Active Service" as="h2" className="block" />
        <div className="flex items-center justify-between gap-2">
          <p className="m-0 min-w-0 truncate text-sm font-semibold text-heading">{t(active.veh)}</p>
          <MonoId id={active.id} />
        </div>
        <StageProgressBar current={Math.min(railIndexFor(active.stage) + 1, steps.length)} className="px-0" />
        <p className="m-0 text-xs text-muted">
          <span dir="ltr" className="font-mono">
            {done} / {steps.length}
          </span>{' '}
          {t('stages complete')}
        </p>
      </Card>

      <AppSection title={t('Progress')} />
      <Card dense>
        <Timeline steps={steps} />
      </Card>
    </>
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

      <AppListRow icon="Wallet" title={t('Wallet')} onClick={() => navigate('/customer-app/wallet')} />
      <AppListRow icon="Package" title={t('My Orders')} onClick={() => navigate('/customer-app/orders')} />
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

      <div className="mt-4">
        <DeleteAccountSection compact />
      </div>
    </>
  )
}
