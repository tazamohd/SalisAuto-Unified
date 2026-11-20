import { Link } from 'react-router'
import { KpiCard } from '@/components/ui/KpiCard'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MobileCard, MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { MAX_PAGE_SIZE, useCollection, useWholeCollection, type RowOf } from '@/data/useCollection'
import { ExternalDependencyCard } from '@/screens/ai/AiShared'
import { rowId } from '@/screens/registry/writes'
import {
  fleetCustomersQuery,
  fleetHref,
  joinFleetVehicles,
  useFleetRef,
  type FleetRow,
  type FleetVehicle,
} from '@/screens/registry/fleet-account'

/** The fleet-tracking surface (F-029), over the fleet contracts the tenant
 *  actually holds: `fleets`, their customers and those customers' vehicles —
 *  the same join `FleetContract` and `FleetPlan` make, so one fleet is read
 *  the one way.
 *
 *  What this screen used to show was five invented vans with invented drivers
 *  and invented positions ("Riyadh - Industrial Area" — nobody computed that,
 *  nobody phoned it in). A live map needs GPS/telematics devices reporting to
 *  a provider; this deployment has none configured, which is exactly what the
 *  registry blocker says. So the screen names the missing dependency the way
 *  every deferred surface here does — and shows what IS on record: the
 *  vehicles registered to the fleet, their mileage and their last workshop
 *  visit. The position column is gone rather than invented; everything else
 *  is a row from a collection. */

/** A fleet contract's stored state, in the words FleetContractBadge uses. */
const CONTRACT_LABEL: Record<string, string> = { active: 'Active', renewal: 'Renewal Due' }

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  service: 'In Service',
}

type ManagedFleet = RowOf<'fleets'> & { _id?: string }

export function FleetTracking() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  const ref = useFleetRef()
  const fleets = useCollection('fleets', { pageSize: MAX_PAGE_SIZE })
  const fleetRows = (fleets.data ?? []) as readonly ManagedFleet[]
  const fleet = ref ? fleetRows.find((f) => rowId(f) === ref || f.name === ref) : undefined
  const fleetId = fleet ? rowId(fleet) : undefined

  /* Every page of both, not page 1: the join and the board's counts treat
   * these as the complete set, so a fleet vehicle past the first page would
   * otherwise vanish and a populated fleet could read as empty. */
  const fleetCustomers = useWholeCollection('customers', fleetCustomersQuery(fleetId), {
    enabled: Boolean(fleetId),
  })
  const allVehicles = useWholeCollection('vehicles', undefined, {
    enabled: Boolean(fleetId),
  })
  const vehicles = (fleetId
    ? joinFleetVehicles(fleetCustomers.data, allVehicles.data)
    : []) as readonly FleetVehicle[]

  const gate =
    fleets.isLoading ? (
      <Loading label={t('Loading fleets...')} />
    ) : fleets.isError ? (
      <Card>
        <ErrorState description={fleets.error?.message} onRetry={() => void fleets.refetch()} />
      </Card>
    ) : null

  /* With no fleet chosen, the screen is the list of the fleets one may track. */
  const selector = (
    <DataTable
      caption="Managed fleets"
      columns={
        [
          { header: 'Fleet', cell: (f) => <span className="font-semibold text-heading">{f.name}</span> },
          { header: 'Vehicles', cell: (f) => <span className="font-mono">{f.vehicles}</span> },
          { header: 'Active job cards', cell: (f) => <span className="font-mono">{f.active}</span> },
          {
            header: 'Contract',
            cell: (f) => (
              <StatusChip tone={f.contract === 'active' ? 'progress' : 'neutral'}>{t(CONTRACT_LABEL[String(f.contract)] ?? String(f.contract ?? '—'))}</StatusChip>
            ),
          },
          {
            header: 'Tracking',
            cell: (f) => (
              <Link to={`/fleet-tracking?id=${encodeURIComponent(rowId(f) ?? f.name)}`}>
                <Button variant="secondary" size="sm">
                  <Icon name="Navigation" size={14} />
                  {t('Open tracking')}
                </Button>
              </Link>
            ),
          },
        ] satisfies Column<ManagedFleet>[]
      }
      rows={fleetRows}
      rowKey={(f) => f.name}
      empty={
        <EmptyState
          icon="Truck"
          title={t('No fleet contracts on record')}
          description={t('Fleet tracking opens once a fleet is registered under a customer.')}
        />
      }
    />
  )

  const body = gate ? (
    gate
  ) : ref && !fleet ? (
    <Card>
      <EmptyState
        icon="Truck"
        title={t('No fleet matches this link')}
        description={t('Pick a fleet from the list and the tracking view opens for it.')}
        action={
          <Link to="/fleet-tracking">
            <Button variant="secondary">{t('All fleets')}</Button>
          </Link>
        }
      />
    </Card>
  ) : ref && fleet ? (
    <FleetBoard
      vehicles={vehicles}
      loading={fleetCustomers.isLoading || allVehicles.isLoading}
      error={fleetCustomers.isError || allVehicles.isError}
      retry={() => {
        void fleetCustomers.refetch()
        void allVehicles.refetch()
      }}
    />
  ) : (
    selector
  )

  const header = isMobile ? (
    <MobilePageHeader
      icon="Truck"
      title={t('Fleet Tracking')}
      subtitle={ref && fleet ? fleet.name : t('Vehicles on your fleet contracts')}
    />
  ) : (
    <PageHeader
      icon="Truck"
      title={t('Fleet Tracking')}
      titleEn="Fleet Tracking"
      subtitle={ref && fleet ? fleet.name : t('Vehicles on your fleet contracts')}
      breadcrumb={
        ref && fleet ? [{ label: t('Fleet Tracking'), to: '/fleet-tracking' }, { label: fleet.name }] : undefined
      }
      actions={
        ref && fleet ? (
          <Link to={fleetHref('account', fleet as unknown as FleetRow)}>
            <Button variant="secondary">
              <Icon name="FileText" size={16} />
              {t('Fleet contract')}
            </Button>
          </Link>
        ) : undefined
      }
    />
  )

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {header}
      <ExternalDependencyCard
        icon="Navigation"
        dependency={t('GPS/telematics device fleet')}
        detail={t(
          'Live position needs telematics devices reporting to a provider this deployment does not have. No location is shown rather than an invented one — what is below is the vehicle register and the workshop history on record.',
        )}
      />
      {body}
    </div>
  )
}

