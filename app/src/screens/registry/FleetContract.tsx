// Design: project/workshop-flow/FleetAccount.dc.html
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useCollection, useRecord } from '@/data/useCollection'
import { isLive, vehicleCostApi } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { HalalasCell } from '@/screens/accounting/StatementViews'
import { FleetContractBadge, VehicleStatusBadge } from './badges'
import { rowId } from './writes'
import { FleetRenewModal } from './FleetRenewModal'
import { FleetRevisionModal } from './FleetRevisionModal'
import { FleetDecisionModal } from './FleetDecisionModal'
import {
  FleetPricingTiers,
  FleetUtilisationSla,
  FleetVersionHistory,
} from './FleetContractExtras'
import {
  fleetHref,
  monthOf,
  monthWindow,
  useCanReadFleetCosts,
  useFleetCosts,
  useFleetRef,
  fleetCustomersQuery,
  joinFleetVehicles,
  type FleetRow,
  type FleetVehicle,
} from './fleet-account'
import { fetchFleetMetrics, fetchFleetVersions } from '../crm/api'

/** Fleet account — drawn to `FleetAccount{,.Mobile}.dc.html` (the canvas's
 *  name; the registry's is `FleetContract`, PLAN.md §2 class A).
 *
 *  Desktop: breadcrumb, the fleet's identity card with its two links —
 *  the monthly statement and bulk maintenance, each a screen of its own now —
 *  the four key figures, the fleet's vehicles beside the balance and the
 *  contract, then the contract's history. Phone: `MobileSubHeader` over one
 *  scroller over `MobileActionBar`, whose primary is the board's «Plan
 *  maintenance»; `/fleet-contract` is in `OWNS_MOBILE_CHROME`.
 *
 *  Where each figure comes from:
 *
 *  - **Vehicles** and **Active Jobs** are the fleet row's own counts.
 *  - **This month** and **Cost per km** are `GET /vehicle-costs?fleetId=` —
 *    the server's sum over the fleet's vehicles for the calendar month, and
 *    over the whole record. Cost per km is absent, not zero, when no odometer
 *    distance was measured.
 *  - **Balance due** is the same report's outstanding total over the whole
 *    record (issued invoices, less what was paid and credited).
 *  - **Contract terms** are the fleet row's columns (F-027), the price list,
 *    utilisation and SLA are the contract versions (MM-06).
 *  - **Vehicles** are joined the one way the schema allows, through the
 *    fleet's customers (`joinFleetVehicles`).
 *
 *  Not drawn because nothing holds them (design gaps, see the port report):
 *  the auto-approve limit (no column anywhere in `schema.ts`), the fleet's
 *  monthly budget, its VAT number, the per-city split, the vehicles' "awaiting
 *  your approval" wording (the list shows the vehicle's own status), "Send
 *  statement" (no outbound statement exists), the contract PDF and the client
 *  portal preview (no fleet-manager portal exists).
 *
 *  Kept from the screen before the port, because the boards do not draw them
 *  and they are what this screen was for: Renew, Propose a revision, deciding
 *  a revision, and the honest service-history gap. Service history depends on
 *  a join that is not modelled (a job card is keyed to a vehicle by make, not
 *  to a fleet), so it keeps its empty state. Against the fixtures Renew
 *  refuses honestly with the "set VITE_API_URL" state rather than faking a
 *  renewal. */
type Fleet = FleetRow
type Vehicle = FleetVehicle

const TYPE_LABEL: Record<string, string> = {
  standard: 'Standard',
  premium: 'Premium',
  enterprise: 'Enterprise',
  custom: 'Custom',
}

