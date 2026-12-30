import { useMemo, useState } from 'react'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { PlateTag } from '@/components/ui/PlateTag'
import { Search } from '@/components/ui/Search'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Modal } from '@/components/ui/Modal'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ListPage, ListToolbar } from '@/components/shell/ListPage'
import { VehicleStatusBadge } from '@/screens/registry/badges'
import { VehicleFormModal } from '@/screens/registry/VehicleForm'
import { OwnerName } from '@/screens/registry/vehicles-parts'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { VehicleDriverDocumentsPanel } from './VehicleDriverDocumentsPanel'

/** The workshop's vehicle register, read through the repository seam.
 *
 *  Searched and paged on the server (DEF-008). This screen used to take page 1
 *  of `GET /vehicles` and sieve it in the browser, so a vehicle past row 25
 *  could be neither seen nor found here once the register held more than one
 *  page — even though the same records stayed reachable in the `/vehicles`
 *  registry. The search box's text now goes out as `q` and the server searches
 *  plate, make & model, owner and VIN over every row; the table shows one page
 *  of the result with a pager, and a new search starts at page 1.
 *
 *  Rows arrive already scoped: `GET /vehicles` is gated on the `vehicles`
 *  module and narrowed by row-level security per organization and branch, so
 *  nothing here filters by identity — the server decides what this principal
 *  may see.
 *
 *  The status vocabulary is the contract's (`active`, `service`, `inactive`).
 *  Both KPI totals are the server's own `page.total` for their query — the
 *  register's size from a one-row read, the active count from a status-filtered
 *  one — rather than a count of the visible page, which is all a page-1 count
 *  ever knew about. The projection carries no model year, so that column
 *  renders the em dash `derived()` uses for "this record does not know" instead
 *  of a value invented to fill it. `vin` and entity metadata are typed on
 *  `Repository` itself now (F-020); `year` is the one column no build projects
 *  at all.
 *
 *  Selecting a row opens that vehicle's documents (GV-02): registration,
 *  insurance and periodic inspection, each with whether anybody has checked it.
 *  The panel is here rather than on its own route because this is the only
 *  screen that holds a vehicle id a reader has chosen — `/vehicle-history`
 *  carries none. Selection is display state: the row set is whatever the
 *  server already decided this principal may see.
 *
 *  Below 860px the search comes first, each vehicle is one card with a
 *  Documents button, and the documents open as a full-screen sheet: under a
 *  long card list the panel would sit where nobody sees it appear.
 */
type Vehicle = RowOf<'vehicles'> & {
  /** Not projected by any build today — see the note above. */
  year?: string | number | null
}

/** One page of the register — the server's own default page size. */
const PAGE_SIZE = 25

/** A plate in its bordered mono tag; the em dash when the record has none. */
function PlateCell({ plate }: { plate: string | undefined | null }) {
  const text = derived(plate)
  return text === UNKNOWN ? <span className="text-muted">{UNKNOWN}</span> : <PlateTag plate={text} />
}

export function VehiclesList() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [search, setSearchText] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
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
   * own total for a one-row read independent of the search box — exact past the
   * count ceiling's `totalIsLowerBound` behaviour included. */
  const everyone = usePagedCollection('vehicles', { pageSize: 1 })
  const activePage = usePagedCollection('vehicles', { filter: { status: 'active' }, pageSize: 1 })
  const total = everyone.data?.page.total
  const totalIsLowerBound = everyone.data ? everyone.data.page.totalIsLowerBound ?? false : false
  const activeTotal = activePage.data?.page.total

  const [selected, setSelected] = useState<Vehicle | null>(null)


  const columns: Column<Vehicle>[] = [
    { header: 'Plate', cell: (r) => <PlateCell plate={r.plate} /> },
    { header: 'Make / Model', cell: (r) => <span className="font-semibold text-heading">{derived(r.make)}</span> },
    { header: 'Owner', cell: (r) => <OwnerName vehicle={r} /> },
    { header: 'Year', cell: (r) => derived(r.year), code: true },
    { header: 'Mileage', cell: (r) => derived(r.mileage), code: true },
    { header: 'Last visit', cell: (r) => (r.last ? t(r.last) : UNKNOWN), kind: 'date' },
    { header: 'Status', cell: (r) => <VehicleStatusBadge value={r.status} /> },
  ]

  const searchBox = (
    <Search
      value={search}
      onChange={setSearch}
      placeholder={t('Search vehicles...')}
      className="w-full sm:w-[320px]"
    />
  )

  const panel = selected?._id ? (
    <VehicleDriverDocumentsPanel vehicleId={selected._id} vehicleLabel={derived(selected.plate)} />
  ) : null

  const newVehicle = can('vehicles', 'c') ? (
    <Button onClick={() => setCreating(true)} className={isMobile ? 'w-full' : undefined}>
      <Icon name="Plus" size={16} />
      <Bilingual inline en="Add New Vehicle" subClassName="text-current opacity-80" />
    </Button>
  ) : undefined

  const kpis = (
    <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-4'}>
      <KpiCard
        dense={isMobile}
        label={t('Total Vehicles')}
        labelEn="Total Vehicles"
        value={total === undefined ? UNKNOWN : `${total}${totalIsLowerBound ? '+' : ''}`}
        icon="Car"
      />
      <KpiCard
        dense={isMobile}
        label={t('Active')}
        labelEn="Active"
        value={activeTotal === undefined ? UNKNOWN : String(activeTotal)}
        icon="CheckCircle"
      />
    </div>
  )

  const list = isError ? (
    <Card>
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Registered vehicles"
      columns={columns}
      rows={[...rows]}
      rowKey={(r, i) => r._id ?? `${r.plate}-${i}`}
      loading={isLoading}
      toolbar={isMobile ? undefined : <ListToolbar>{searchBox}</ListToolbar>}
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
          <MobileCardRow label={t('Plate')}>
            <PlateCell plate={r.plate} />
          </MobileCardRow>
          <MobileCardRow label={t('Owner')}><OwnerName vehicle={r} /></MobileCardRow>
          {r._id ? (
            <Button
              variant="secondary"
              className="w-full"
              onClick={(event) => {
                // The card toggles the selection; the button only opens it.
                event.stopPropagation()
                setSelected(r)
              }}
            >
              <Icon name="FileText" size={16} />
              {t('Documents')}
            </Button>
          ) : null}
        </>
      )}
    />
  )

  const form = <VehicleFormModal open={creating} onClose={() => setCreating(false)} />

  if (isMobile) {
    return (
      <div className="flex min-w-0 flex-col gap-4">
        <MobilePageHeader icon="Car" title="Vehicles" subtitle="Registry" />
        {searchBox}
        {newVehicle}
        {kpis}
        {list}
        <Modal open={panel !== null} onClose={() => setSelected(null)} title="Documents" icon="FileText" sheet="full">
          {panel}
        </Modal>
        {form}
      </div>
    )
  }

  return (
    <>
      <ListPage
        header={{
          title: 'Vehicles',
          titleEn: 'Vehicles',
          subtitle: t('Registry'),
          primaryAction: newVehicle,
        }}
      >
        {kpis}
        {list}
        {panel}
      </ListPage>
      {form}
    </>
  )
}
