import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DriverStatusBadge, LicenceStateBadge } from '@/screens/registry/badges'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { DriverFormModal } from './DriverForm'

/** The driver roster, read through the repository seam.
 *
 *  Rows arrive already scoped: `GET /drivers` is gated on the `vehicles`
 *  module and narrowed by row-level security per organization and branch, so
 *  nothing here filters by identity — the search box is a display filter over
 *  what the server already decided this principal may see.
 *
 *  The licence belongs to the staff who may change vehicles: the server sends
 *  it to nobody else, so its columns and its tile are left out for them.
 *
 *  The expiry column carries the server's own state beside the date: a licence
 *  inside its term needs no pill, one about to expire and one that has expired
 *  both take the warning tint. The state is computed on read, never stored.
 *
 *  The status vocabulary is the contract's (`active`, `on_leave`, `suspended`,
 *  `inactive`), which is what the tiles count and `DriverStatusBadge` renders.
 *  "Total Drivers" is the server's own `page.total` rather than a count of the
 *  page. */
type Driver = RowOf<'drivers'>

export function Drivers() {
  const { t } = usePreferences()
  const { can } = useSession()
  const seesLicence = can('vehicles', 'e')
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('drivers')
  const rows = (data?.rows ?? []) as readonly Driver[]
  const total = data?.page.total
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)

  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter((r) =>
      [r.name, r.licenceNumber, r.vehicleLabel, r.vehiclePlate].some(
        (field) => typeof field === 'string' && field.toLowerCase().includes(q),
      ),
    )
  }, [rows, search])

  if (isLoading) return <Loading label={t('Loading drivers...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const countOf = (status: string) => rows.filter((r) => r.status === status).length
  /* Expired and expiring together: both are licences nobody should be
   * driving on, and the tile is the one place the roster says so. Counting
   * only the expiring ones would leave an expired licence off the dashboard
   * — and calling the two "expiring" would be wrong about half of them. */
  const needsAttention = rows.filter(
    (r) => r.licenceState === 'expiring' || r.licenceState === 'expired',
  ).length

  const kpis = [
    {
      label: t('Total Drivers'),
      value: total === undefined ? UNKNOWN : String(total),
      icon: 'IdCard',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t('Active'),
      value: String(countOf('active')),
      icon: 'CheckCircle',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-bright-ink)',
    },
    ...(seesLicence
      ? [
          {
            label: t('Needs Attention'),
            value: String(needsAttention),
            icon: 'AlertTriangle',
            bg: 'var(--tint-orange)',
            fg: 'var(--salis-orange-ink)',
          },
        ]
      : []),
  ]

  const licenceColumns: Column<Driver>[] = [
    { header: 'Licence', cell: (r) => derived(r.licenceNumber), code: true },
    {
      header: 'Licence Expiry',
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          <span dir="ltr" className="font-mono">
            {derived(r.licenceExpiresOn)}
          </span>
          <LicenceStateBadge value={r.licenceState} />
        </span>
      ),
    },
  ]

  const columns: Column<Driver>[] = [
    { header: 'Name', cell: (r) => derived(r.name) },
    ...(seesLicence ? licenceColumns : []),
    { header: 'Vehicle', cell: (r) => derived(r.vehicleLabel) },
    { header: 'Status', cell: (r) => <DriverStatusBadge value={r.status} /> },
  ]

  const table = (
    <DataTable
      caption="Driver roster"
      columns={columns}
      rows={filtered}
      rowKey={(r, i) => r._id ?? `${r.name}-${i}`}
      onRowClick={(r) => {
        const id = r._id
        if (id) navigate(`/driver-detail?id=${encodeURIComponent(id)}`)
      }}
      empty={<EmptyState icon="IdCard" title={t('No drivers found')} />}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={derived(r.name)} trailing={<DriverStatusBadge value={r.status} />} />
          {seesLicence ? (
            <>
              <MobileCardRow label={t('Licence')}>{derived(r.licenceNumber)}</MobileCardRow>
              <MobileCardRow label={t('Licence Expiry')}>{derived(r.licenceExpiresOn)}</MobileCardRow>
            </>
          ) : null}
          <MobileCardRow label={t('Vehicle')}>{derived(r.vehicleLabel)}</MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="IdCard" title={t('Drivers')} subtitle={t('Roster')} />
        <Input
          inputSize="sm"
          placeholder={t('Search drivers...')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {can('vehicles', 'c') ? (
          <Button onClick={() => setAdding(true)}>
            <Icon name="Plus" size={14} />
            {t('Add Driver')}
          </Button>
        ) : null}
        {table}
        {adding ? <DriverFormModal open onClose={() => setAdding(false)} /> : null}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader icon="IdCard" title={t('Drivers')} subtitle={t('Roster')} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Search
            value={search}
            onChange={setSearch}
            placeholder={t('Search drivers...')}
            className="w-full sm:w-[260px]"
            compact
          />
          {can('vehicles', 'c') ? (
            <Button onClick={() => setAdding(true)}>
              <Icon name="Plus" size={14} />
              {t('Add Driver')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      {table}

      {adding ? <DriverFormModal open onClose={() => setAdding(false)} /> : null}
    </div>
  )
}
