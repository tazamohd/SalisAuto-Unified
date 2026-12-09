// Design: project/workshop-flow/FleetPlan.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueries } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { EmptyState, Loading, SuccessState } from '@/components/ui/States'
import { maintenanceApi, type MaintenanceStatus, type VehicleMaintenance } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { labelOfMinute } from '../workshop/schedule'
import { repositoryMessage, rowId } from './writes'
import { refusalText } from '@/lib/refusal-text'

/** «صيانة جماعية · Bulk maintenance» (`FleetPlan{,.Mobile}.dc.html`): every
 *  vehicle the fleet owns, the next service each one is due for, and one
 *  action that books the chosen vehicles in. Rendered by the `FleetPlan`
 *  screen; it was the fleet contract's second tab until the port gave it the
 *  board's own page.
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
 *  The board's day picker shows each day's free bay hours, and each vehicle
 *  its own estimated hours. Neither exists: nothing in the server measures a
 *  bay's free capacity for a day, and a maintenance schedule carries no
 *  duration. So the day is a date, a start time and a bay, every vehicle gets
 *  one fixed slot, and a collision is the server's overlap refusal, reported
 *  per vehicle. The board's "suggestion only" card has no source either and
 *  is not drawn.
 *
 *  Without an API there are no schedules: the column says "Not measured" and
 *  booking is refused by the repository the way every other fixture write is.
 *  One result per vehicle is shown afterwards — a partial failure is listed,
 *  not folded into a success. Only a batch that booked every vehicle ends on
 *  the board's confirmation panel. */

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

const LINK_SECONDARY =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue'

