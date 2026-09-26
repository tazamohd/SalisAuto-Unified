import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AppHeroCard,
  AppListRow,
  AppSection,
} from '@/components/shell/CustomerAppShell'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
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
import { LiveOnlyNotice, PortalLoadError } from '@/screens/portals/portal-live'
import { customerChannelsApi } from '@/data/repository'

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
    <p className="m-0 rounded-[14px] border border-border bg-inset px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
      {children}
    </p>
  )
}

// ── Home ────────────────────────────────────────────────────────────────────
export function CustomerAppHome() {
  const { t } = usePreferences()
  const { userName } = useSession()
  const navigate = useNavigate()
  const { data: vehicles = [], isLoading, isError, error, refetch } = useCollection('vehicles')

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const inService = vehicles.find((v) => v.status === 'service')

  return (
    <>
      <div className="flex items-center gap-2.5">
        <Avatar name={userName} size={40} />
        <div className="min-w-0">
          <p className="text-xs text-muted">{t('Welcome back,')}</p>
          <p className="truncate text-sm font-bold text-heading">{userName}</p>
        </div>
      </div>

      {inService ? (
        <AppHeroCard icon="Wrench" label={t('Active Service')} value={t(inService.make)}>
          <p className="mt-1 text-xs opacity-90" dir="ltr">
            {inService.plate}
          </p>
          <button
            type="button"
            onClick={() => navigate('/customer-app/service-tracking')}
            className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-none bg-white/20 py-2 font-action text-xs font-semibold text-white focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {t('Track Service')}
            <Icon name="ArrowRight" size={13} />
          </button>
        </AppHeroCard>
      ) : null}

      <div className="grid grid-cols-4 gap-2">
        {[
          { icon: 'CalendarPlus', label: 'Book', to: '/customer-app/appointments' },
          { icon: 'ShoppingBag', label: 'Shop', to: '/customer-app/marketplace' },
          { icon: 'Wallet', label: 'Wallet', to: '/customer-app/wallet' },
          { icon: 'Shield', label: 'Insure', to: '/customer-app/insurance' },
        ].map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => navigate(action.to)}
            className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border border-border bg-card p-3 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            <span className="flex rounded-[10px] bg-salis-blue/[.08] p-2 text-salis-blue">
              <Icon name={action.icon} size={16} />
            </span>
            <span className="text-[10px] font-semibold text-body">{t(action.label)}</span>
          </button>
        ))}
      </div>

      <AppSection
        title={t('My Vehicles')}
        action={
          <button
            type="button"
            onClick={() => navigate('/customer-app/garage')}
            className="cursor-pointer border-none bg-transparent font-action text-xs font-semibold text-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {t('View All')}
          </button>
        }
      />
      {vehicles.slice(0, 3).map((vehicle) => (
        <AppListRow
          key={vehicle.plate}
          icon="Car"
          title={t(vehicle.make)}
          subtitle={vehicle.plate}
          onClick={() => navigate('/customer-app/garage')}
          trailing={
            vehicle.status === 'service' ? (
              <Badge background="var(--tint-bright)" color="var(--salis-blue-bright)">
                {t('In Service')}
              </Badge>
            ) : null
          }
        />
      ))}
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
      <AppSection title={t('My Garage')} />
      {vehicles.map((vehicle) => (
        <div
          key={vehicle.plate}
          className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] bg-salis-blue/[.08] text-salis-blue">
              <Icon name="Car" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-heading">{t(vehicle.make)}</p>
              <p className="font-mono text-[11px] text-muted" dir="ltr">
                {vehicle.plate}
              </p>
            </div>
            {vehicle.status === 'service' ? (
              <Badge background="var(--tint-bright)" color="var(--salis-blue-bright)">
                {t('In Service')}
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted">
            <span dir="ltr">{vehicle.mileage}</span>
            <span>
              {t('Last Service')}: {t(vehicle.last)}
            </span>
          </div>
        </div>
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
      {appointments.slice(0, 4).map((appointment, index) => (
        <AppListRow
          key={`${appointment.plate}-${index}`}
          icon="Calendar"
          title={t(appointment.svc)}
          subtitle={`${t(appointment.time)} · ${t(appointment.veh)}`}
          trailing={
            <Badge
              background={
                appointment.status === 'confirmed' ? 'var(--tint-blue)' : 'var(--tint-bright)'
              }
              color={appointment.status === 'confirmed' ? 'var(--salis-blue)' : 'var(--salis-blue-bright)'}
            >
              {t(appointment.status[0].toUpperCase() + appointment.status.slice(1))}
            </Badge>
          }
        />
      ))}
      {/* Goes to the form that actually books. This button used to navigate to
        * `/customer-app/appointments` — the route it is already on — so it was a
        * no-op: the customer-app surface offered a "Book Service" button and no
        * way to book. `portals/CustomerPortalBooking.tsx` is the one screen that
        * writes an appointment (real `vehicles` and `services`, taken slots
        * derived from real `appointments` on the chosen day, a real
        * `POST /appointments`), so this points there rather than growing a second
        * appointment-writer with its own idea of which bays are free. */}
      <Button
        size="lg"
        className="w-full"
        onClick={() => navigate('/customer-portal/booking')}
      >
        <Icon name="CalendarPlus" size={16} />
        {t('Book Service')}
      </Button>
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
      <AppHeroCard icon="Radio" label={t('Active Service')} value={t(active.veh)}>
        <p className="mt-1 text-xs opacity-90" dir="ltr">
          {active.id}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white"
            style={{ width: `${(done / steps.length) * 100}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] opacity-90">
          {done} / {steps.length} {t('stages complete')}
        </p>
      </AppHeroCard>

      <AppSection title={t('Progress')} />
      <div className="rounded-[14px] border border-border bg-card p-4">
        <Timeline steps={steps} />
      </div>
    </>
  )
}

// ── Wallet ──────────────────────────────────────────────────────────────────
/** The customer's own loyalty points and money on record (BLK-013 wave 2,
 *  pack AG), from `GET /portal/customer/wallet` — narrowed to this customer
 *  by `r_self`, never trimmed in the browser.
 *
 *  Nothing here is a stored balance. Points are the sum of the customer's own
 *  entries in the append-only loyalty ledger; their money value needs the
 *  workshop's configured point value (D-141) and is not shown without it.
 *  Invoiced, paid and outstanding are sums over the customer's own invoices,
 *  refunds over their own refunds. There is no stored credit, top-up or
 *  prepaid balance in this system, so none is claimed and no top-up is
 *  offered. Live only: a fixture build has no customer to show. */
export function CustomerAppWallet() {
  const { t } = usePreferences()
  const wallet = useQuery({
    queryKey: ['customer-app', 'wallet'],
    queryFn: () => customerChannelsApi!.wallet(),
    enabled: customerChannelsApi !== null,
  })

  if (customerChannelsApi === null) {
    return (
      <>
        <AppSection title={t('Wallet')} />
        <LiveOnlyNotice endpoint="portal/customer/wallet" />
      </>
    )
  }
  if (wallet.isLoading) return <Loading label="Loading..." />
  if (wallet.isError || !wallet.data) return <PortalLoadError error={wallet.error} onRetry={() => void wallet.refetch()} />
  const data = wallet.data
  if (!data.linked || !data.loyalty || !data.money) {
    return (
      <>
        <AppSection title={t('Wallet')} />
        <AppNote>{t('This account is not linked to a customer record yet. Ask the workshop to link it.')}</AppNote>
      </>
    )
  }
  const { loyalty, money } = data

  return (
    <>
      <AppHeroCard icon="Award" label={t('Loyalty points')} value={loyalty.balance.toLocaleString('en-US')}>
        <p className="mt-1 text-xs opacity-90">
          {loyalty.valueHalalas === null ? t('Point value not set by the workshop') : `${t('Worth')} ${sarLabel(loyalty.valueHalalas)}`}
        </p>
        {loyalty.tier ? (
          <p className="mt-1 text-xs opacity-90">
            {t('Tier')}: {loyalty.tier}
            {loyalty.nextTier ? ` · ${loyalty.nextTier.pointsToGo} ${t('points to')} ${loyalty.nextTier.name}` : ''}
          </p>
        ) : null}
      </AppHeroCard>
      {loyalty.earnConfigured ? null : (
        <AppNote>{t('The workshop has not started awarding points for paid invoices yet.')}</AppNote>
      )}

      <AppSection title={t('Money on record')} />
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: 'Invoiced', value: money.invoicedHalalas },
          { label: 'Paid', value: money.paidHalalas },
          { label: 'Outstanding', value: money.outstandingHalalas },
          { label: 'Refunded to you', value: money.refundedHalalas },
        ].map((cell) => (
          <div key={cell.label} className="rounded-[14px] border border-border bg-card p-3">
            <p className="m-0 text-[11px] text-muted">{t(cell.label)}</p>
            <p className="m-0 font-mono text-[13px] font-bold text-heading" dir="ltr">{sarLabel(cell.value)}</p>
          </div>
        ))}
      </div>
      {money.refundsPendingHalalas > 0 ? (
        <AppNote>{`${t('Refunds being processed')}: ${sarLabel(money.refundsPendingHalalas)}`}</AppNote>
      ) : null}

      <AppSection title={t('Points history')} />
      {data.entries.length === 0 ? (
        <EmptyState icon="Award" title={t('No points yet')} description={t('Points you earn on paid invoices appear here.')} />
      ) : (
        data.entries.map((e) => (
          <AppListRow
            key={e.id}
            icon={e.points > 0 ? 'Plus' : 'Minus'}
            iconTint={e.points > 0 ? undefined : 'var(--tint-orange)'}
            iconColor={e.points > 0 ? undefined : 'var(--salis-orange)'}
            title={t(WALLET_KIND[e.kind])}
            subtitle={[e.invoiceCode, e.createdAt?.slice(0, 10)].filter(Boolean).join(' · ')}
            trailing={
              <span dir="ltr" className="font-mono text-[13px] font-bold text-heading">
                {e.points > 0 ? `+${e.points}` : e.points}
              </span>
            }
          />
        ))
      )}

      {data.refunds.length > 0 ? (
        <>
          <AppSection title={t('Refunds')} />
          {data.refunds.map((r) => (
            <AppListRow
              key={r.id}
              icon="RotateCcw"
              title={`${r.code}${r.invoiceCode ? ` · ${r.invoiceCode}` : ''}`}
              subtitle={t(REFUND_STATE[r.status])}
              trailing={<span dir="ltr" className="font-mono text-[13px] font-bold text-heading">{sarLabel(r.amountHalalas)}</span>}
            />
          ))}
        </>
      ) : null}
      <AppNote>{t('There is no prepaid credit or top-up balance: payments are made against invoices at the workshop.')}</AppNote>
    </>
  )
}

const WALLET_KIND: Record<'earn' | 'redeem' | 'adjust' | 'expire', string> = {
  earn: 'Points earned',
  redeem: 'Points redeemed',
  adjust: 'Adjustment by the workshop',
  expire: 'Points expired',
}

const REFUND_STATE: Record<'requested' | 'approved' | 'paid' | 'rejected', string> = {
  requested: 'Requested',
  approved: 'Approved — being paid',
  paid: 'Refunded',
  rejected: 'Not approved',
}

function sarLabel(halalas: number): string {
  return `SAR ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(fromHalalas(halalas))}`
}

// ── Orders ──────────────────────────────────────────────────────────────────
/** The customer's own orders (BLK-013 wave 2, pack AG). No parts or product
 *  order exists in this system — there is no catalog checkout — so what a
 *  customer has ordered from the workshop is their work: each job card, with
 *  the invoice raised for it and what is still owed. Both lists are the
 *  customer's own, narrowed by `r_self` on `job_cards` and `invoices`. */
export function CustomerAppOrders() {
  const { t } = usePreferences()
  const jobs = useCollection('jobs')
  const invoices = useCollection('invoices')

  if (jobs.isLoading || invoices.isLoading) return <Loading label="Loading..." />
  if (jobs.isError) return <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
  if (invoices.isError) return <ErrorState description={invoices.error?.message} onRetry={() => void invoices.refetch()} />

  const jobRows = (jobs.data ?? []) as readonly (JobRow & { _id?: string; id: string; veh?: string; svc?: string; st?: string })[]
  const invoiceRows = (invoices.data ?? []) as readonly { _id?: string; id: string; status: string; jobCardId?: string | null; totalHalalas?: number; balanceHalalas?: number }[]
  const invoiceFor = (jobId: string | undefined) => invoiceRows.find((inv) => jobId && inv.jobCardId === jobId)
  const unlinked = invoiceRows.filter((inv) => !inv.jobCardId || !jobRows.some((j) => j._id === inv.jobCardId))

  return (
    <>
      <AppSection title={t('My Orders')} />
      {jobRows.length === 0 && invoiceRows.length === 0 ? (
        <EmptyState icon="Package" title={t('No orders yet')} description={t('Work the workshop does for you, and its invoice, appears here.')} />
      ) : null}
      {jobRows.map((job) => {
        const invoice = invoiceFor(job._id)
        return (
          <div key={job.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-heading">{t(job.veh ?? '')}</p>
                <p className="font-mono text-[11px] text-muted" dir="ltr">{job.id}</p>
              </div>
              <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t(ORDER_STATE[job.st ?? ''] ?? job.st ?? '')}</Badge>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted">
              <span>{invoice ? <span dir="ltr" className="font-mono">{invoice.id}</span> : t('Not invoiced yet')}</span>
              {invoice && invoice.totalHalalas !== undefined ? (
                <span dir="ltr" className="font-mono">
                  {sarLabel(invoice.totalHalalas)}
                  {invoice.balanceHalalas ? ` · ${t('owed')} ${sarLabel(invoice.balanceHalalas)}` : ''}
                </span>
              ) : null}
            </div>
          </div>
        )
      })}
      {unlinked.map((inv) => (
        <AppListRow
          key={inv.id}
          icon="Receipt"
          title={<span dir="ltr" className="font-mono">{inv.id}</span>}
          subtitle={t(inv.status)}
          trailing={inv.totalHalalas !== undefined ? <span dir="ltr" className="font-mono text-[12px]">{sarLabel(inv.totalHalalas)}</span> : undefined}
        />
      ))}
      <AppNote>{t('Parts and products are not sold online: there is no catalog checkout, so your orders are the work the workshop does for you.')}</AppNote>
    </>
  )
}

const ORDER_STATE: Record<string, string> = {
  pending: 'Waiting',
  in_progress: 'In progress',
  completed: 'Ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

// ── Marketplace ─────────────────────────────────────────────────────────────
/** What the workshop offers in the app (BLK-013 wave 2, pack AG): the priced
 *  service packages it chose to publish (`canned_jobs.customer_visible`), and
 *  nothing it did not — `r_self` hides every other package from a customer,
 *  in the database. Prices are the package's list price before VAT. There is
 *  no cart or online checkout: a package is booked through an appointment,
 *  which is where the button goes. Live only. */
export function CustomerAppMarketplace() {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const market = useQuery({
    queryKey: ['customer-app', 'marketplace'],
    queryFn: () => customerChannelsApi!.marketplace(),
    enabled: customerChannelsApi !== null,
  })

  if (customerChannelsApi === null) {
    return (
      <>
        <AppSection title={t('Marketplace')} />
        <LiveOnlyNotice endpoint="portal/customer/marketplace" />
      </>
    )
  }
  if (market.isLoading) return <Loading label="Loading..." />
  if (market.isError || !market.data) return <PortalLoadError error={market.error} onRetry={() => void market.refetch()} />

  return (
    <>
      <AppSection title={t('Marketplace')} />
      {market.data.offerings.length === 0 ? (
        <EmptyState icon="ShoppingBag" title={t('Nothing offered yet')} description={t('The workshop has not published any service packages to the app yet.')} />
      ) : (
        market.data.offerings.map((o) => (
          <div key={o.id} className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-heading">{rtl && o.nameAr ? o.nameAr : o.name}</p>
                {o.category ? <p className="text-[11px] text-muted">{o.category}</p> : null}
              </div>
              <span dir="ltr" className="font-mono text-[13px] font-bold text-salis-blue">{sarLabel(o.priceHalalas)}</span>
            </div>
            {o.description ? <p className="m-0 text-[12px] text-body">{o.description}</p> : null}
            <Button size="sm" variant="outline" onClick={() => navigate('/customer-app/appointments')}>
              <Icon name="CalendarPlus" size={13} />
              {t('Book an appointment')}
            </Button>
          </div>
        ))
      )}
      <AppNote>{t('Prices are before VAT. Packages are booked through an appointment; there is no online checkout.')}</AppNote>
    </>
  )
}

// ── Notifications ───────────────────────────────────────────────────────────
/** The customer's own notifications (BLK-013 wave 2, pack AG): the in-app
 *  messages the workshop's automation rules addressed to them
 *  (`customer_messages`, channel in_app) and the service desk's replies in
 *  their conversation (`portal_messages` by staff) — both narrowed by `r_self`
 *  to this customer. The workshop's own operational alerts stay staff-only.
 *  SMS and WhatsApp messages are not listed: whether they reached the phone is
 *  not recorded. Live only. */
export function CustomerAppNotifications() {
  const { t } = usePreferences()
  const feed = useQuery({
    queryKey: ['customer-app', 'notifications'],
    queryFn: () => customerChannelsApi!.notifications(),
    enabled: customerChannelsApi !== null,
  })

  if (customerChannelsApi === null) {
    return (
      <>
        <AppSection title={t('Notifications')} />
        <LiveOnlyNotice endpoint="portal/customer/notifications" />
      </>
    )
  }
  if (feed.isLoading) return <Loading label="Loading..." />
  if (feed.isError || !feed.data) return <PortalLoadError error={feed.error} onRetry={() => void feed.refetch()} />

  return (
    <>
      <AppSection title={t('Notifications')} />
      {feed.data.items.length === 0 ? (
        <EmptyState icon="Bell" title={t('No notifications')} description={t('Messages from the workshop and replies from the service desk appear here.')} />
      ) : (
        feed.data.items.map((item) => (
          <AppListRow
            key={item.id}
            icon={item.kind === 'service_desk_reply' ? 'MessageSquare' : 'Bell'}
            title={item.kind === 'service_desk_reply' ? `${t('Service desk')}${item.from ? ` · ${item.from}` : ''}` : t('From the workshop')}
            subtitle={
              <>
                <span className="block whitespace-pre-wrap text-body">{item.body}</span>
                <span dir="ltr" className="font-mono text-[10.5px]">{item.createdAt?.slice(0, 16).replace('T', ' ')}</span>
              </>
            }
          />
        ))
      )}
    </>
  )
}

// ── Insurance / loans ───────────────────────────────────────────────────────
/** Real endpoints: `GET /api/v1/insurance-policies`, `GET
 *  /api/v1/loan-contracts`. Row scope is meant to be the server's, the same
 *  way `CustomerAppVehicles` reads `vehicles` — never trimmed by identity in
 *  the browser.
 *
 *  **That scoping does not exist yet for these two.** Both collections are
 *  gated on the `accounting` RBAC module (F-034: "no real insurance or loans
 *  module in the RBAC matrix"), and `accounting` has no `customer` entry in
 *  `PERMS` at all — unlike `vehicles`/`appointments`/`invoices`/`jobs`/
 *  `estimates`, which `rbac.ts`'s `PORTAL_SURFACE` comment names as exactly
 *  what the customer portal is scoped to read. A customer-role session hits
 *  a 403 here today, which is why `ErrorState` (not a fabricated policy) is
 *  what a real customer sees until the matrix carries a module — or a
 *  `customerId`-scoped grant — for these two. No `customerId` is filtered
 *  client-side either: `SessionUser` carries no customer-record id to filter
 *  by, and row scoping belongs on the server, not invented here. */
export function CustomerAppInsurance() {
  const { t } = usePreferences()
  const { data: policies = [], isLoading, isError, error, refetch } = useCollection('insurancePolicies')

  if (isLoading) return <Loading label="Loading..." />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  if (policies.length === 0) {
    return (
      <>
        <AppSection title={t('Insurance')} />
        <EmptyState
          icon="Shield"
          title={t('No active policy')}
          description={t('Insurance cover for your vehicles appears here once a policy is on file.')}
        />
      </>
    )
  }

  const policy = policies.find((p) => p.status === 'active') ?? policies[0]

  return (
    <>
      <AppSection title={t('Insurance')} />
      <AppHeroCard icon="Shield" label={t('Active Policy')} value={policy.insurer}>
        <p className="mt-1 text-xs opacity-90">
          {t('Expires')} · {policy.end}
        </p>
      </AppHeroCard>
      <AppListRow icon="Car" title={policy.vehicleLabel} subtitle={policy.policyNumber} />
      {/* No "Policy Documents" or "File a Claim" row. Both navigated to this
        * same route, so both did nothing, and neither has a destination to be
        * pointed at: `insurance` grants `customer` the empty string — no access
        * at all — and `POST /insurance-claims` requires `insurance:c`, held by
        * owner, manager and accountant. Filing from here would need the matrix
        * to carry a customer grant (or a `customerId`-scoped one) first, which
        * is a permissions decision, not a routing fix. No document store or
        * download endpoint exists for a policy either. */}
      <AppNote>
        {t('Claims are filed by the workshop or your insurer, not from this app. Policy documents are not held here.')}
      </AppNote>
    </>
  )
}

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
            className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
                {contract.contractNumber}
              </span>
              <Badge
                background={contract.status === 'active' ? 'var(--tint-blue)' : 'var(--tint-bright)'}
                color={contract.status === 'active' ? 'var(--salis-blue)' : 'var(--salis-blue-bright)'}
              >
                {t(contract.status[0].toUpperCase() + contract.status.slice(1))}
              </Badge>
            </div>
            <p className="text-[13px] text-body">{t('Monthly instalment')}</p>
            <div className="flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted">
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
        iconTint="rgba(249,115,22,.08)"
        iconColor="var(--salis-orange)"
        title={t('Logout')}
        onClick={() => {
          signOut()
          navigate('/login', { replace: true })
        }}
      />
    </>
  )
}
