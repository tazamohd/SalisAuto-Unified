import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useState } from 'react'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { VehicleStatusBadge } from '@/screens/registry/badges'
import { derived } from '@/screens/registry/writes'

/** The customer's own vehicles, read through the repository seam.
 *
 *  Scope is the server's, not this screen's: the customer portal reads
 *  `vehicles` exactly as `CustomerPortal` does and never trims a list by
 *  identity in the browser — a client-side filter is not an access control, and
 *  the rows a portal principal is allowed to see are decided by the API's
 *  row-level security before they are sent.
 *
 *  ### What the collection does and does not carry
 *
 *  `plate`, `make` (the API's `make_model`, one string), `mileage`, `last` and
 *  `status` come from every build; `vin` is served by the API and absent from
 *  the design fixtures. **Colour is not a column of `vehicles` in any build** —
 *  not in the schema, not in the projection — so the column renders the em dash
 *  `derived()` uses for "this record does not know", rather than a value made up
 *  to fill it. If the API grows the field the cell fills itself.
 */
/** `vin` and entity metadata are typed on `Repository` itself now (F-020). */
type Vehicle = RowOf<'vehicles'> & {
  /** Not projected by any build today — see the note above. */
  color?: string | null
}

export function ClientPortalVehicles() {
  return (
    <CustomerOwnPortal>
      <ClientPortalVehiclesRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalVehiclesRecords() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [status, setStatus] = useState('all')
  const { data: vehicles = [], isLoading, isError, error, refetch } = useCollection('vehicles')
  const rows = vehicles as readonly Vehicle[]
  const countOf = (value: string) => rows.filter((v) => v.status === value).length

  const columns: Column<Vehicle>[] = [
    { header: t('Vehicle'), cell: (v) => derived(v.make) },
    { header: t('Plate'), cell: (v) => v.plate, code: true },
    { header: t('Color'), cell: (v) => derived(v.color) },
    { header: t('Mileage'), cell: (v) => derived(v.mileage) },
    { header: t('VIN'), cell: (v) => derived(v.vin), code: true },
    { header: t('Last Service'), cell: (v) => derived(v.last && t(v.last)) },
    { header: t('Status'), cell: (v) => <VehicleStatusBadge value={v.status} /> },
  ]

  /* On a phone the status filter is the pill rail above the cards; the wide
   * table shows every row with its status column instead. */
  const pills = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'active', label: 'Active', count: countOf('active') },
    { id: 'service', label: 'In Service', count: countOf('service') },
    { id: 'inactive', label: 'Inactive', count: countOf('inactive') },
  ]
  const shown = isMobile && status !== 'all' ? rows.filter((v) => v.status === status) : rows

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="Car" title={t('My Vehicles')} subtitle={t('Registered vehicles and status')} />
      ) : (
        <PageHeader icon="Car" title={t('My Vehicles')} titleEn="My Vehicles" subtitle={t('Registered vehicles and status')} />
      )}

      {isMobile && !isError && rows.length > 0 ? (
        <div className="-mx-4">
          <MobileFilterPills pills={pills} active={status} onPick={setStatus} label="Filter by status" />
        </div>
      ) : null}

      {isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          caption="Client vehicle registry"
          columns={columns}
          rows={shown}
          rowKey={(v, index) => v._id ?? `${v.plate}-${index}`}
          loading={isLoading}
          empty={
            <EmptyState
              icon="Car"
              title={t('No vehicles on file')}
              description={t('Vehicles registered to you appear here.')}
            />
          }
          mobileCard={(v) => (
            <>
              <MobileCardHeader title={derived(v.make)} trailing={<VehicleStatusBadge value={v.status} />} />
              <MobileCardRow label={t('Plate')}>{v.plate}</MobileCardRow>
              <MobileCardRow label={t('Mileage')}>{derived(v.mileage)}</MobileCardRow>
              <MobileCardRow label={t('VIN')}>{derived(v.vin)}</MobileCardRow>
              <MobileCardRow label={t('Color')}>{derived(v.color)}</MobileCardRow>
            </>
          )}
        />
      )}
    </div>
  )
}