export function FleetBulkMaintenance({
  vehicles,
  loading,
  canBook,
  accountHref,
  frame,
}: {
  vehicles: readonly Vehicle[]
  loading: boolean
  /** The caller's `appointments:c` grant; the server re-checks it. */
  canBook: boolean
  /** The fleet account, for the confirmation panel's way back. */
  accountHref?: string
  /** On the phone the screen owns the chrome: it places the scroller and the
   *  action bar, and this hands it both. Absent, the action sits in the day
   *  card as on the desktop board. */
  frame?: (content: ReactNode, action: ReactNode) => ReactNode
}) {
  const { t, rtl } = usePreferences()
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
  /** The window the last fully-booked batch took, for the confirmation. */
  const [booked, setBooked] = useState<{ count: number; window: string } | null>(null)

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
        return { vehicle, key: vehicle.plate, next, pending: schedules[index]?.isLoading ?? false }
      }),
    [vehicles, schedules],
  )

  const bayOptions = ((bays.data ?? []) as readonly { name: string; status?: string }[]).filter(
    (option) => option.status === undefined || option.status === 'active',
  )
  const chosen = rows.filter((row) => selected.has(row.key))
  const lastStart = startMinute + Math.max(chosen.length - 1, 0) * SLOT_MINUTES
  const timeOptions = Array.from({ length: (DAY_END_MINUTE - 7 * 60) / 30 + 1 }, (_, i) => 7 * 60 + i * 30)
  const slotWindow =
    chosen.length > 0
      ? `${labelOfMinute(startMinute)} – ${labelOfMinute(startMinute + chosen.length * SLOT_MINUTES)}`
      : null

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

  function toggle(key: string) {
    const next = new Set(selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setSelected(next)
  }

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
        /* The server's own sentence names *which* booking rule refused
         * ("Bay 1 is taken at that time") — in the reader's language when it
         * sent both, never replaced by a generic line. */
        results.push({
          plate: vehicle.plate,
          ok: false,
          message:
            repositoryMessage(cause, t, rtl) ??
            (cause instanceof Error ? cause.message : refusalText(cause, t, rtl)),
        })
      }
    }
    setOutcomes(results)
    setBusy(false)
    const failed = results.filter((r) => !r.ok).length
    if (failed === 0) {
      setBooked({ count: results.length, window: `${date} · ${slotWindow ?? ''} · ${bay}` })
      setSelected(new Set())
    }
    toast.show({
      title: failed === 0 ? t('Appointments booked') : t('Some appointments were not booked'),
      description: `${results.length - failed} / ${results.length}`,
      error: failed > 0,
    })
  }

  const results = outcomes.length ? (
    <section aria-label={t('Booking results')} className="flex flex-col gap-2">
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
  ) : null

  /* The board's confirmation: a batch that booked every vehicle replaces the
   * form, and the live region announces it. */
  if (booked) {
    const panel = (
      <SuccessState className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
          <Icon name="Check" size={32} />
        </span>
        <h2 className="m-0 text-xl font-bold text-heading">
          <span dir="ltr">{booked.count}</span> {t('appointments booked')}
        </h2>
        <span dir="ltr" className="font-mono text-sm text-muted">
          {booked.window}
        </span>
        <div className="w-full max-w-[420px] text-start">{results}</div>
        <div className="flex flex-wrap justify-center gap-2">
          {accountHref ? (
            <Link to={accountHref} className={LINK_SECONDARY}>
              {t('Fleet account')}
            </Link>
          ) : null}
          <Link to="/appointments" className={LINK_SECONDARY}>
            {t('Appointments')}
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setBooked(null)
              setOutcomes([])
            }}
          >
            {t('Plan another visit')}
          </Button>
        </div>
      </SuccessState>
    )
    return frame ? <>{frame(panel, null)}</> : panel
  }

  const action = (
    <div className="flex flex-col items-stretch gap-2">
      {reason && !busy ? <p className="m-0 text-sm text-orange-ink">{reason}</p> : null}
      <Button
        variant="primary"
        size={isMobile ? 'lg' : 'md'}
        className="w-full"
        loading={busy}
        disabled={Boolean(reason)}
        onClick={() => void book()}
      >
        <Icon name="CalendarPlus" size={16} />
        {t('Book appointments')}
      </Button>
    </div>
  )

  const list = (
    <Card className="flex flex-col gap-2 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
          {t('1. Due vehicles')}
          <span className="text-xs font-normal text-muted">{t('By odometer and date')}</span>
        </h2>
        <Button variant="secondary" size="sm" onClick={selectDue} disabled={rows.length === 0}>
          {t('Choose due and overdue')}
        </Button>
      </div>
      {loading ? (
        <Loading label={t('Loading...')} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="Car"
          title="No vehicles assigned"
          description="No vehicles are linked to this fleet through its customer accounts yet."
        />
      ) : (
        <ul aria-label={t('Fleet vehicles')} className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((row) => {
            const on = selected.has(row.key)
            const status = row.next?.status ?? 'unknown'
            return (
              <li key={row.key}>
                <label
                  className={cn(
                    'flex min-h-[60px] cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2',
                    on ? 'border-salis-blue bg-blue-tint text-blue-ink' : 'border-border bg-card text-heading',
                  )}
                >
                  <input
                    type="checkbox"
                    className="h-5 w-5 flex-shrink-0 accent-[var(--salis-blue)]"
                    checked={on}
                    onChange={() => toggle(row.key)}
                    aria-label={`${t('Select')} ${row.vehicle.plate}`}
                  />
                  <PlateTag plate={row.vehicle.plate} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span dir="ltr" className="truncate text-start text-sm font-semibold rtl:text-end">
                      {row.vehicle.make}
                    </span>
                    <span className="text-xs opacity-80">
                      {row.next ? (
                        <>
                          <span>{row.next.templateName}</span>
                          {row.next.dueDate ? (
                            <>
                              {' · '}
                              <span dir="ltr" className="font-mono">
                                {row.next.dueDate}
                              </span>
                            </>
                          ) : null}
                          {row.next.dueKm != null ? (
                            <>
                              {' · '}
                              <span dir="ltr" className="font-mono">
                                {row.next.dueKm.toLocaleString('en-US')} {t('km')}
                              </span>
                            </>
                          ) : null}
                        </>
                      ) : row.pending ? (
                        t('Loading...')
                      ) : (
                        t('No service schedule is set for this vehicle.')
                      )}
                    </span>
                  </span>
                  <StatusChip tone={TONE[status]}>{t(LABEL[status])}</StatusChip>
                </label>
              </li>
            )
          })}
        </ul>
      )}
      {results}
    </Card>
  )

  const day = (
    <Card className="flex flex-col gap-3 px-5 py-4">
      <h2 className="m-0 flex flex-wrap items-baseline gap-2 text-base font-bold text-heading">
        {t('2. Day')}
        <span className="text-xs font-normal text-muted">{t('One slot per vehicle, one after the other')}</span>
      </h2>
      <label className="flex flex-col gap-1 text-sm font-semibold text-heading">
        {t('Date')}
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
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
      </div>
      <p className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-body">
        <span>
          {t('Vehicles chosen')}: <span dir="ltr" className="font-mono font-semibold">{chosen.length}</span>
        </span>
        {slotWindow ? (
          <span dir="ltr" className="font-mono font-semibold text-blue-ink">
            {slotWindow}
          </span>
        ) : null}
      </p>
      {frame ? null : action}
    </Card>
  )

  const content = (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">{list}</div>
      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">{day}</div>
    </div>
  )

  return frame ? <>{frame(content, action)}</> : content
}
