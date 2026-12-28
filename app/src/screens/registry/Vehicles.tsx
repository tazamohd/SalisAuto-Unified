// Design: project/workshop-flow/Vehicles.dc.html
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { VehicleStatus } from '@contract'
import { useCommand, type Command } from '@/components/shell/commands'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { ScanButton } from '@/components/ui/CameraCapture'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PlateTag } from '@/components/ui/PlateTag'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useDelete, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { VehicleFormModal } from './VehicleForm'
import { RowActions, useRegistryPage } from './registry-shared'
import {
  NextService,
  VehicleCard,
  VehicleFigures,
  VehicleTags,
  countText,
  presenceFigure,
  useVehicleCounts,
  useVehiclePresence,
  useVehicleSignals,
} from './vehicles-parts'
import { derived, refuseDemoWrite, rowId } from './writes'

/** The staff vehicle register (`Vehicles`, `/vehicles`), drawn to the
 *  workshop-flow board `Vehicles{,.Mobile}.dc.html`.
 *
 *  Desktop: breadcrumb with the Customers link, the title with «New vehicle»,
 *  the figures, the search with the status chips, then one row per vehicle —
 *  plate, vehicle, owner, odometer, last visit, next service and status. Phone:
 *  the shell's app bar titled «Vehicles», then `PhoneBoard`'s `h1` with the
 *  total, the search, chips and cards, over a `BottomActionBar` whose primary
 *  is the new vehicle.
 *
 *  Searched, filtered and paged on the server (DEF-008): the search reaches
 *  plate, make and model, owner and VIN across every row, and a status chip is
 *  `filter[status]`, so it narrows the whole register rather than the page.
 *  The chip counts and the first two figures are the server's own totals.
 *
 *  Live-only, because only the API holds them: the «Service due» figure and the
 *  «Next service» column (`GET /service-reminders`), and the papers-expiring
 *  figure and tag (`GET /document-expiries`). A fixture build draws neither,
 *  rather than an invented zero.
 *
 *  «Scan VIN» is the native camera scanner already used by the vehicle form's
 *  VIN field, feeding the search — which matches VIN — so a scanned VIN finds
 *  its car. Off native it renders nothing; the search box is the fallback.
 *
 *  Not drawn because nothing serves them (recorded in WAVE-0): the
 *  individuals/fleet split and the fleet chip and tag (a vehicle row carries
 *  no account type, and the list cannot filter on its owner's), the bays and
 *  waiting split and the «waiting for parts» tag (no vehicle-level read of
 *  either), and the «Due» and «Docs expiring» chips (the server filters
 *  vehicles on status and owner only; a page-local filter would hide matches
 *  on other pages, the failure DEF-008 removed).
 *
 *  Kept from the screen before the port, because the board does not draw
 *  them and they are what a register is for: edit and delete per row, gated
 *  on `vehicles:e` and `vehicles:d`. The make filter is not kept: it narrowed
 *  only the page on screen, and the search already matches make and model. */

type Vehicle = RowOf<'vehicles'>
type StatusFilter = 'all' | VehicleStatus

const STATUS_CHIPS: readonly [StatusFilter, string][] = [
  ['all', 'All'],
  ['service', 'In Service'],
  ['active', 'Active'],
  ['inactive', 'Inactive'],
]

const vehicleHref = (v: Vehicle) => `/vehicle-detail?id=${encodeURIComponent(rowId(v) ?? v.plate)}`