/** Two letters for the identity card's mark, from the fleet's own name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline'
const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:text-salis-blue`
const LINK_PRIMARY = `${LINK_BUTTON} border-salis-orange bg-salis-orange text-on-orange`

function Figure({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-0.5 px-4 py-3.5">
      <span className="text-[13px] text-muted">{t(label)}</span>
      <span dir="ltr" className="text-start font-mono text-[22px] font-semibold text-heading rtl:text-end">
        {value}
      </span>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </Card>
  )
}

function Panel({ title, sub, action, children }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-2 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
          {t(title)}
          {sub ? <span className="text-xs font-normal text-muted">{sub}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

export function FleetContract() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const { can } = useSession()
  const ref = useFleetRef()
  const [renewing, setRenewing] = useState(false)
  const [proposing, setProposing] = useState(false)
  const [deciding, setDeciding] = useState<{ id: string; versionNo: number } | null>(null)

  const fleets = useRecord('fleets', ref, { naturalKey: (row) => row.name })
  const fleet = fleets.data as Fleet | undefined
  const fleetId = fleet ? rowId(fleet) : undefined

  /* The contract's history and its metrics are not a collection read — the
   * server assembles them from the version tables — so they are fetched from
   * the fleet's own routes. Without an API behind this build they stay idle
   * and the panels say so rather than inventing a history. */
  const versions = useQuery({
    queryKey: ['fleet-versions', fleetId],
    queryFn: () => fetchFleetVersions(fleetId as string),
    enabled: Boolean(fleetId) && isLive,
  })
  const metrics = useQuery({
    queryKey: ['fleet-metrics', fleetId],
    queryFn: () => fetchFleetMetrics(fleetId as string),
    enabled: Boolean(fleetId) && isLive,
  })

  /* The fleet → vehicles hop (`joinFleetVehicles`): its customers, then the
   * vehicles they own, read once the fleet id is known. */
  const fleetCustomers = useCollection('customers', fleetCustomersQuery(fleetId), { enabled: Boolean(fleetId) })
  const allVehicles = useCollection('vehicles', undefined, { enabled: Boolean(fleetId) })
  const vehiclesLoading = Boolean(fleetId) && (fleetCustomers.isLoading || allVehicles.isLoading)
  const canReadCosts = useCanReadFleetCosts()
  const thisMonth = useFleetCosts(fleetId, monthWindow(monthOf(new Date())), canReadCosts)
  const wholeRecord = useFleetCosts(fleetId, {}, canReadCosts)

  const backTo = '/fleet-management'
  const title = t('Fleet Contract')

  /* Loading, error and not-found share the frame the loaded account uses, so
   * the header and the way back are where they will be once it arrives. */
  const frame = (body: ReactNode, opts?: { heading?: string; subtitle?: string; bar?: ReactNode; crumb?: ReactNode }) =>
    isMobile ? (
      <>
        <MobileSubHeader
          backTo={backTo}
          title={opts?.heading ?? title}
          subtitle={opts?.subtitle}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {body}
        </div>
        {opts?.bar}
      </>
    ) : (
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-[13px] text-muted">
          <Link to={backTo} className="text-muted no-underline hover:text-salis-blue">
            {t('Fleet Management')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" className="text-body">
            {opts?.crumb ?? title}
          </span>
        </nav>
        {body}
      </div>
    )

  if (fleets.isLoading) return frame(<Card className="p-6"><Loading label={t('Loading...')} /></Card>)

  if (fleets.isError) {
    return frame(
      <Card className="p-6">
        <ErrorState description={fleets.error?.message} onRetry={() => void fleets.refetch()} />
      </Card>,
    )
  }

  if (!fleet) {
    return frame(
      <Card className="p-6">
        <EmptyState
          icon="Search"
          title="Fleet not found"
          description="It may have been removed, or the link is out of date."
        />
      </Card>,
    )
  }

  const assigned = joinFleetVehicles(fleetCustomers.data, allVehicles.data)
  const canRenew = can('customers', 'e')
  const canDecide = can('customers', 'e')
  const statementHref = fleetHref('statement', fleet)
  const planHref = fleetHref('plan', fleet)

  // The contract terms the row actually carries. The presenter sends '' for a
  // term that is not on record, so an empty string is dropped rather than shown
  // as a blank row.
  const terms: { label: string; value: ReactNode; code?: boolean }[] = [
    ...(fleet.contractType
      ? [{ label: 'Contract Type', value: t(TYPE_LABEL[fleet.contractType] ?? fleet.contractType) }]
      : []),
    ...(fleet.contractValue ? [{ label: 'Contract Value', value: fleet.contractValue, code: true }] : []),
    ...(fleet.start ? [{ label: 'Start Date', value: fleet.start, code: true }] : []),
    ...(fleet.end ? [{ label: 'End Date', value: fleet.end, code: true }] : []),
    ...(fleet.renewal ? [{ label: 'Renewal Date', value: fleet.renewal, code: true }] : []),
    ...(fleet.contact ? [{ label: 'Fleet Contact', value: fleet.contact }] : []),
    ...(fleet.contactPhone ? [{ label: 'Contact Phone', value: fleet.contactPhone, code: true }] : []),
  ]

  /* What the cost report can say, or why it says nothing. A role without the
   * four grants is told so; a build with no API says that; a failure says
   * that — none of them is shown as a zero. */
  const costsReason = !canReadCosts
    ? t('Your role cannot see this fleet’s spending.')
    : vehicleCostApi === null
      ? t('Spending is computed by the server. This build has no API configured.')
      : null
  const fleetCost = wholeRecord.data?.fleets[0]
  const costValue = (query: typeof thisMonth, value: number | null | undefined) =>
    costsReason ? '—' : query.isLoading ? '…' : query.isError ? '—' : value == null ? t('Not measured') : <HalalasCell value={value} strong />

  const figures = (
    <section aria-label={t('Summary')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure label="Vehicles" value={fleet.vehicles ?? '—'} />
      <Figure label="Active Jobs" value={fleet.active ?? '—'} />
      <Figure label="This month" value={costValue(thisMonth, thisMonth.data?.totals.workHalalas)} />
      <Figure
        label="Cost per km"
        value={costValue(wholeRecord, fleetCost ? fleetCost.costPerKmHalalas : wholeRecord.data ? null : undefined)}
        note={t('Over the whole record')}
      />
    </section>
  )

  const outstanding = wholeRecord.data?.totals.outstandingHalalas
  const balance = (
    <Card
      tint={outstanding && outstanding > 0 ? 'orange' : undefined}
      className="flex flex-col gap-2 px-5 py-4"
      aria-label={t('Balance due')}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-heading">{t('Balance due')}</span>
        {costsReason ? null : wholeRecord.isLoading ? (
          <Loading inline label={t('Loading...')} />
        ) : outstanding != null ? (
          <span className="text-[22px]">
            <HalalasCell value={outstanding} strong />
          </span>
        ) : null}
      </div>
      {costsReason ? (
        <p className="m-0 text-[13px] text-muted">{costsReason}</p>
      ) : wholeRecord.isError ? (
        <ErrorState description={wholeRecord.error?.message} onRetry={() => void wholeRecord.refetch()} />
      ) : outstanding === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('Nothing is owed on this fleet’s issued invoices.')}</p>
      ) : outstanding != null ? (
        <p className="m-0 text-[13px] text-body">{t('Issued invoices, less what was paid and credited.')}</p>
      ) : null}
      <Link to={statementHref} className="self-start text-[13px] font-semibold text-salis-blue no-underline">
        {t('Monthly statement')}
      </Link>
    </Card>
  )

  const vehicleList = (
    <Panel
      title="Fleet vehicles"
      sub={<span dir="ltr">{assigned.length}</span>}
      action={
        <Link to="/vehicles" className="py-2.5 text-[13px] font-semibold text-salis-blue no-underline">
          {t('All')}
        </Link>
      }
    >
      {vehiclesLoading ? (
        <Loading label={t('Loading...')} />
      ) : assigned.length === 0 ? (
        <EmptyState
          icon="Car"
          title="No vehicles assigned"
          description="No vehicles are linked to this fleet through its customer accounts yet."
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {assigned.map((vehicle: Vehicle) => (
            <li key={vehicle.plate} className="border-t border-border">
              <Link
                to={`/vehicle-detail?plate=${encodeURIComponent(vehicle.plate)}`}
                className="flex min-h-14 items-center gap-3 text-body no-underline hover:text-salis-blue"
              >
                <PlateTag plate={vehicle.plate} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span dir="ltr" className="truncate text-start text-sm font-semibold text-heading rtl:text-end">
                    {vehicle.make}
                  </span>
                  <span dir="ltr" className="text-start font-mono text-xs text-muted rtl:text-end">
                    {vehicle.mileage}
                  </span>
                </span>
                <VehicleStatusBadge value={vehicle.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )

  const contract = (
    <Panel title="Contract Details" sub={<FleetContractBadge value={fleet.contract} />}>
      <dl className="m-0 flex flex-col">
        {terms.map((term) => (
          <div key={term.label} className="flex min-h-11 items-center justify-between gap-3 border-t border-border">
            <dt className="text-sm text-body">{t(term.label)}</dt>
            <dd
              dir={term.code ? 'ltr' : undefined}
              className={term.code ? 'm-0 font-mono text-sm font-semibold text-heading' : 'm-0 text-sm font-semibold text-heading'}
            >
              {term.value}
            </dd>
          </div>
        ))}
      </dl>
      {terms.length === 0 ? (
        <p className="m-0 rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
          {t(
            'Contract terms — type, value, start and end dates, and the fleet contact — are not on record for this fleet yet.',
          )}
        </p>
      ) : null}
      {canRenew ? (
        <div className="flex flex-wrap gap-2 pt-2">
          <Button variant="subtle" onClick={() => setProposing(true)}>
            <Icon name="ScrollText" size={14} />
            {t('Propose a revision')}
          </Button>
          <Button variant="secondary" onClick={() => setRenewing(true)}>
            <Icon name="RefreshCw" size={14} />
            {t('Renew Contract')}
          </Button>
        </div>
      ) : null}
    </Panel>
  )

  const extras = (
    <>
      <Panel title="Price List">
        <FleetPricingTiers versions={versions.data} loading={versions.isLoading} />
      </Panel>
      <Panel title="Utilisation & SLA">
        <FleetUtilisationSla metrics={metrics.data} loading={metrics.isLoading} />
      </Panel>
    </>
  )

  const history = (
    <>
      <Panel title="Contract History">
        <FleetVersionHistory
          versions={versions.data}
          loading={versions.isLoading}
          canDecide={canDecide}
          decidingId={deciding?.id ?? null}
          onDecide={(version) => setDeciding({ id: version._id, versionNo: version.versionNo })}
        />
      </Panel>
      <Panel title="Service History">
        <EmptyState
          icon="History"
          title="No service history"
          description="Service records are keyed to vehicles, not fleets, so they cannot be rolled up here yet."
        />
      </Panel>
    </>
  )

  const contact = (
    <span className="text-sm text-muted">
      {fleet.contact ? `${t('Fleet manager')}: ${fleet.contact}` : t('Fleet account')}
      {fleet.contactPhone ? (
        <>
          {' · '}
          <span dir="ltr" className="font-mono">
            {fleet.contactPhone}
          </span>
        </>
      ) : null}
    </span>
  )

  const modals = (
    <>
      {renewing ? (
        <FleetRenewModal open onClose={() => setRenewing(false)} fleetRef={fleetId ?? fleet.name} fleetName={fleet.name} />
      ) : null}
      {proposing ? (
        <FleetRevisionModal open onClose={() => setProposing(false)} fleetRef={fleetId ?? fleet.name} fleetName={fleet.name} />
      ) : null}
      {deciding && fleetId ? (
        <FleetDecisionModal
          open
          onClose={() => setDeciding(null)}
          onDone={() => setDeciding(null)}
          fleetRef={fleetId}
          versionId={deciding.id}
          versionNo={deciding.versionNo}
        />
      ) : null}
    </>
  )

  if (isMobile) {
    return (
      <>
        {frame(
          <>
            {figures}
            {balance}
            {vehicleList}
            {contract}
            {extras}
            {history}
            <Link to={statementHref} className={LINK_SECONDARY}>
              {t('Monthly statement')}
            </Link>
          </>,
          {
            heading: fleet.name,
            subtitle: `${t('Fleet account')} · ${fleet.vehicles ?? assigned.length} ${t('vehicles')}`,
            bar: (
              <MobileActionBar
                primary={
                  <Link to={planHref} className={`${LINK_PRIMARY} min-h-[52px] w-full`}>
                    {t('Plan maintenance')}
                  </Link>
                }
              />
            ),
          },
        )}
        {modals}
      </>
    )
  }

  return (
    <>
      {frame(
        <>
          <Card className="flex flex-wrap items-center gap-4 px-6 py-5">
            <span
              aria-hidden
              className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-lg bg-salis-navy text-xl font-bold text-white"
            >
              {initialsOf(fleet.name)}
            </span>
            <span className="flex min-w-[280px] flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 font-display text-[26px] font-bold leading-8 text-heading">{fleet.name}</h1>
                <span className="inline-flex h-6 items-center rounded-full bg-chip px-2.5 text-[11px] font-semibold text-body">
                  {t('Fleet account')}
                </span>
                <FleetContractBadge value={fleet.contract} />
              </span>
              {contact}
            </span>
            <span className="flex flex-wrap gap-2">
              <Link to={statementHref} className={LINK_SECONDARY}>
                {t('Monthly statement')}
              </Link>
              <Link to={planHref} className={LINK_PRIMARY}>
                {t('Plan maintenance')}
              </Link>
            </span>
          </Card>
          {figures}
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
              {vehicleList}
              {extras}
            </div>
            <div className="flex flex-[1_1_340px] flex-col gap-4">
              {balance}
              {contract}
            </div>
          </div>
          {history}
        </>,
        { crumb: fleet.name },
      )}
      {modals}
    </>
  )
}
