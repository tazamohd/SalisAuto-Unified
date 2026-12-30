// Design: project/workshop-flow/Vehicles.dc.html
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useCommand, type Command } from '@/components/shell/commands'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { ScanButton } from '@/components/ui/CameraCapture'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PlateTag } from '@/components/ui/PlateTag'
import { Search } from '@/components/ui/Search'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { vehicleRegisterApi, type RegisterVehicle } from '@/data/repository/apis-vehicle-register'
import { useDelete } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { VehicleFormModal } from './VehicleForm'
import { ShownCount } from './register-list'
import { NoMatches, RowActions } from './registry-shared'
import { VIEWS, useVehicleFigures, useVehiclesList, type VehicleView } from './vehicles-list'
import { LastVisit, NextService, OwnerName, VehicleCard, VehicleKpis, VehicleTags } from './vehicles-parts'
import { derived, refuseDemoWrite, rowId } from './writes'

/** The staff vehicle register (`Vehicles`, `/vehicles`), drawn to the
 *  workshop-flow board `Vehicles{,.Mobile}.dc.html`.
 *
 *  Desktop: breadcrumb with the Customers link, the title with its actions, the
 *  figures, the search with its count and the views, then one row per vehicle:
 *  plate, vehicle, owner, odometer, last visit, next service and status. Phone:
 *  the shell's app bar titled «Vehicles», then `PhoneBoard`'s `h1` with the
 *  total, the search, views, count and cards, over a `BottomActionBar`.
 *
 *  With a server everything comes from `GET /vehicle-register`
 *  (`vehicles-list.ts`): searched by plate, make and model, owner or VIN, and
 *  narrowed by view, over every row rather than the page on screen. What the
 *  person's role may not read (whose car it is, the shop) arrives as null and
 *  is not drawn. The chosen view is in the address (`?view=papers`), so a
 *  figure is a link to the vehicles it counts and a view survives a reload.
 *
 *  The demo build has no visits, reminders or papers, so it lists the fixtures
 *  by their own status and draws neither the figures nor the views it could
 *  only invent.
 *
 *  «Add New Vehicle» registers a car for a customer already on file. The
 *  board's «New vehicle» opens the page that takes a new customer and their car
 *  together, so that page is offered beside it.
 *
 *  «Scan VIN» is the native camera scanner already used by the vehicle form's
 *  VIN field, feeding the search, so a scanned VIN finds its car. Off native it
 *  renders nothing; the search box is the fallback.
 *
 *  Kept from the screen before the port: edit and delete per row, gated on
 *  `vehicles:e` and `vehicles:d`. */

type Vehicle = RegisterVehicle

const vehicleHref = (v: Vehicle) => `/vehicle-detail?id=${encodeURIComponent(rowId(v) ?? v.plate)}`

