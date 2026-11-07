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
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { ListPage, ListToolbar } from '@/components/shell/ListPage'
import { VehicleStatusBadge } from '@/screens/registry/badges'
import { VehicleFormModal } from '@/screens/registry/VehicleForm'
import { derived, UNKNOWN } from '@/screens/registry/writes'
import { VehicleDriverDocumentsPanel } from './VehicleDriverDocumentsPanel'

/** The workshop's vehicle register, read through the repository seam.
 *
 *  Rows arrive already scoped: `GET /vehicles` is gated on the `vehicles`
 *  module and narrowed by row-level security per organization and branch, so
 *  nothing here filters by identity — the search box is a display filter over
 *  what the server already decided this principal may see.
 *
 *  The status vocabulary is the contract's (`active`, `service`, `inactive`),
 *  which is what the tiles count and `VehicleStatusBadge` renders. "Total
 *  Vehicles" is the server's own `page.total` rather than a count of the page.
 *  The projection carries no model year, so that column renders the em dash
 *  `derived()` uses for "this record does not know" instead of a value invented
 *  to fill it. `vin` and entity metadata are typed on `Repository` itself now
 *  (F-020); `year` is the one column no build projects at all.
 *
 *  Selecting a row opens that vehicle's documents (GV-02): registration,
 *  insurance and periodic inspection, each with whether anybody has checked it.
 *  The panel is here rather than on its own route because this is the only
 *  screen that holds a vehicle id a reader has chosen — `/vehicle-history`
 *  carries none. Selection is display state: the row set is whatever the
 *  server already decided this principal may see.
 */
type Vehicle = RowOf<'vehicles'> & {
  /** Not projected by any build today — see the note above. */
  year?: string | number | null
}

/** A plate in its bordered mono tag; the em dash when the record has none. */
function PlateCell({ plate }: { plate: string | undefined | null }) {
  const text = derived(plate)
  return text === UNKNOWN ? <span className="text-muted">{UNKNOWN}</span> : <PlateTag plate={text} />
}

export function VehiclesList() {
  const { t } = usePreferences()
  const { can } = useSession()
  const { data, isLoading, isError, error, refetch } = usePagedCollection('vehicles')
  const rows = (data?.rows ?? []) as readonly Vehicle[]
  const total = data?.page.total
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const [creating, setCreating] = useState(false)

  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter((r) =>
      [r.plate, r.make, r.owner, r.vin].some(
        (field) => typeof field === 'string' && field.toLowerCase().includes(q),
      ),
    )
  }, [rows, search])

  const countOf = (status: string) => rows.filter((r) => r.status === status).length

  const columns: Column<Vehicle>[] = [
    { header: 'Plate', cell: (r) => <PlateCell plate={r.plate} /> },
    { header: 'Make / Model', cell: (r) => <span className="font-semibold text-heading">{derived(r.make)}</span> },
    { header: 'Owner', cell: (r) => derived(r.owner) },
    { header: 'Year', cell: (r) => derived(r.year), code: true },
    { header: 'Mileage', cell: (r) => derived(r.mileage), code: true },
    { header: 'Last visit', cell: (r) => (r.last ? t(r.last) : UNKNOWN), kind: 'date' },
    { header: 'Status', cell: (r) => <VehicleStatusBadge value={r.status} /> },
  ]

  const toolbar = (
    <ListToolbar>
      <Search
        value={search}
        onChange={setSearch}
        placeholder={t('Search vehicles...')}
        className="w-full sm:w-[320px]"
      />
    </ListToolbar>
  )

  const panel = selected?._id ? (
    <VehicleDriverDocumentsPanel vehicleId={selected._id} vehicleLabel={derived(selected.plate)} />
  ) : null

  return (
    <>
      <ListPage
        header={{
          title: 'Vehicles',
          titleEn: 'Vehicles',
          subtitle: t('Registry'),
          primaryAction: can('vehicles', 'c') ? (
            <Button onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              <Bilingual inline en="Add New Vehicle" subClassName="text-current opacity-80" />
            </Button>
          ) : undefined,
        }}
      >
        <div className="grid grid-cols-2 gap-4">
          <KpiCard
            label={t('Total Vehicles')}
            labelEn="Total Vehicles"
            value={total === undefined ? UNKNOWN : String(total)}
            icon="Car"
          />
          <KpiCard label={t('Active')} labelEn="Active" value={String(countOf('active'))} icon="CheckCircle" />
        </div>

        {isError ? (
          <Card>
            <ErrorState description={error?.message} onRetry={() => void refetch()} />
          </Card>
        ) : (
          <DataTable
            caption="Registered vehicles"
            columns={columns}
            rows={filtered}
            rowKey={(r, i) => r._id ?? `${r.plate}-${i}`}
            loading={isLoading}
            toolbar={toolbar}
            onRowClick={(r) => setSelected((was) => (was?._id === r._id ? null : r))}
            empty={<EmptyState icon="Car" title={t('No vehicles found')} />}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={derived(r.make)} trailing={<VehicleStatusBadge value={r.status} />} />
                <MobileCardRow label={t('Plate')}>
                  <PlateCell plate={r.plate} />
                </MobileCardRow>
                <MobileCardRow label={t('Owner')}>{derived(r.owner)}</MobileCardRow>
              </>
            )}
          />
        )}

        {panel}
      </ListPage>
      <VehicleFormModal open={creating} onClose={() => setCreating(false)} />
    </>
  )
}