export function Vehicles() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()

  const [status, setStatus] = useState<StatusFilter>('all')
  const serverFilter = useMemo(() => (status === 'all' ? undefined : { status }), [status])
  const { query, setQuery, rows, pagination, firstPage, isLoading, isError, error, refetch } = useRegistryPage(
    'vehicles',
    serverFilter,
  )
  const remove = useDelete('vehicles')
  const counts = useVehicleCounts()
  const signals = useVehicleSignals(can('vehicles', 'v'))
  const presence = useVehiclePresence(can('vehicles', 'v'))

  const [form, setForm] = useState<Vehicle | null | undefined>(undefined)
  const [doomed, setDoomed] = useState<Vehicle | undefined>(undefined)

  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')
  const mayDelete = can('vehicles', 'd')

  /* The command palette's "Add New Vehicle" (N). */
  const commands = useMemo<Command[]>(
    () =>
      mayCreate
        ? [
            {
              id: 'vehicles:add',
              label: 'Add New Vehicle',
              icon: 'Car',
              group: 'create',
              keywords: ['vehicle', 'car', 'plate', 'create', 'new'],
              shortcut: 'N',
              run: () => setForm(null),
            },
          ]
        : [],
    [mayCreate]
  )
  useCommand(commands)

  const pickStatus = (next: StatusFilter) => {
    setStatus(next)
    firstPage()
  }

  const columns: Column<Vehicle>[] = [
    {
      header: 'Plate',
      cell: (v) => (
        <Link to={vehicleHref(v)} className="no-underline" onClick={(event) => event.stopPropagation()}>
          <PlateTag plate={v.plate} className="border-2 border-heading text-[13px]" />
        </Link>
      ),
    },
    { header: 'Vehicle', cell: (v) => <span className="font-semibold text-heading">{v.make}</span> },
    {
      header: 'Owner',
      cell: (v) =>
        v.customerId && v.owner ? (
          <Link
            to={`/customer-detail?id=${encodeURIComponent(v.customerId)}`}
            className="text-salis-blue no-underline hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {v.owner}
          </Link>
        ) : (
          derived(v.owner)
        ),
    },
    {
      header: 'Odometer',
      align: 'end',
      cell: (v) => (
        <span className="font-mono text-[13px]" dir="ltr">
          {derived(v.mileage)}
        </span>
      ),
    },
    { header: 'Last visit', cell: (v) => <span className="text-muted">{derived(v.last && t(v.last))}</span> },
    ...(signals.remindersOn
      ? [{ header: 'Next service', cell: (v: Vehicle) => <NextService reminder={signals.nextOf(v)} className="text-[13px]" /> }]
      : []),
    { header: 'Status', cell: (v) => <VehicleTags vehicle={v} signals={signals} /> },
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

  const chipCount = (key: StatusFilter) => countText(key === 'all' ? counts.all : counts[key])

  const searchAndFilter = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Plate, model, owner or VIN')}
          aria-label={t('Search vehicles')}
          className="min-w-0 flex-1"
        />
        <ScanButton kind="vin" onCode={(code) => setQuery(code)} className="h-11 w-11" />
      </div>
      <ChipGroup label={t('Filter by status')} className="flex-nowrap overflow-x-auto">
        {STATUS_CHIPS.map(([key, label]) => (
          <Chip
            key={key}
            label={`${t(label)} (${chipCount(key)})`}
            selected={status === key}
            onToggle={() => pickStatus(key)}
          />
        ))}
      </ChipGroup>
    </div>
  )

  /* The phone board carries no figure strip, so the one count the server
   * owns — the vehicles in the workshop now — rides under the total. It is
   * the same figure the wide board's tile shows, read the same way, so the
   * two compositions of this screen cannot disagree. */
  const presenceStat = presence.on ? (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5">
      <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-heading">
        <Icon name="Wrench" size={14} className="shrink-0 text-salis-blue" />
        {t('In the workshop now')}
      </span>
      <span dir="ltr" className="font-mono text-sm font-bold text-heading">
        {presenceFigure(presence)}
      </span>
    </div>
  ) : null

  const newVehicle = mayCreate ? (
    <Button size={isMobile ? 'lg' : 'md'} className={isMobile ? 'w-full' : undefined} onClick={() => setForm(null)}>
      <Icon name="Plus" size={16} />
      {t('Add New Vehicle')}
    </Button>
  ) : null

  const table = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Vehicle records"
      columns={columns}
      rows={rows}
      rowKey={(v) => rowId(v) ?? v.plate}
      loading={isLoading}
      pagination={pagination}
      minWidth={960}
      onRowClick={(v) => navigate(vehicleHref(v))}
      mobileCard={(v) => <VehicleCard vehicle={v} signals={signals} />}
      empty={
        /* A search or a status chip that matched nothing is fixed by changing
         * it, so only a genuinely empty register offers «New vehicle» (and on
         * the phone the action bar already does). */
        query || status !== 'all' ? (
          <EmptyState icon="SearchX" title="No results" description="Nothing matches the current filters." />
        ) : (
          <EmptyState
            icon="Car"
            title="No vehicles yet"
            description="Vehicles are added at check-in."
            action={isMobile ? undefined : newVehicle}
          />
        )
      }
    />
  )

  const modals = (
    <>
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
            /* A demo build cannot delete: say so instead of reporting a
             * success that never reached the server (SAL-05). */
            refuseDemoWrite(t)
            const id = rowId(doomed)
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            if (remove.isPending) return
            await remove.mutateAsync({ id })
            toast.show({ title: t('Vehicle deleted'), description: doomed.plate })
          }}
        />
      ) : null}
    </>
  )

  if (isMobile) {
    return (
      <>
        <PhoneBoard
          title="Vehicles"
          subtitle={
            <>
              {`${t('Total')} · `}
              <span dir="ltr" className="font-mono">
                {countText(counts.all)}
              </span>
            </>
          }
          actionBar={newVehicle ?? undefined}
        >
          {presenceStat}
          {searchAndFilter}
          {table}
        </PhoneBoard>
        {modals}
      </>
    )
  }

  return (
    <>
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
            <Link to="/dashboard" className="text-muted no-underline hover:text-salis-blue">
              {t('Dashboard')}
            </Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="truncate font-semibold text-heading">
              {t('Vehicles')}
            </span>
          </nav>
          {can('customers', 'v') ? (
            <Link to="/customers" className="text-sm font-semibold text-salis-blue no-underline hover:underline">
              {t('Customers')}
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Vehicles')}</h1>
            <span className="text-[15px] text-muted">{t('Every vehicle registered with the workshop')}</span>
          </div>
          {newVehicle}
        </div>
        <VehicleFigures counts={counts} signals={signals} presence={presence} />
        {searchAndFilter}
        {table}
      </div>
      {modals}
    </>
  )
}