export function Vehicles() {
  const { t } = usePreferences()
  const { can, roleMeta } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()

  const [params, setParams] = useSearchParams()
  const figures = useVehicleFigures()
  const { counts } = figures
  /* Someone scoped to their own work sees too few job cards to say who is in. */
  const seesAll = roleMeta.scope !== 'own' && roleMeta.scope !== 'assigned'
  /* A view this person has no answer for is not offered, and an address naming
   * one, or none this build knows, falls back to every vehicle. */
  const views = VIEWS.filter(([key]) =>
    key === 'fleet' || key === 'ownerless' ? seesAll && can('customers', 'v') : key === 'shop' ? seesAll && can('jobcards', 'v') : true,
  )
  const asked = params.get('view')
  const view: VehicleView = views.find(([key]) => key === asked)?.[0] ?? 'all'
  const pickView = (next: VehicleView) =>
    setParams(
      (current) => {
        const wanted = new URLSearchParams(current)
        if (next === 'all') wanted.delete('view')
        else wanted.set('view', next)
        return wanted
      },
      { replace: true },
    )

  const { query, setQuery, rows, total, totalIsLowerBound, pagination, isLoading, isError, error, refetch } =
    useVehiclesList(view)
  const remove = useDelete('vehicles')

  const [form, setForm] = useState<Vehicle | null | undefined>(undefined)
  const [doomed, setDoomed] = useState<Vehicle | undefined>(undefined)

  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')
  const mayDelete = can('vehicles', 'd')
  const mayCreateWithCustomer = mayCreate && can('customers', 'c')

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

  const shownLine = isLoading ? null : <ShownCount shown={rows.length} total={total} totalIsLowerBound={totalIsLowerBound} />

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
            className="text-link no-underline hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {v.owner}
          </Link>
        ) : (
          <OwnerName vehicle={v} />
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
    { header: 'Last visit', cell: (v) => <span className="text-muted"><LastVisit vehicle={v} /></span> },
    ...(vehicleRegisterApi
      ? [{ header: 'Next service', cell: (v: Vehicle) => <NextService vehicle={v} className="text-[13px]" /> }]
      : []),
    { header: 'Status', cell: (v) => <VehicleTags vehicle={v} /> },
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

  const searchAndFilter = (
    <div className="flex flex-col gap-3">
      <div className={cn('flex items-center gap-2', !isMobile && 'flex-wrap')}>
        <Search
          value={query}
          onChange={setQuery}
          label="Search vehicles"
          placeholder={t('Plate, model, owner or VIN')}
          className={cn('h-12 min-w-0 bg-card', isMobile ? 'flex-1' : 'flex-[1_1_320px]')}
        />
        <ScanButton kind="vin" onCode={(code) => setQuery(code)} className="h-11 w-11" />
        {isMobile ? null : shownLine}
      </div>
      <ChipGroup label={t('Filter')} className="flex-nowrap overflow-x-auto">
        {views.map(([key, label]) => (
          <Chip
            key={key}
            label={counts[key] == null ? t(label) : `${t(label)} (${counts[key]})`}
            selected={view === key}
            onToggle={() => pickView(key)}
          />
        ))}
      </ChipGroup>
      {isMobile ? shownLine : null}
    </div>
  )

  const newVehicle = mayCreate ? (
    <Button
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'min-h-[52px] flex-1' : undefined}
      onClick={() => setForm(null)}
    >
      {isMobile && mayCreateWithCustomer ? null : <Icon name="Plus" size={16} />}
      {t('Add New Vehicle')}
    </Button>
  ) : null
  const newCustomerLink = mayCreateWithCustomer ? (
    <Link
      to="/customers/new"
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue',
        isMobile && 'min-h-[52px] flex-1 px-3 text-center',
      )}
    >
      {isMobile ? null : <Icon name="UserPlus" size={16} />}
      {t('New customer & vehicle')}
    </Link>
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
      mobileCard={(v) => <VehicleCard vehicle={v} />}
      empty={
        /* On the phone the action bar already offers a new vehicle. */
        <NoMatches
          query={query || (view === 'all' ? '' : view)}
          icon="Car"
          title="No vehicles yet"
          description="Vehicles are added at check-in."
          action={isMobile ? undefined : newVehicle}
        />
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
                {counts.all ?? '…'}
              </span>
            </>
          }
          actionBar={
            newVehicle ? (
              <div className="flex w-full gap-2">
                {newCustomerLink}
                {newVehicle}
              </div>
            ) : undefined
          }
        >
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
            <Link to="/customers" className="inline-flex min-h-11 items-center text-sm font-semibold text-link no-underline hover:text-salis-blue">
              {t('Customers')}
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Vehicles')}</h1>
            <span className="text-[15px] text-muted">{t('Every vehicle registered with the workshop')}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {newCustomerLink}
            {newVehicle}
          </div>
        </div>
        <VehicleKpis figures={figures} />
        {searchAndFilter}
        {table}
      </div>
      {modals}
    </>
  )
}
