import { useMemo, useState } from 'react'
import { KpiCard } from '@/components/ui/KpiCard'
import { Input } from '@/components/ui/Input'
import { Search } from '@/components/ui/Search'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { VehicleStatusBadge } from '@/screens/registry/badges'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { VehicleDriverDocumentsPanel } from './VehicleDriverDocumentsPanel'

/** The workshop's vehicle register, read through the repository seam.
 *
 *  Searched and paged on the server (DEF-008). This screen used to take page 1
 *  of `GET /vehicles` and sieve it in the browser, so a vehicle past row 25
 *  could be neither seen nor found here once the register held more than one
 *  page â€” even though the same records stayed reachable in the `/vehicles`
 *  registry. The search box's text now goes out as `q` and the server searches
 *  plate, make & model, owner and VIN over every row; the table shows one page
 *  of the result with a pager, and a new search starts at page 1.
 *
 *  Rows arrive already scoped: `GET /vehicles` is gated on the `vehicles`
 *  module and narrowed by row-level security per organization and branch, so
 *  nothing here filters by identity â€” the server decides what this principal
 *  may see.
 *
 *  The status vocabulary is the contract's (`active`, `service`, `inactive`).
 *  Both KPI totals are the server's own `page.total` for their query â€” the
 *  register's size from a one-row read, the active count from a status-filtered
 *  one â€” rather than a count of the visible page, which is all a page-1 count
 *  ever knew about. The projection carries no model year, so that column
 *  renders the em dash `derived()` uses for "this record does not know" instead
 *  of a value invented to fill it. `vin` and entity metadata are typed on
 *  `Repository` itself now (F-020); `year` is the one column no build projects
 *  at all.
 *
 *  Selecting a row opens that vehicle's documents (GV-02): registration,
 *  insurance and periodic inspection, each with whether anybody has checked it.
 *  The panel is here rather than on its own route because this is the only
 *  screen that holds a vehicle id a reader has chosen â€” `/vehicle-history`
 *  carries none. Selection is display state: the row set is whatever the
 *  server already decided this principal may see.
 */
type Vehicle = RowOf<'vehicles'> & {
  /** Not projected by any build today â€” see the note above. */
  year?: string | number | null
}

/** One page of the register â€” the server's own default page size. */
const PAGE_SIZE = 25

export function VehiclesList() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [search, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const setSearch = (value: string) => {
    setSearchText(value)
    setPage(1)
  }

  const listQuery = useMemo(
    () => ({ page, pageSize: PAGE_SIZE, ...(search.trim() ? { q: search.trim() } : {}) }),
    [page, search],
  )
  const { data, isLoading, isError, error, refetch } = usePagedCollection('vehicles', listQuery, {
    keepPrevious: true,
  })
  const rows = (data?.rows ?? []) as readonly Vehicle[]
  const matched = data?.page.total ?? rows.length
  const matchedIsLowerBound = data?.page.totalIsLowerBound ?? false

  /* The KPI totals: the register's size and its active count, each the server's
   * own total for a one-row read independent of the search box â€” exact past the
   * count ceiling's `totalIsLowerBound` behaviour included. */
  const everyone = usePagedCollection('vehicles', { pageSize: 1 })
  const activePage = usePagedCollection('vehicles', { filter: { status: 'active' }, pageSize: 1 })
  const total = everyone.data?.page.total
  const totalIsLowerBound = everyone.data ? everyone.data.page.totalIsLowerBound ?? false : false
  const activeTotal = activePage.data?.page.total

  const [selected, setSelected] = useState<Vehicle | null>(null)

  if (isLoading) return <Loading label={t('Loading vehicles...')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const kpis = [
    {
      label: t('Total Vehicles'),
      value: total === undefined ? UNKNOWN : `${total}${totalIsLowerBound ? '+' : ''}`,
      icon: 'Car',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t('Active'),
      value: activeTotal === undefined ? UNKNOWN : String(activeTotal),
      icon: 'CheckCircle',
      bg: 'var(--tint-bright)',
      fg: 'var(--salis-bright-ink)',
    },
  ]

  const columns: Column<Vehicle>[] = [
    { header: 'Plate', cell: (r) => derived(r.plate), code: true },
    { header: 'Make / Model', cell: (r) => derived(r.make) },
    { header: 'Owner', cell: (r) => derived(r.owner) },
    { header: 'Year', cell: (r) => derived(r.year), code: true },
    { header: 'Mileage', cell: (r) => derived(r.mileage) },
    { header: 'Status', cell: (r) => <VehicleStatusBadge value={r.status} /> },
  ]

  const table = (
    <DataTable
      caption="Registered vehicles"
      columns={columns}
      rows={[...rows]}
      rowKey={(r, i) => r._id ?? `${r.plate}-${i}`}
      onRowClick={(r) => setSelected((was) => (was?._id === r._id ? null : r))}
      pagination={
        matched > PAGE_SIZE
          ? { page, pageSize: PAGE_SIZE, total: matched, totalIsLowerBound: matchedIsLowerBound, onPageChange: setPage }
          : undefined
      }
      empty={
        <EmptyState
          icon="Car"
          title={t(search.trim() ? 'No vehicles match the search' : 'No vehicles found')}
        />
      }
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={derived(r.make)} trailing={<VehicleStatusBadge value={r.status} />} />
          <MobileCardRow label={t('Plate')}>{derived(r.plate)}</MobileCardRow>
          <MobileCardRow label={t('Owner')}>{derived(r.owner)}</MobileCardRow>
        </>
      )}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Car" title={t('Vehicles')} subtitle={t('Registry')} />
        <Input inputSize="sm" placeholder={t('Search vehicles...')} value={search} onChange={(e) => setSearch(e.target.value)} />
        {table}
        {selected?._id ? (
          <VehicleDriverDocumentsPanel vehicleId={selected._id} vehicleLabel={derived(selected.plate)} />
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader icon="Car" title={t('Vehicles')} subtitle={t('Registry')} />
        <Search value={search} onChange={setSearch} placeholder={t('Search vehicles...')} className="w-full sm:w-[260px]" compact />
      </div>

      <div className="grid grid-cols-2 gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      {table}

      {selected?._id ? (
        <VehicleDriverDocumentsPanel vehicleId={selected._id} vehicleLabel={derived(selected.plate)} />
      ) : null}
    </div>
  )
}
