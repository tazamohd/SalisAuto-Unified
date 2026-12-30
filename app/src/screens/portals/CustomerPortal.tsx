import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { Link } from 'react-router'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { PlateTag } from '@/components/ui/PlateTag'
import { MonoId } from '@/components/ui/MonoId'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { Icon } from '@/components/ui/Icon'
import { MaybeHiddenMoney, Money, parseSar } from '@/components/ui/Money'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceIsLate } from '@/screens/finance/invoice-status'
import { InvoiceStatusBadge } from '@/screens/registry/badges'
import { useCollection } from '@/data/useCollection'
import { railIndexFor, type JobRow } from '@/screens/workshop/stages'
import {
  isDone,
  isInProgress,
  todayIso,
  type AppointmentRow,
  type EstimateRow,
  type InvoiceRow,
  type VehicleRow,
} from './portal-data'

/** The customer's home — `CustomerPortal.dc.html`: the active service with its
 *  stage rail, quick actions, the pending estimate, their vehicles, upcoming
 *  appointments and recent invoices with real balances.
 *
 *  Self-scope does the filtering: a customer principal reads their records and
 *  nothing else, because the server's RLS says so — this screen never trims a
 *  list by identity itself. Staff roles holding `portalcustomer: v` have a
 *  wider scope, so `CustomerOwnPortal` tells them whose portal this is and
 *  nothing is read.
 *
 *  That was a description of intent rather than of behaviour until
 *  `server/drizzle/0014_customer_id_link.sql`. The `self` scope narrowed by
 *  branch and by the technician-assignment columns, and neither is the
 *  customer, so the five reads below would have returned the whole branch's
 *  vehicles and none of the customer's own job cards. What hid that was the
 *  matrix: the role held `v` on nothing here, so all five answered 403 and this
 *  screen rendered four error alerts instead. The grants and the policy landed
 *  together, and `server/tests/customer-self-scope.test.ts` is what says so.
 *
 *  The design's "Approve" button on the pending estimate is deliberately not
 *  here: `POST /estimates/:id/approve` demands `estimates: a`, which the
 *  customer role does not hold, so the button would 403 for the exact audience
 *  it is drawn for. The estimate shows with its amount and status; the approve
 *  affordance returns when the server grows a customer-approval path (recorded
 *  in the tranche report). */
export function CustomerPortal() {
  return (
    <CustomerOwnPortal>
      <CustomerPortalRecords />
    </CustomerOwnPortal>
  )
}

