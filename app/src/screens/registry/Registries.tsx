import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListPageHeader } from '@/components/shell/ListPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { AdvancedFilters, type ActiveFilter, type FilterGroup } from '@/components/ui/AdvancedFilters'
import { ExportCenter, type ExportColumn } from '@/components/ui/ExportCenter'
import { ImportCenter, type ImportField } from '@/components/ui/ImportCenter'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, parseSar } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { vehicleStatus } from '@contract'
import { useDelete, usePagedCollection, type RowOf } from '@/data/useCollection'
import type { CollectionKey, Query } from '@/data/repository'
import {
  EstimateStatusBadge,
  FleetContractBadge,
  VehicleStatusBadge,
} from './badges'
import { CustomerFormModal } from './CustomerForm'
import { FleetAccountFormModal } from './FleetAccountFormModal'
import { TechnicianFormModal } from './TechnicianFormModal'
import { VehicleFormModal } from './VehicleForm'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { derived, rowId } from './writes'

/** The designed registry screens: customers, vehicles, estimates, technicians
 *  and fleets. Each is a filtered table on desktop and the designed card list
 *  on mobile, sharing one search-and-filter path.
 *
 *  Column headers are the design's own (`Vehicles Count`, `Estimate #`,
 *  `Make & Model`), so the Arabic dictionary already carries translations. */

/** The row-level actions column every writable registry carries.
 *
 *  Edit and delete are separate grants in the matrix (`e` and `d`), and only
 *  the owner and the manager hold `d` on customers and vehicles — an advisor or
 *  a front-desk user can add and correct records but not remove them. The
 *  buttons follow that rather than showing a control the server would refuse. */
function RowActions({
  onEdit,
  onDelete,
  label,
}: {
  onEdit?: () => void
  onDelete?: () => void
  /** The record's own name, so the two icon buttons are distinguishable to a
   *  screen reader in a table of twenty identical pairs. */
  label: string
}) {
  const { t } = usePreferences()
  if (!onEdit && !onDelete) return null
  return (
    <div className="flex items-center justify-end gap-1">
      {onEdit ? (
        <button
          type="button"
          aria-label={`${t('Edit')} ${label}`}
          onClick={(event) => {
            event.stopPropagation()
            onEdit()
          }}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted transition-colors duration-150 hover:bg-inset hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <Icon name="Pencil" size={15} />
        </button>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          aria-label={`${t('Delete')} ${label}`}
          onClick={(event) => {
            event.stopPropagation()
            onDelete()
          }}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted transition-colors duration-150 hover:bg-inset hover:text-salis-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <Icon name="Trash2" size={15} />
        </button>
      ) : null}
    </div>
  )
}

/** One page of a registry — the server's own default page size. */
const REGISTRY_PAGE_SIZE = 25

/** The search-and-page path every registry shares: searched and paged **on the
 *  server** (DEF-002 for customers, DEF-008 for the rest).
 *
 *  These lists used to be page 1 of `useCollection(key)` — 25 rows — sieved in
 *  the browser, so a record past row 25 could be neither seen nor found by
 *  searching once a shop had more than one page of it. Now the search box's
 *  text goes out as `q` and the server searches its configured columns across
 *  every row (`server/src/registry.ts` `search`: plate, make & model, owner and
 *  VIN for vehicles; code, customer and vehicle for estimates; name and
 *  specialty for technicians; name and contact for fleets) and reports the real
 *  total; the table shows one page of it with a pager. A new search starts at
 *  page 1. `keepPrevious` keeps the current rows on screen while the next page
 *  or search result loads, instead of flashing the loading state on every
 *  keystroke. `filter` is sent as `filter[field]=value` (equality, on the
 *  collection's `filterable` columns). */
