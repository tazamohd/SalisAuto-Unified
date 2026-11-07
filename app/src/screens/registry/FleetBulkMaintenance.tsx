import { useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { maintenanceApi, type MaintenanceStatus, type VehicleMaintenance } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { labelOfMinute } from '../workshop/schedule'
import { rowId } from './writes'

/** «صيانة جماعية · Bulk maintenance» — the fleet contract's third view
 *  (`FleetPlan.dc.html`): every vehicle the fleet owns, the next service each
 *  one is due for, and one action that books the chosen vehicles in.
 *
 *  Nothing is computed here. Each row's due state is the server's own answer
 *  from `GET /vehicles/:id/maintenance` (km and date rules applied to the last
 *  service and the odometer); the screen only picks the most urgent schedule
 *  per vehicle. Selection is client-side. Booking is one appointment per
 *  vehicle through the ordinary create seam (`useCreate('appointments')`), the
 *  same payload the kiosk and the portal booking send, so the server's bay
 *  overlap check and audit apply to each one. The vehicles are staggered one
 *  slot after another from the chosen start so they do not collide in the bay.
 *
 *  Without an API there are no schedules: the column says "Not measured" and
 *  booking is refused by the repository the way every other fixture write is.
 *  One result per vehicle is shown afterwards — a partial failure is listed,
 *  not folded into a success toast. */

type Vehicle = RowOf<'vehicles'>

const SLOT_MINUTES = 60
const DAY_END_MINUTE = 21 * 60

/** More urgent is higher. */
const RANK: Record<MaintenanceStatus, number> = { unknown: 0, ok: 1, due_soon: 2, due: 3, overdue: 4 }

const LABEL: Record<MaintenanceStatus, string> = {
  unknown: 'Not measured',
  ok: 'On schedule',
  due_soon: 'Due soon',
  due: 'Due',
  overdue: 'Overdue',
}

const TONE: Record<MaintenanceStatus, StatusTone> = {
  unknown: 'neutral',
  ok: 'neutral',
  due_soon: 'progress',
  due: 'attention',
  overdue: 'attention',
}

interface Outcome {
  plate: string
  ok: boolean
  message?: string
}

function urgent(data: VehicleMaintenance | undefined) {
  const rows = data?.rows ?? []
  return rows.reduce<(typeof rows)[number] | undefined>(
    (worst, row) => (!worst || RANK[row.status] > RANK[worst.status] ? row : worst),
    undefined,
  )
}

export function FleetBulkMaintenance({
  vehicles,
  loading,
  canBook,
}: {
  vehicles: readonly Vehicle[]
  loading: boolean
  /** The caller's `appointments:c` grant; the server re-checks it. */
  canBook: boolean
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const { confirm } = useModal()
  const create = useCreate('appointments')
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE })

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [date, setDate] = useState('')
  const [startMinute, setStartMinute] = useState(9 * 60)
  const [bay, setBay] = useState('')
  const [busy, setBusy] = useState(false)
  const [outcomes, setOutcomes] = useState<readonly Outcome[]>([])

  const schedules = useQueries({
    queries: vehicles.map((vehicle) => {
      const id = rowId(vehicle) ?? ''
      return {
        queryKey: ['vehicle-maintenance', id],
        queryFn: () => maintenanceApi!.forVehicle(id),
        enabled: maintenanceApi !== null && Boolean(id),
        retry: false,
      }
    }),
  })

  const rows = useMemo(
    () =>
      vehicles.map((vehicle, index) => {
        const next = urgent(schedules[index]?.data)
        return { vehicle, key: rowId(vehicle) ?? vehicle.plate, next, pending: schedules[index]?.isLoading ?? false }
      }),
    [vehicles, schedules],
  )

  const bayOptions = ((bays.data ?? []) as readonly { name: string; status?: string }[]).filter(
    (option) => option.status === undefined || option.status === 'active',
  )
  const chosen = rows.filter((row) => selected.has(row.key))
  const lastStart = startMinute + Math.max(chosen.length - 1, 0) * SLOT_MINUTES
  const timeOptions = Array.from({ length: (DAY_END_MINUTE - 7 * 60) / 30 + 1 }, (_, i) => 7 * 60 + i * 30)

  /* Why the primary is off, said next to it — never only a tooltip. */
  const reason = !canBook
    ? t('Your role cannot book appointments')
    : chosen.length === 0
      ? t('Choose at least one vehicle')
      : !date
        ? t('Pick a date')
        : !bay
          ? t('Pick a bay')
          : lastStart > DAY_END_MINUTE
            ? t('These vehicles do not fit in one day from this start time. Choose fewer, or an earlier start.')
            : null

  function selectDue() {
    setSelected(new Set(rows.filter((row) => row.next && RANK[row.next.status] >= RANK.due).map((row) => row.key)))
  }

  async function book() {
    const agreed = await confirm({
      title: 'Book the chosen vehicles?',
      description: `${chosen.length} ${t('appointments will be created, one per vehicle, a slot apart.')}`,
      confirmLabel: 'Book appointments',
      cancelLabel: 'Cancel',
    })
    if (!agreed) return
    setBusy(true)
    const results: Outcome[] = []
    for (const [index, row] of chosen.entries()) {
      const minute = startMinute + index * SLOT_MINUTES
      const { vehicle } = row
      const vehicleId = rowId(vehicle)
      try {
        await create.mutateAsync({
          input: {
            scheduledDate: date,
            timeLabel: labelOfMinute(minute),
            startMinute: minute,
            durationMins: SLOT_MINUTES,
            ...(vehicle.customerId ? { customerId: vehicle.customerId } : {}),
            customerName: vehicle.owner,
            ...(vehicleId ? { vehicleId } : {}),
            vehicleLabel: vehicle.make,
            plate: vehicle.plate,
            serviceLabel: row.next?.templateName ?? 'Maintenance',
            bay,
            status: 'awaiting',
          } as unknown as Partial<RowOf<'appointments'>>,
        })
        results.push({ plate: vehicle.plate, ok: true })
      } catch (cause) {
        results.push({ plate: vehicle.plate, ok: false, message: cause instanceof Error ? cause.message : undefined })
      }
    }
    setOutcomes(results)
    setBusy(false)
    const failed = results.filter((r) => !r.ok).length
    if (failed === 0) setSelected(new Set())
    toast.show({
      title: failed === 0 ? t('Appointments booked') : t('Some appointments were not booked'),
      description: `${results.length - failed} / ${results.length}`,
      error: failed > 0,
    })
  }

  const columns: Column<(typeof rows)[number]>[] = [
    { header: 'Plate', cell: ({ vehicle }) => <PlateTag plate={vehicle.plate} /> },
    { header: 'Vehicle', cell: ({ vehicle }) => <span dir="ltr">{vehicle.make}</span> },
    {
      header: 'Next service',
      cell: ({ next, pending }) =>
        next ? (
          <span className="flex flex-col gap-1">
            <span className="text-sm text-heading">{next.templateName}</span>
            <span className="text-xs text-muted">
              {next.dueDate ? (
                <span dir="ltr" className="font-mono">
                  {next.dueDate}
                </span>
              ) : null}
              {next.dueDate && next.dueKm != null ? ' · ' : null}
              {next.dueKm != null ? (
                <span dir="ltr" className="font-mono">
                  {next.dueKm.toLocaleString('en-US')} {t('km')}
                </span>
              ) : null}
            </span>
          </span>
        ) : (
          <span className="text-sm text-muted">{pending ? t('Loading...') : t('No service schedule is set for this vehicle.')}</span>
        ),
    },
    {
      header: 'Status',
      cell: ({ next }) => {
        const status = next?.status ?? 'unknown'
        return <StatusChip tone={TONE[status]}>{t(LABEL[status])}</StatusChip>
      },
    },
  ]

  const action = (
    <Button
      variant="primary"
      size={isMobile ? 'lg' : 'md'}
      className={isMobile ? 'flex-1' : undefined}
      loading={busy}
      disabled={Boolean(reason)}
      onClick={() => void book()}
    >
      <Icon name="CalendarPlus" size={16} />
      {t('Book appointments')}
    </Button>
  )

  const rowKey = (row: (typeof rows)[number]) => row.key

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="m-0 text-sm text-muted">
        {t('Choose the vehicles, pick a day, a start time and a bay. Each vehicle gets its own appointment, one slot after the other.')}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
          {t('Date')}
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-[180px]" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
          {t('Start time')}
          <Select value={startMinute} onChange={(event) => setStartMinute(Number(event.target.value))}>
            {timeOptions.map((minute) => (
              <option key={minute} value={minute}>
                {labelOfMinute(minute)}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
          {t('Bay')}
          <Select value={bay} onChange={(event) => setBay(event.target.value)}>
            <option value="">{t('Choose a bay')}</option>
            {bayOptions.map((option) => (
              <option key={option.name} value={option.name}>
                {option.name}
              </option>
            ))}
          </Select>
        </label>
        <Button variant="secondary" onClick={selectDue} disabled={rows.length === 0}>
          {t('Choose due and overdue')}
        </Button>
        {isMobile ? null : action}
      </div>

      {reason && !busy ? <p className="m-0 text-sm text-muted">{reason}</p> : null}

      <DataTable
        caption="Fleet vehicles"
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        loading={loading}
        minWidth={640}
        selection={{
          selected,
          onChange: setSelected,
          actions: [],
        }}
        emptyState={{
          title: 'No vehicles assigned',
          description: 'No vehicles are linked to this fleet through its customer accounts yet.',
        }}
        mobileCard={(row) => {
          const on = selected.has(row.key)
          const status = row.next?.status ?? 'unknown'
          return (
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-[var(--salis-blue)]"
                checked={on}
                onChange={() => {
                  const next = new Set(selected)
                  if (on) next.delete(row.key)
                  else next.add(row.key)
                  setSelected(next)
                }}
                aria-label={`${t('Select')} ${row.vehicle.plate}`}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-center justify-between gap-2">
                  <PlateTag plate={row.vehicle.plate} />
                  <StatusChip tone={TONE[status]}>{t(LABEL[status])}</StatusChip>
                </span>
                <span dir="ltr" className="text-sm text-heading">
                  {row.vehicle.make}
                </span>
                {row.next ? <span className="text-xs text-muted">{row.next.templateName}</span> : null}
              </span>
            </label>
          )
        }}
      />

      {outcomes.length ? (
        <section aria-label={t('Booking results')} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <h3 className="m-0 text-sm font-semibold text-heading">{t('Booking results')}</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {outcomes.map((outcome) => (
              <li key={outcome.plate} className="flex flex-wrap items-center gap-2 text-sm text-heading">
                <PlateTag plate={outcome.plate} />
                <StatusChip tone={outcome.ok ? 'done' : 'attention'}>
                  {outcome.ok ? t('Booked') : t('Not booked')}
                </StatusChip>
                {outcome.message ? <span className="text-xs text-muted">{outcome.message}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {isMobile ? <BottomActionBar>{action}</BottomActionBar> : null}
    </div>
  )
}
