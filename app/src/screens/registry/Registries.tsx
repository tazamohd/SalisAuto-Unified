import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { MaybeHiddenMoney } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type RowOf } from '@/data/useCollection'
import {
  EstimateStatusBadge,
  FleetContractBadge,
} from './badges'
import { FleetAccountFormModal } from './FleetAccountFormModal'
import { TechnicianFormModal } from './TechnicianFormModal'
import { NoMatches, useRegistryPage } from './registry-shared'

/** The designed registry screens: customers, vehicles, estimates, technicians
 *  and fleets. Each is a filtered table on desktop and the designed card list
 *  on mobile, sharing one search-and-filter path.
 *
 *  Column headers are the design's own (`Vehicles Count`, `Estimate #`,
 *  `Make & Model`), so the Arabic dictionary already carries translations. */

// ── Customers ───────────────────────────────────────────────────────────────
/* Ported to the workshop-flow board in its own file (the route loads it from
 * there); re-exported so the tests that import it from here are unchanged. */
export { Customers } from './Customers'

// ── Vehicles ────────────────────────────────────────────────────────────────
/* Ported to the workshop-flow board in its own file, which keeps this one
 * under the 1,000-line ceiling; re-exported so the route table and the tests
 * that import it from here are unchanged. */
export { Vehicles } from './Vehicles'

// ── Estimates ───────────────────────────────────────────────────────────────
type Estimate = RowOf<'estimates'>

export function Estimates() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  /* Server-searched on code, customer and vehicle, and paged (DEF-008). */
  const {
    query,
    setQuery,
    rows: filtered,
    pagination,
    isLoading,
    isError,
    error,
    refetch,
  } = useRegistryPage('estimates')

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const statusBadge = (value: string) => <EstimateStatusBadge value={value} />

  const columns: Column<Estimate>[] = [
    { header: 'Estimate #', cell: (e) => e.id, code: true },
    { header: 'Customer', cell: (e) => e.cust },
    { header: 'Vehicle', cell: (e) => e.veh },
    { header: 'Amount', cell: (e) => <MaybeHiddenMoney amount={e.amount} className="font-semibold" /> },
    { header: 'Status', cell: (e) => statusBadge(e.status) },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="FileText" title={t('Estimates')} />
        <DataTable
          caption="Service estimates"
          columns={columns}
          rows={filtered}
          rowKey={(e) => e.id}
          loading={isLoading}
          pagination={pagination}
          onRowClick={(e) => navigate(`/estimate-detail?id=${encodeURIComponent(e.id)}`)}
          mobileCard={(e) => (
            <>
              <MobileCardHeader title={e.id} code trailing={statusBadge(e.status)} />
              <MobileCardRow>{e.cust}</MobileCardRow>
              <MobileCardRow>{e.veh}</MobileCardRow>
              <MobileCardRow label={t('Amount')}>
                <MaybeHiddenMoney amount={e.amount} className="font-semibold text-heading" />
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="FileText" title={t('No estimates yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Estimates')}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('estimates', 'c') ? (
            <Button size="md" onClick={() => navigate('/workshop-estimate')}>
              <Icon name="Plus" size={16} />
              {t('New Estimate')}
            </Button>
          ) : null
        }
      />
      <DataTable
        caption="Service estimates"
        columns={columns}
        rows={filtered}
        rowKey={(e) => e.id}
        loading={isLoading}
        pagination={pagination}
        onRowClick={(e) => navigate(`/estimate-detail?id=${encodeURIComponent(e.id)}`)}
        mobileCard={(e) => (
          <>
            <MobileCardHeader title={e.id} code trailing={statusBadge(e.status)} />
            <MobileCardRow>{e.cust}</MobileCardRow>
            <MobileCardRow>{e.veh}</MobileCardRow>
            <MobileCardRow label={t('Amount')}>
              <MaybeHiddenMoney amount={e.amount} className="font-semibold text-heading" />
            </MobileCardRow>
          </>
        )}
        empty={
          <NoMatches
            query={query}
            icon="FileText"
            title={t('No estimates yet')}
            description={t('Estimates are raised after inspection.')}
          />
        }
      />
    </>
  )
}

// ── Technicians ─────────────────────────────────────────────────────────────
type Tech = RowOf<'technicians'>