function useRegistryPage<K extends CollectionKey>(key: K, filter?: Query['filter']) {
  const [query, setQueryText] = useState('')
  const [page, setPage] = useState(1)
  const setQuery = useCallback((value: string) => {
    setQueryText(value)
    setPage(1)
  }, [])
  const listQuery = useMemo<Query>(
    () => ({
      page,
      pageSize: REGISTRY_PAGE_SIZE,
      ...(query.trim() ? { q: query.trim() } : {}),
      ...(filter && Object.keys(filter).length > 0 ? { filter } : {}),
    }),
    [page, query, filter],
  )
  const paged = usePagedCollection(key, listQuery, { keepPrevious: true })
  const rows = (paged.data?.rows ?? []) as readonly RowOf<K>[]
  const total = paged.data?.page.total ?? rows.length
  const pagination =
    total > REGISTRY_PAGE_SIZE
      ? { page, pageSize: REGISTRY_PAGE_SIZE, total, onPageChange: setPage }
      : undefined
  return {
    query,
    setQuery,
    rows,
    total,
    pagination,
    /** Back to page 1 — for a filter change, which narrows the set. */
    firstPage: () => setPage(1),
    isLoading: paged.isLoading,
    isError: paged.isError,
    error: paged.error,
    refetch: paged.refetch,
  }
}

function NoMatches({ query, icon, title, description, action }: {
  query: string
  icon: string
  title: string
  description: string
  /** Offered only when the list is genuinely empty — a search that matched
   *  nothing is fixed by changing the search, not by creating a record. */
  action?: ReactNode
}) {
  const { t } = usePreferences()
  return query ? (
    <EmptyState
      icon="SearchX"
      title={t('No results')}
      description={t('Nothing matches the current filters.')}
    />
  ) : (
    <EmptyState icon={icon} title={t(title)} description={t(description)} action={action} />
  )
}

// ── Customers ───────────────────────────────────────────────────────────────
/** `email` is typed on `Repository` itself now (F-020). */
type Customer = RowOf<'customers'>

const CUSTOMER_EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone' },
  { key: 'vehicles', label: 'Vehicles Count' },
  { key: 'spent', label: 'Total Spent' },
  { key: 'last', label: 'Last Visit' },
]

const CUSTOMER_IMPORT_FIELDS: ImportField[] = [
  { name: 'Name', required: true, example: 'Ahmed Al-Rashid' },
  { name: 'Phone', required: true, example: '+966 50 123 4567' },
  { name: 'Email', required: false, example: 'ahmed@example.com' },
  { name: 'Type', required: false, example: 'individual' },
]