/** One fleet's board: counts and rows over the vehicles the join found. */
function FleetBoard({
  vehicles,
  loading,
  error,
  retry,
}: {
  vehicles: readonly FleetVehicle[]
  loading: boolean
  error: boolean
  retry: () => void
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()

  if (loading) return <Loading label={t('Loading the fleet’s vehicles...')} />
  if (error) {
    return (
      <Card>
        <ErrorState description={t("Couldn't load this")} onRetry={retry} />
      </Card>
    )
  }

  const active = vehicles.filter((v) => v.status === 'active').length
  const inService = vehicles.filter((v) => v.status === 'service').length
  const kpis = [
    { label: t('Fleet vehicles'), labelEn: 'Fleet vehicles', value: String(vehicles.length), icon: 'Truck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Active'), labelEn: 'Active', value: String(active), icon: 'CheckCircle', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('In Service'), labelEn: 'In Service', value: String(inService), icon: 'Wrench', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  ]

  const statusBadge = (status?: string) => (
    <StatusChip
      tone={status === 'service' ? 'attention' : status === 'active' ? 'progress' : 'neutral'}
      icon={status === 'service' ? <Icon name="Wrench" size={12} /> : undefined}
    >
      {t(STATUS_LABEL[status ?? ''] ?? status ?? '—')}
    </StatusChip>
  )

  const table = (
    <DataTable
      caption="Fleet vehicles"
      columns={
        [
          { header: 'Vehicle', cell: (v) => <span className="font-semibold text-heading">{v.make}</span> },
          { header: 'Plate', kind: 'plate', cell: (v) => <PlateTag plate={v.plate} /> },
          { header: 'Owner', cell: (v) => v.owner },
          { header: 'Mileage', cell: (v) => <span className="font-mono text-[13px]">{v.mileage}</span> },
          { header: 'Last visit', cell: (v) => v.last },
          { header: 'Status', cell: (v) => statusBadge(v.status) },
        ] satisfies Column<FleetVehicle>[]
      }
      rows={vehicles}
      rowKey={(v) => v.plate}
      mobileCard={(v) => (
        <>
          <MobileCardHeader title={v.make} trailing={statusBadge(v.status)} />
          <MobileCardRow>
            <PlateTag plate={v.plate} />
          </MobileCardRow>
          <MobileCardRow label={t('Owner')}>{v.owner}</MobileCardRow>
          <MobileCardRow label={t('Mileage')}>{v.mileage}</MobileCardRow>
        </>
      )}
      empty={
        <EmptyState
          icon="Truck"
          title={t('No vehicles on this fleet record yet')}
          description={t('Vehicles join a fleet through their owner. Add one under this fleet’s customer and it appears here.')}
        />
      }
    />
  )

  return (
    <>
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
        {kpis.map((k) =>
          isMobile ? (
            <MobileCard key={k.label}>
              <span className="flex rounded-lg p-1.5" style={{ background: k.bg, color: k.fg }} aria-hidden>
                <Icon name={k.icon} size={14} />
              </span>
              <p className="mt-1.5 text-xs text-muted">{k.label}</p>
              <p className="font-mono text-sm font-bold text-heading">{k.value}</p>
            </MobileCard>
          ) : (
            <KpiCard key={k.label} {...k} />
          ),
        )}
      </div>
      {table}
    </>
  )
}