export function Technicians() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  /* Server-searched on name and specialty, and paged (DEF-008). */
  const {
    query,
    setQuery,
    rows: filtered,
    pagination,
    isLoading,
    isError,
    error,
    refetch,
  } = useRegistryPage('technicians')
  const [techForm, setTechForm] = useState(false)

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  /* Someone just added has no rating yet, and may have no specialty. */
  const rating = (value: string): ReactNode =>
    value ? (
      <span className="inline-flex items-center gap-1">
        <Icon name="Star" size={13} className="text-salis-orange-ink" />
        <span className="font-mono text-[13px]" dir="ltr">{value}</span>
      </span>
    ) : (
      '—'
    )

  const columns: Column<Tech>[] = [
    { header: 'Name', cell: (x) => x.name },
    { header: 'Specialty', cell: (x) => (x.specialty ? t(x.specialty) : '—') },
    { header: 'Active Jobs', cell: (x) => x.jobs ?? '—' },
    { header: 'Rating', cell: (x) => rating(x.rating) },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="Wrench"
          title={t('Technicians')}
          actions={
            can('technicians', 'c') ? (
              <Button size="md" onClick={() => setTechForm(true)}>
                <Icon name="Plus" size={16} />
                {t('Add Technician')}
              </Button>
            ) : null
          }
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Search technicians...')}
          aria-label={t('Search technicians')}
          inputSize="sm"
        />
        <DataTable
          caption="Technician records"
          columns={columns}
          rows={filtered}
          rowKey={(x) => x.name}
          loading={isLoading}
          pagination={pagination}
          mobileCard={(x) => (
            <>
              <MobileCardHeader title={x.name} trailing={rating(x.rating)} />
              {x.specialty ? <MobileCardRow>{t(x.specialty)}</MobileCardRow> : null}
              <MobileCardRow label={t('Active Jobs')}>{x.jobs ?? '—'}</MobileCardRow>
            </>
          )}
          empty={
            <NoMatches
              query={query}
              icon="Wrench"
              title={t('No technicians yet')}
              description={t('Add technicians to assign work.')}
            />
          }
        />
        {techForm ? (
          <TechnicianFormModal open onClose={() => setTechForm(false)} />
        ) : null}
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Technicians')}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('technicians', 'c') ? (
            <Button size="md" onClick={() => setTechForm(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Technician')}
            </Button>
          ) : null
        }
      />
      <DataTable
        caption="Technician records"
        columns={columns}
        rows={filtered}
        rowKey={(x) => x.name}
        loading={isLoading}
        pagination={pagination}
        mobileCard={(x) => (
          <>
            <MobileCardHeader title={x.name} trailing={rating(x.rating)} />
            <MobileCardRow>{t(x.specialty)}</MobileCardRow>
            <MobileCardRow label={t('Active Jobs')}>{x.jobs ?? '—'}</MobileCardRow>
          </>
        )}
        empty={
          <NoMatches
            query={query}
            icon="Wrench"
            title={t('No technicians yet')}
            description={t('Add technicians to assign work.')}
          />
        }
      />

      {techForm ? (
        <TechnicianFormModal open onClose={() => setTechForm(false)} />
      ) : null}
    </>
  )
}

// ── Fleets ──────────────────────────────────────────────────────────────────
type Fleet = RowOf<'fleets'>

export function FleetManagement() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  /* Server-searched on name and contact, and paged (DEF-008). */
  const { query, setQuery, rows: filtered, pagination, isLoading } = useRegistryPage('fleets')
  const [fleetForm, setFleetForm] = useState(false)

  const contractBadge = (value: string) => <FleetContractBadge value={value} />

  const columns: Column<Fleet>[] = [
    { header: 'Name', cell: (f) => f.name },
    { header: 'Vehicles Count', cell: (f) => f.vehicles },
    { header: 'Active Jobs', cell: (f) => f.active },
    { header: 'Status', cell: (f) => contractBadge(f.contract) },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Truck" title={t('Fleet Management')} />
        <DataTable
          caption="Fleet management contracts"
          columns={columns}
          rows={filtered}
          rowKey={(f) => f.name}
          loading={isLoading}
          pagination={pagination}
          onRowClick={(f) => navigate(`/fleet-contract?name=${encodeURIComponent(f.name)}`)}
          mobileCard={(f) => (
            <>
              <MobileCardHeader title={f.name} trailing={contractBadge(f.contract)} />
              <MobileCardRow label={t('Vehicles Count')}>{f.vehicles}</MobileCardRow>
              <MobileCardRow label={t('Active Jobs')}>{f.active}</MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Truck" title={t('No fleet accounts yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Fleet Management')}
        search={{ value: query, onChange: setQuery }}
        actions={
          can('vehicles', 'c') ? (
            <Button size="md" onClick={() => setFleetForm(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Fleet Account')}
            </Button>
          ) : null
        }
      />
      <DataTable
        caption="Fleet management contracts"
        columns={columns}
        rows={filtered}
        rowKey={(f) => f.name}
        loading={isLoading}
        pagination={pagination}
        onRowClick={(f) => navigate(`/fleet-contract?name=${encodeURIComponent(f.name)}`)}
        mobileCard={(f) => (
          <>
            <MobileCardHeader title={f.name} trailing={contractBadge(f.contract)} />
            <MobileCardRow label={t('Vehicles Count')}>{f.vehicles}</MobileCardRow>
            <MobileCardRow label={t('Active Jobs')}>{f.active}</MobileCardRow>
          </>
        )}
        empty={
          <NoMatches
            query={query}
            icon="Truck"
            title={t('No fleet accounts yet')}
            description={t('Fleet accounts group vehicles under one contract.')}
          />
        }
      />

      {fleetForm ? (
        <FleetAccountFormModal open onClose={() => setFleetForm(false)} />
      ) : null}
    </>
  )
}