function CustomerPortalRecords() {
  const { t } = usePreferences()
  const { userName } = useSession()
  const isMobile = useIsMobile()

  const vehicles = useCollection('vehicles')
  const appointments = useCollection('appointments')
  const invoices = useCollection('invoices')
  const jobs = useCollection('jobs')
  const estimates = useCollection('estimates')

  const jobRows = (jobs.data ?? []) as readonly JobRow[]
  const active = jobRows.find(isInProgress) ?? jobRows.find((row) => !isDone(row) && row.st !== 'cancelled')

  /* "Pending" for a customer is an estimate that has been *sent* to them and
   * not yet approved — the vocabulary the estimates collection actually uses. */
  const pending = ((estimates.data ?? []) as readonly EstimateRow[]).find(
    (row) => row.status === 'sent'
  )

  const today = todayIso()
  const upcoming = ((appointments.data ?? []) as readonly AppointmentRow[]).filter(
    (row) => !row.scheduledDate || row.scheduledDate >= today
  )

  const vehicleRows = (vehicles.data ?? []) as readonly VehicleRow[]
  const invoiceRows = ((invoices.data ?? []) as readonly InvoiceRow[]).slice(0, 5)

  return (
    <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-4">
      {isMobile ? (
        <MobilePageHeader icon="Home" title={`${t('Hi')}, ${userName}`} subtitle={t('Your service journey')} />
      ) : (
        <PageHeader icon="Home" title={`${t('Hi')}, ${userName}`} subtitle={t('Your service journey')} />
      )}

      {/* Active service — the stage bar. */}
      {jobs.isLoading ? (
        <Loading label="Loading your service..." />
      ) : jobs.isError ? (
        <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      ) : active ? (
        <ActiveServiceCard job={active} />
      ) : (
        <Card className="p-5">
          <EmptyState
            icon="Car"
            title={t('No active service')}
            description={t('When your vehicle is in the workshop, its progress appears here.')}
            action={
              <Link
                to="/customer-portal/booking"
                className="font-action text-[13px] font-medium"
              >
                {t('Book Appointment')}
              </Link>
            }
          />
        </Card>
      )}

      {/* Quick actions — every tile leads somewhere real. */}
      <nav aria-label={t('Quick Actions')} className="grid grid-cols-3 gap-2">
        <QuickAction to="/customer-portal/booking" icon="Calendar" label="Book" />
        <QuickAction to="/customer-portal/vehicles" icon="Car" label="Vehicles" />
        <QuickAction to="#invoices" icon="Receipt" label="Invoices" />
      </nav>

      {/* Pending estimate, when there is one. */}
      {pending ? (
        /* On a phone the advisor note drops under the amount, full width,
         * instead of squeezing the estimate into a narrow middle column. */
        <Card tint="orange" dense className={isMobile ? 'flex flex-wrap items-center gap-3' : 'flex items-center gap-3'}>
          <span className="flex flex-shrink-0 rounded-lg bg-card p-2.5 text-orange-ink">
            <Icon name="Receipt" size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-heading">{t('Pending Estimate')}</p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {pending.veh} · <span dir="ltr">{pending.id}</span>
            </p>
          </div>
          <div className={isMobile ? 'contents' : 'flex flex-col items-end gap-1'}>
            <MaybeHiddenMoney
              halalas={pending.totalHalalas}
              amount={pending.amount}
              className="text-sm font-extrabold text-heading"
            />
            <span className={isMobile ? 'w-full text-xs text-muted' : 'text-xs text-muted'}>
              {t('Your advisor will confirm approval with you.')}
            </span>
          </div>
        </Card>
      ) : null}

      {/* My vehicles — the design's horizontal card strip. */}
      <h2 id="vehicles" className="scroll-mt-16 font-display text-[13px] font-bold text-heading">
        {t('My Vehicles')}
      </h2>
      {vehicles.isLoading ? (
        <Loading inline label="Loading vehicles..." />
      ) : vehicles.isError ? (
        <ErrorState
          description={vehicles.error?.message}
          onRetry={() => void vehicles.refetch()}
        />
      ) : vehicleRows.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon="Car"
            title={t('No vehicles on file')}
            description={t('Vehicles registered to you appear here.')}
          />
        </Card>
      ) : (
        <ul
          className={
            isMobile
              ? '-mx-1 m-0 flex list-none gap-2.5 overflow-x-auto p-0 px-1 pb-1'
              : 'm-0 grid list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4'
          }
          aria-label={t('My Vehicles')}
          // A horizontal scroller has to be reachable from the keyboard.
          tabIndex={0}
        >
          {vehicleRows.map((vehicle, index) => (
            <li
              key={vehicle._id ?? `${vehicle.plate}-${index}`}
              className="flex min-w-[200px] flex-shrink-0 flex-col gap-2 rounded-xl border border-border bg-card p-3.5"
            >
              <div className="flex items-center gap-2">
                <span className="flex flex-shrink-0 rounded-lg bg-salis-blue/[.08] p-1.5 text-salis-blue">
                  <Icon name="Car" size={14} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-heading">{vehicle.make}</p>
                  <p className="mt-0.5">
                    <PlateTag plate={vehicle.plate} />
                  </p>
                </div>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-muted">{t('Last Service')}</span>
                <span className="text-body">{vehicle.last ? t(vehicle.last) : '—'}</span>
              </div>
              <div className="flex justify-between gap-2 text-xs">
                <span className="text-muted">{t('Mileage')}</span>
                <span className="text-body" dir="ltr">
                  {vehicle.mileage}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Upcoming appointments. */}
      <h2 className="font-display text-[13px] font-bold text-heading">
        {t('Upcoming Appointments')}
      </h2>
      {appointments.isLoading ? (
        <Loading inline label="Loading appointments..." />
      ) : appointments.isError ? (
        <ErrorState
          description={appointments.error?.message}
          onRetry={() => void appointments.refetch()}
        />
      ) : upcoming.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon="Calendar"
            title={t('Nothing booked yet')}
            description={t('Your next visit appears here once you book it.')}
            action={
              <Link
                to="/customer-portal/booking"
                className="font-action text-[13px] font-medium"
              >
                {t('Book Appointment')}
              </Link>
            }
          />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {upcoming.map((slot, index) => (
            <li
              key={slot._id ?? `${t(slot.time)}-${index}`}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3"
            >
              <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-1.5 text-salis-blue">
                <Icon name="Calendar" size={14} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-heading">
                  {t(slot.svc)}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted">{slot.veh}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="font-mono text-xs font-semibold text-heading" dir="ltr">
                  {slot.scheduledDate ? `${slot.scheduledDate} · ${t(slot.time)}` : slot.time}
                </span>
                <StatusBadge value={slot.status} label={t(slot.status.replace(/_/g, ' '))} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Recent invoices, with the balance the server computed. */}
      <h2 id="invoices" className="scroll-mt-16 font-display text-[13px] font-bold text-heading">
        {t('Recent Invoices')}
      </h2>
      {invoices.isLoading ? (
        <Loading inline label="Loading invoices..." />
      ) : invoices.isError ? (
        <ErrorState
          description={invoices.error?.message}
          onRetry={() => void invoices.refetch()}
        />
      ) : invoiceRows.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon="Receipt"
            title={t('No invoices yet')}
            description={t('Invoices for your services appear here.')}
          />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {invoiceRows.map((invoice, index) => {
            const total =
              invoice.totalHalalas !== undefined
                ? invoice.totalHalalas / 100
                : parseSar(invoice.amount)
            const balance =
              invoice.balanceHalalas !== undefined ? invoice.balanceHalalas / 100 : undefined
            return (
              <li
                key={invoice._id ?? `${invoice.id}-${index}`}
                className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-3"
              >
                <span className="flex flex-shrink-0 rounded-lg bg-tint-bright p-1.5 text-salis-bright-ink">
                  <Icon name="Receipt" size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs font-semibold text-heading" dir="ltr">
                    {invoice.id}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {t('Due')} <span dir="ltr">{t(invoice.due)}</span>
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <Money sar={total} className="text-[13px] font-bold text-heading" />
                  {balance !== undefined && balance > 0 ? (
                    <span className="text-xs font-semibold text-orange-ink">
                      {t('Balance')} <Money sar={balance} bare className="text-xs" />
                    </span>
                  ) : null}
                  <InvoiceStatusBadge value={invoice.status} late={invoiceIsLate(invoice)} />
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** The active service: vehicle, job ID and the six-segment stage bar, filled
 *  to the record's stage (MASTER §5, §10). */
function ActiveServiceCard({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const reached = railIndexFor(job.stage)
  const steps = ['Check-In', 'Inspection', 'Estimate', 'Repair', 'QC', 'Pickup'] as const

  return (
    <Card dense role="region" aria-label={t('Active Service')} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Icon name="Car" size={18} className="text-blue-ink" />
        <Bilingual en="Active Service" as="h2" className="block flex-1" />
        <MonoId id={job.id} />
      </div>
      <div>
        <p className="m-0 text-base font-bold text-heading">{job.veh}</p>
        <p className="m-0 mt-0.5 text-xs capitalize text-muted">{t(job.svc.replace(/_/g, ' '))}</p>
      </div>
      <StageProgressBar current={reached + 1} total={steps.length} className="px-0" />
      <p className="m-0 text-xs text-muted">
        <span className="font-semibold text-orange-ink">{t(steps[Math.min(reached, steps.length - 1)])}</span>
        {' · '}
        <span dir="ltr" className="font-mono">
          {reached + 1} {t('of')} {steps.length}
        </span>
      </p>
      {reached >= 1 ? (
        <Link
          to={`/customer-portal/health-check-report?id=${encodeURIComponent(job.id)}`}
          className="flex min-h-[44px] items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3 text-xs font-semibold text-link no-underline hover:bg-row-hover hover:no-underline"
        >
          <Icon name="ClipboardCheck" size={14} />
          {t('View Vehicle Health Check')}
        </Link>
      ) : null}
    </Card>
  )
}

function QuickAction({ to, icon, label }: { to: string; icon: string; label: string }) {
  const { t } = usePreferences()
  const inPage = to.startsWith('#')

  const body = (
    <>
      <span className="flex rounded-lg bg-blue-tint p-2 text-blue-ink">
        <Icon name={icon} size={16} />
      </span>
      <span className="text-center font-action text-xs font-semibold text-body">
        {t(label)}
      </span>
    </>
  )
  const frame =
    'flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-1 py-3 no-underline transition-colors hover:border-salis-blue hover:no-underline'

  /* In-page anchors use a plain <a>: react-router treats `#…` as a route. */
  return inPage ? (
    <a href={to} className={frame}>
      {body}
    </a>
  ) : (
    <Link to={to} className={frame}>
      {body}
    </Link>
  )
}