export function Customers() {
  const { t } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()
  /* Searched and paged on the server (DEF-002): name, phone and email across
   * every row. See `useRegistryPage`. */
  const {
    query,
    setQuery,
    rows: filtered,
    total,
    pagination,
    isLoading,
    isError,
    error,
    refetch,
  } = useRegistryPage('customers')
  const remove = useDelete('customers')

  /** `undefined` is closed, `null` is "create", a row is "edit that row". The
   *  three-way state is what lets one modal serve both, mounted only while it
   *  is open so a second open starts from the record's values rather than from
   *  whatever the last edit left behind. */
  const [form, setForm] = useState<Customer | null | undefined>(undefined)
  const [doomed, setDoomed] = useState<Customer | undefined>(undefined)
  const [showExport, setShowExport] = useState(false)
  const [showImport, setShowImport] = useState(false)

  // Technicians, QC and suppliers may not see customer contact details.
  const hideContact = fieldHidden('Customer contact details')
  const mayEdit = can('customers', 'e')
  const mayDelete = can('customers', 'd')

  const columns: Column<Customer>[] = [
    { header: 'Name', cell: (c) => c.name },
    ...(hideContact
      ? []
      : [{ header: 'Phone', cell: (c: Customer) => c.phone, code: true }]),
    { header: 'Vehicles Count', cell: (c) => derived(c.vehicles) },
    { header: 'Total Spent', cell: (c) => <Money sar={parseSar(c.spent ?? '')} className="font-semibold" /> },
    { header: 'Last Visit', cell: (c) => derived(c.last && t(c.last)) },
    ...(mayEdit || mayDelete
      ? [
          {
            header: 'Actions',
            className: 'text-end',
            cell: (c: Customer) => (
              <RowActions
                label={c.name}
                onEdit={mayEdit ? () => setForm(c) : undefined}
                onDelete={mayDelete ? () => setDoomed(c) : undefined}
              />
            ),
          },
        ]
      : []),
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Users" title={t('Customers')} />
        {isError ? (
          <Card className="p-6">
            <ErrorState description={error?.message} onRetry={() => void refetch()} />
          </Card>
        ) : (
          <DataTable
            caption="Customer records"
            columns={columns}
            rows={filtered}
            rowKey={(c) => rowId(c) ?? c.name}
            loading={isLoading}
            pagination={pagination}
            onRowClick={(c) => navigate(`/customer-detail?id=${encodeURIComponent(rowId(c) ?? c.name)}`)}
            mobileCard={(c) => (
              <>
                <MobileCardHeader
                  title={c.name}
                  trailing={
                    <RowActions
                      label={c.name}
                      onEdit={mayEdit ? () => setForm(c) : undefined}
                      onDelete={mayDelete ? () => setDoomed(c) : undefined}
                    />
                  }
                />
                {hideContact ? null : (
                  <MobileCardRow label={t('Phone')}>
                    <span className="font-mono" dir="ltr">{c.phone}</span>
                  </MobileCardRow>
                )}
                <MobileCardRow label={t('Total Spent')}>
                  <Money sar={parseSar(c.spent ?? '')} className="font-semibold text-heading" />
                </MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Users" title={t('No customers yet')} />}
          />
        )}
        {form !== undefined ? (
          <CustomerFormModal open onClose={() => setForm(undefined)} customer={form ?? undefined} />
        ) : null}
        {doomed ? (
          <DeleteRecordModal open onClose={() => setDoomed(undefined)} kind="Customer" name={doomed.name}
            consequences={<Consequence label="Job cards and invoices keep their history" />}
            onConfirm={() => remove.mutateAsync({ id: rowId(doomed)! }).then(() => { setDoomed(undefined); toast.show({ title: t('Customer deleted') }) })} />
        ) : null}
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Customers')}
        search={{ value: query, onChange: setQuery }}
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => { setShowExport(!showExport); setShowImport(false) }}>
              <Icon name="Download" size={16} />
              {t('Export')}
            </Button>
            <Button variant="outline" size="md" onClick={() => { setShowImport(!showImport); setShowExport(false) }}>
              <Icon name="Upload" size={16} />
              {t('Import')}
            </Button>
            {can('customers', 'c') ? (
              <Button size="md" onClick={() => setForm(null)}>
                <Icon name="Plus" size={16} />
                {t('Add Customer')}
              </Button>
            ) : null}
          </>
        }
      />

      {showExport ? (
        <ExportCenter
          title="Export Customers"
          description="Export customer records to a file"
          columns={CUSTOMER_EXPORT_COLUMNS}
          totalRows={total}
          onExport={async () => { /* server-side export */ }}
          className="mb-4"
        />
      ) : null}

      {showImport ? (
        <ImportCenter
          title="Import Customers"
          description="Import customer records from a CSV or Excel file"
          fields={CUSTOMER_IMPORT_FIELDS}
          onImport={async () => ({ total: 0, imported: 0, skipped: 0, errors: [] })}
          className="mb-4"
        />
      ) : null}

      {isError ? (
        <Card className="p-6">
          <ErrorState description={error?.message} onRetry={() => void refetch()} />
        </Card>
      ) : (
        <DataTable
          caption="Customer records"
          columns={columns}
          rows={filtered}
          rowKey={(c) => rowId(c) ?? c.name}
          loading={isLoading}
          pagination={pagination}
          onRowClick={(c) =>
            navigate(`/customer-detail?id=${encodeURIComponent(rowId(c) ?? c.name)}`)
          }
          mobileCard={(c) => (
            <>
              <MobileCardHeader
                title={c.name}
                trailing={
                  <RowActions
                    label={c.name}
                    onEdit={mayEdit ? () => setForm(c) : undefined}
                    onDelete={mayDelete ? () => setDoomed(c) : undefined}
                  />
                }
              />
              {hideContact ? null : (
                <MobileCardRow label={t('Phone')}>
                  <span className="font-mono" dir="ltr">{c.phone}</span>
                </MobileCardRow>
              )}
              <MobileCardRow label={t('Vehicles Count')}>{derived(c.vehicles)}</MobileCardRow>
              <MobileCardRow label={t('Total Spent')}>
                <Money sar={parseSar(c.spent ?? '')} className="font-semibold text-heading" />
              </MobileCardRow>
              <MobileCardRow label={t('Last Visit')}>{derived(c.last && t(c.last))}</MobileCardRow>
            </>
          )}
          empty={
            <NoMatches
              query={query}
              icon="Users"
              title={t('No customers yet')}
              description={t('Customers are created at check-in or from the portal.')}
              action={
                can('customers', 'c') ? (
                  <Button size="md" onClick={() => setForm(null)}>
                    <Icon name="Plus" size={16} />
                    {t('Add Customer')}
                  </Button>
                ) : null
              }
            />
          }
        />
      )}

      {form !== undefined ? (
        <CustomerFormModal
          open
          onClose={() => setForm(undefined)}
          customer={form ?? undefined}
        />
      ) : null}

      {doomed ? (
        <DeleteRecordModal
          open
          onClose={() => setDoomed(undefined)}
          kind="Customer"
          name={doomed.name}
          consequences={
            <>
              <Consequence count={doomed.vehicles} label="vehicles stay in the registry" />
              <Consequence label="Job cards and invoices keep their history" />
            </>
          }
          onConfirm={async () => {
            const id = rowId(doomed)
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id })
            toast.show({ title: t('Customer deleted'), description: doomed.name })
          }}
        />
      ) : null}
    </>
  )
}

// ── Vehicles ────────────────────────────────────────────────────────────────
/** `vin`/`mileageKm` are typed on `Repository` itself now (F-020). */
type Vehicle = RowOf<'vehicles'>

export function Vehicles() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()
  const [activeFilters, setActiveFilters] = useState<ActiveFilter[]>([])
  /* Status is filtered on the server (`filter[status]`, one of the vehicle
   * statuses), so it narrows every row rather than the page on screen. The
   * server matches one value per field, so the status group is single-choice:
   * picking a second status replaces the first. */
  const status = activeFilters.find((f) => f.groupId === 'status')?.value
  const serverFilter = useMemo(() => (status ? { status } : undefined), [status])
  const {
    query,
    setQuery,
    rows: searched,
    pagination,
    firstPage,
    isLoading,
    isError,
    error,
    refetch,
  } = useRegistryPage('vehicles', serverFilter)
  const remove = useDelete('vehicles')

  const [form, setForm] = useState<Vehicle | null | undefined>(undefined)
  const [doomed, setDoomed] = useState<Vehicle | undefined>(undefined)
  const [showFilters, setShowFilters] = useState(false)

  const filterGroups = useMemo<FilterGroup[]>(() => {
    const makes = [...new Set(searched.map((v) => (v.make ?? '').split(' ')[0]))].filter(Boolean)
    return [
      { id: 'status', label: 'Status', icon: 'Activity', options: vehicleStatus.options },
      { id: 'make', label: 'Make', icon: 'Car', options: makes },
    ]
  }, [searched])

  const selectFilter = (groupId: string, value: string) => {
    setActiveFilters((prev) => [
      ...prev.filter((f) => groupId !== 'status' || f.groupId !== 'status'),
      { groupId, value },
    ])
    if (groupId === 'status') firstPage()
  }
  const removeFilter = (groupId: string, value: string) => {
    setActiveFilters((prev) => prev.filter((f) => f.groupId !== groupId || f.value !== value))
    if (groupId === 'status') firstPage()
  }
  const clearFilters = () => {
    setActiveFilters([])
    firstPage()
  }

  /* Make has no column of its own on the server (it is the first word of
   * `makeModel`, which the search box already reaches), so the make chips
   * narrow the page on screen; their options are the makes on that page. */
  const filtered = useMemo(() => {
    const makes = activeFilters.filter((f) => f.groupId === 'make').map((f) => f.value)
    if (makes.length === 0) return searched
    return searched.filter((v) => makes.includes((v.make ?? '').split(' ')[0]))
  }, [searched, activeFilters])

  const mayEdit = can('vehicles', 'e')
  const mayDelete = can('vehicles', 'd')

  const columns: Column<Vehicle>[] = [
    { header: 'Plate', cell: (v) => v.plate, code: true },
    { header: 'Make & Model', cell: (v) => v.make },
    { header: 'Owner', cell: (v) => derived(v.owner) },
    { header: 'Mileage', cell: (v) => <span className="font-mono text-[13px]" dir="ltr">{derived(v.mileage)}</span> },
    { header: 'Last Service', cell: (v) => derived(v.last && t(v.last)) },
    { header: 'Status', cell: (v) => <VehicleStatusBadge value={v.status} /> },
    ...(mayEdit || mayDelete
      ? [
          {
            header: 'Actions',
            className: 'text-end',
            cell: (v: Vehicle) => (
              <RowActions
                label={v.plate}
                onEdit={mayEdit ? () => setForm(v) : undefined}
                onDelete={mayDelete ? () => setDoomed(v) : undefined}
              />
            ),
          },
        ]
      : []),
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="Car"
          title={t('All Vehicles')}
          actions={
            can('vehicles', 'c') ? (
              <Button size="md" onClick={() => setForm(null)}>
                <Icon name="Plus" size={16} />
                {t('Add New Vehicle')}
              </Button>
            ) : null
          }
        />
        <div className="flex items-center gap-2">
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search vehicles...')}
            aria-label={t('Search vehicles')}
            inputSize="sm"
            className="flex-1"
          />
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)}>
            <Icon name="SlidersHorizontal" size={14} />
            {activeFilters.length > 0 ? `(${activeFilters.length})` : null}
          </Button>
        </div>
        {showFilters ? (
          <AdvancedFilters
            groups={filterGroups}
            active={activeFilters}
            onSelect={selectFilter}
            onRemove={removeFilter}
            onClear={clearFilters}
          />
        ) : null}
        {isError ? (
          <Card className="p-6">
            <ErrorState description={error?.message} onRetry={() => void refetch()} />
          </Card>
        ) : (
          <DataTable
            caption="Vehicle records"
            columns={columns}
            rows={filtered}
            rowKey={(v) => rowId(v) ?? v.plate}
            loading={isLoading}
            pagination={pagination}
            onRowClick={(v) => navigate(`/vehicle-detail?id=${encodeURIComponent(rowId(v) ?? v.plate)}`)}
            mobileCard={(v) => (
              <>
                <MobileCardHeader
                  title={v.plate}
                  code
                  trailing={
                    <span className="flex items-center gap-1">
                      <VehicleStatusBadge value={v.status} />
                    </span>
                  }
                />
                <MobileCardRow>{v.make}</MobileCardRow>
                <MobileCardRow label={t('Owner')}>{v.owner}</MobileCardRow>
                <MobileCardRow label={t('Mileage')}>
                  <span className="font-mono" dir="ltr">{derived(v.mileage)}</span>
                </MobileCardRow>
              </>
            )}
            empty={
              <NoMatches
                query={query}
                icon="Car"
                title={t('No vehicles yet')}
                description={t('Vehicles are added at check-in.')}
              />
            }
          />
        )}
        {form !== undefined ? (
          <VehicleFormModal open onClose={() => setForm(undefined)} vehicle={form ?? undefined} />
        ) : null}
        {doomed ? (
          <DeleteRecordModal
            open
            onClose={() => setDoomed(undefined)}
            kind="Vehicle"
            name={doomed.plate}
            code
            consequences={
              <>
                <Consequence label="Job cards keep this vehicle's history" />
                <Consequence label="The owner's customer record is not affected" />
              </>
            }
            onConfirm={async () => {
              const id = rowId(doomed)
              if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
              await remove.mutateAsync({ id })
              toast.show({ title: t('Vehicle deleted'), description: doomed.plate })
            }}
          />
        ) : null}
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('All Vehicles')}
        search={{ value: query, onChange: setQuery }}
        actions={
          <>
            <Button variant="outline" size="md" onClick={() => setShowFilters(!showFilters)}>
              <Icon name="SlidersHorizontal" size={16} />
              {t('Filters')}
              {activeFilters.length > 0 ? ` (${activeFilters.length})` : null}
            </Button>
            {can('vehicles', 'c') ? (
              <Button size="md" onClick={() => setForm(null)}>
                <Icon name="Plus" size={16} />
                {t('Add New Vehicle')}
              </Button>
            ) : null}
          </>
        }
      />

      {showFilters ? (
        <AdvancedFilters
          groups={filterGroups}
          active={activeFilters}
          onSelect={selectFilter}
          onRemove={removeFilter}
          onClear={clearFilters}
        />
      ) : null}

      {isError ? (
        <Card className="p-6">
          <ErrorState description={error?.message} onRetry={() => void refetch()} />
        </Card>
      ) : (
        <DataTable
          caption="Vehicle records"
          columns={columns}
          rows={filtered}
          rowKey={(v) => rowId(v) ?? v.plate}
          loading={isLoading}
          pagination={pagination}
          onRowClick={(v) => navigate(`/vehicle-detail?id=${encodeURIComponent(rowId(v) ?? v.plate)}`)}
          mobileCard={(v) => (
            <>
              <MobileCardHeader
                title={v.plate}
                code
                trailing={
                  <span className="flex items-center gap-1">
                    <VehicleStatusBadge value={v.status} />
                    <RowActions
                      label={v.plate}
                      onEdit={mayEdit ? () => setForm(v) : undefined}
                      onDelete={mayDelete ? () => setDoomed(v) : undefined}
                    />
                  </span>
                }
              />
              <MobileCardRow>{v.make}</MobileCardRow>
              <MobileCardRow label={t('Owner')}>{v.owner}</MobileCardRow>
              <MobileCardRow label={t('Mileage')}>
                <span className="font-mono" dir="ltr">{derived(v.mileage)}</span>
              </MobileCardRow>
              <MobileCardRow label={t('Last Service')}>{derived(v.last && t(v.last))}</MobileCardRow>
            </>
          )}
          empty={
            <NoMatches
              query={query}
              icon="Car"
              title={t('No vehicles yet')}
              description={t('Vehicles are added at check-in.')}
              action={
                can('vehicles', 'c') ? (
                  <Button size="md" onClick={() => setForm(null)}>
                    <Icon name="Plus" size={16} />
                    {t('Add New Vehicle')}
                  </Button>
                ) : null
              }
            />
          }
        />
      )}

      {form !== undefined ? (
        <VehicleFormModal open onClose={() => setForm(undefined)} vehicle={form ?? undefined} />
      ) : null}

      {doomed ? (
        <DeleteRecordModal
          open
          onClose={() => setDoomed(undefined)}
          kind="Vehicle"
          name={doomed.plate}
          code
          consequences={
            <>
              <Consequence label="Job cards keep this vehicle's history" />
              <Consequence label="The owner's customer record is not affected" />
            </>
          }
          onConfirm={async () => {
            const id = rowId(doomed)
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id })
            toast.show({ title: t('Vehicle deleted'), description: doomed.plate })
          }}
        />
      ) : null}
    </>
  )
}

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
    { header: 'Amount', cell: (e) => <Money sar={parseSar(e.amount)} className="font-semibold" /> },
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
                <Money sar={parseSar(e.amount)} className="font-semibold text-heading" />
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
              <Money sar={parseSar(e.amount)} className="font-semibold text-heading" />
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

  const rating = (value: string): ReactNode => (
    <span className="inline-flex items-center gap-1">
      <Icon name="Star" size={13} className="text-salis-orange" />
      <span className="font-mono text-[13px]" dir="ltr">{value}</span>
    </span>
  )

  const columns: Column<Tech>[] = [
    { header: 'Name', cell: (x) => x.name },
    { header: 'Specialty', cell: (x) => t(x.specialty) },
    { header: 'Active Jobs', cell: (x) => x.jobs },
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
              <MobileCardRow>{t(x.specialty)}</MobileCardRow>
              <MobileCardRow label={t('Active Jobs')}>{x.jobs}</MobileCardRow>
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
            <MobileCardRow label={t('Active Jobs')}>{x.jobs}</MobileCardRow>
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
