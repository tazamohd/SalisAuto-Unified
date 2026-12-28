import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { daysUntilExpiry, type VehicleStatus } from '@contract'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { documentExpiryApi, type Query } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { VehicleStatusBadge } from './badges'
import { derived, rowId } from './writes'
import { vehiclePresenceApi, vehicleReminderApi, type VehicleReminderRow } from './vehicles-api'

/** The pieces of the Vehicles screen (`Vehicles.tsx`) that both compositions
 *  share: the counts, the per-vehicle signals, the figures, the next-service
 *  cell, the tags and the phone card. Private to this directory. */

type Vehicle = RowOf<'vehicles'>

/** How far ahead "docs expiring" looks — the board's «خلال 30 يوماً». */
const EXPIRY_WINDOW_DAYS = 30

// ── Counts ──────────────────────────────────────────────────────────────────

interface VehicleCount {
  value: number
  /** The server stopped counting; the value is a floor. */
  lowerBound: boolean
}

/** The size of the register, or of one status in it, read as the server's
 *  `page.total` for a one-row page — so it counts every vehicle, not the page
 *  on screen. */
function useVehicleCount(status?: VehicleStatus) {
  const query = useMemo<Query>(() => ({ page: 1, pageSize: 1, ...(status ? { filter: { status } } : {}) }), [status])
  const paged = usePagedCollection('vehicles', query)
  const count: VehicleCount | undefined = paged.data
    ? { value: paged.data.page.total, lowerBound: Boolean(paged.data.page.totalIsLowerBound) }
    : undefined
  return { count, isLoading: paged.isLoading, isError: paged.isError }
}

/** The register's total and each status's share of it. Fixed hook order: one
 *  count per status, always.
 *
 *  This is the register's own tally: the share of vehicles whose stored
 *  `status` says "service". It is what the In Service chip filters, so it
 *  has to match the rows it filters.
 *
 *  The figure above the register — the vehicles in the workshop now — is a
 *  different number and comes from the server's open job cards
 *  (`GET /vehicle-presence`): a vehicle is in the workshop while a card is
 *  open, not while somebody typed a word in a field. */
export function useVehicleCounts() {
  const all = useVehicleCount()
  const active = useVehicleCount('active')
  const service = useVehicleCount('service')
  const inactive = useVehicleCount('inactive')
  return { all, active, service, inactive }
}

type VehicleCounts = ReturnType<typeof useVehicleCounts>

/** `3,104`, `3,104+` for a floor, `…` while loading, `—` when it failed. */
export function countText(c: ReturnType<typeof useVehicleCount>): string {
  if (c.count) return `${c.count.value.toLocaleString('en-US')}${c.count.lowerBound ? '+' : ''}`
  return c.isError ? '—' : '…'
}

// ── Per-vehicle signals: next service and expiring papers ───────────────────

/** The reminder that matters on the list, as on the delivery desk: the first
 *  `due` one, else the first still `pending`. The route orders `due` first. */
function nextReminderByVehicle(rows: readonly VehicleReminderRow[]): Map<string, VehicleReminderRow> {
  const next = new Map<string, VehicleReminderRow>()
  for (const status of ['due', 'pending']) {
    for (const row of rows) {
      if (row.status === status && !next.has(row.vehicleId)) next.set(row.vehicleId, row)
    }
  }
  return next
}

/** What the server knows about each vehicle beyond its own row: its next
 *  service (`GET /service-reminders`) and whether one of its papers runs out
 *  within the window (`GET /document-expiries`). Both are live-only reads —
 *  `null` APIs on a fixture build — and both need `vehicles:v`, which the
 *  caller passes as `enabled`. */
export function useVehicleSignals(enabled: boolean) {
  const remindersOn = enabled && vehicleReminderApi !== null
  const alertsOn = enabled && documentExpiryApi !== null

  const reminders = useQuery({
    queryKey: ['service-reminders', 'all'],
    queryFn: () => vehicleReminderApi!.list(),
    enabled: remindersOn,
    retry: false,
  })
  /* The same key and read as the dashboard's expiry card, so the two share
   * one cache entry and cannot disagree. */
  const alerts = useQuery({
    queryKey: ['document-expiries'],
    queryFn: () => documentExpiryApi!.listAlerts(),
    enabled: alertsOn,
    retry: false,
  })

  const nextService = useMemo(
    () => nextReminderByVehicle(reminders.data?.rows ?? []),
    [reminders.data],
  )
  /* Distinct vehicles with an outstanding alert whose paper ends inside the
   * window, counted from today as the server counts (UTC calendar day). An
   * already-lapsed paper is inside the window too: it is the more urgent case,
   * not a reason to drop the car from the count. */
  const expiring = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const ids = new Set<string>()
    for (const row of alerts.data?.rows ?? []) {
      if (row.subjectKind !== 'vehicle') continue
      if (daysUntilExpiry(row.expiryDate, today) <= EXPIRY_WINDOW_DAYS) ids.add(row.subjectId)
    }
    return ids
  }, [alerts.data])

  return {
    remindersOn,
    alertsOn,
    reminders,
    alerts,
    nextService,
    expiring,
    nextOf: (v: Vehicle) => {
      const id = rowId(v)
      return id ? nextService.get(id) : undefined
    },
    expiresSoon: (v: Vehicle) => {
      const id = rowId(v)
      return Boolean(id && expiring.has(id))
    },
  }
}

type VehicleSignals = ReturnType<typeof useVehicleSignals>

/** How many vehicles are in the workshop now, counted by the server from the
 *  open job cards (`GET /vehicle-presence`).
 *
 *  Live-only, as the other signals are: a fixture build has no such route, so
 *  the tile is not drawn rather than an invented zero. The route needs
 *  `vehicles:v`, which the caller passes as `enabled`. */
export function useVehiclePresence(enabled: boolean) {
  const on = enabled && vehiclePresenceApi !== null
  const presence = useQuery({
    queryKey: ['vehicle-presence'],
    queryFn: () => vehiclePresenceApi!.read(),
    enabled: on,
    retry: false,
  })
  return { on, presence }
}

type VehiclePresenceSignal = ReturnType<typeof useVehiclePresence>

/** The vehicles-in-the-workshop figure, as it is drawn: the server's number,
 *  an ellipsis while the read runs, an em dash when the read failed.
 *
 *  One figure, read the same way by the wide board's tile and by the phone's
 *  row, so the two compositions of this screen cannot disagree about how many
 *  cars are in the workshop. */
export function presenceFigure(presence: VehiclePresenceSignal): string {
  if (presence.presence.data) return presence.presence.data.inWorkshop.toLocaleString('en-US')
  return presence.presence.isError ? '—' : '…'
}

// ── The figures ─────────────────────────────────────────────────────────────

/** The board's four tiles, each drawn only when something can fill it: the
 *  register's total always; the vehicles in the workshop, the service due and
 *  the papers expiring only against the API, which alone holds the open job
 *  cards, the reminders and the expiry alerts. */
export function VehicleFigures({
  counts,
  signals,
  presence,
}: {
  counts: VehicleCounts
  signals: VehicleSignals
  presence: VehiclePresenceSignal
}) {
  const { t } = usePreferences()
  const due = signals.reminders.data?.summary.due
  const inWorkshopText = presenceFigure(presence)
  const expiringText = signals.alerts.data
    ? `${signals.expiring.size.toLocaleString('en-US')}${signals.alerts.data.truncated ? '+' : ''}`
    : signals.alerts.isError
      ? '—'
      : '…'
  return (
    <KpiGrid label="Key figures">
      <KpiCard
        label={t('Total vehicles')}
        labelEn="Total vehicles"
        icon="Car"
        value={countText(counts.all)}
        context={`${countText(counts.active)} ${t('Active')} · ${countText(counts.inactive)} ${t('Inactive')}`}
      />
      {/* Named for what it counts, not for the register's own status:
          the tile is the vehicles with an open job card, while the «In
          Service» chip above the list counts the register's stored status —
          two different numbers, so they do not share a name. */}
      {presence.on ? (
        <KpiCard
          label={t('In the workshop now')}
          labelEn="In the workshop now"
          icon="Wrench"
          value={inWorkshopText}
          context={t('Vehicles with an open job card')}
        />
      ) : null}
      {signals.remindersOn ? (
        <KpiCard
          label={t('Service due')}
          labelEn="Service due"
          icon="CalendarClock"
          value={due != null ? due.toLocaleString('en-US') : signals.reminders.isError ? '—' : '…'}
          context={signals.reminders.isError ? t('The service reminders could not be loaded') : t('By kilometres or date')}
        />
      ) : null}
      {signals.alertsOn ? (
        <KpiCard
          label={t('Docs expiring within 30 days')}
          labelEn="Docs expiring within 30 days"
          icon="CalendarX"
          tone="attention"
          value={expiringText}
          context={signals.alerts.isError ? t('Expiry alerts could not be loaded') : t('Inspection · registration · insurance')}
        />
      ) : null}
    </KpiGrid>
  )
}

// ── Cells ───────────────────────────────────────────────────────────────────

/** «55,000 km · 12 Dec 2026», orange and bold once the reminder is due. */
export function NextService({ reminder, className }: { reminder: VehicleReminderRow | undefined; className?: string }) {
  const { language } = usePreferences()
  if (!reminder) return <span className={cn('text-muted', className)}>—</span>
  const due = reminder.status === 'due'
  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-1', due ? 'font-semibold text-orange-ink' : 'text-muted', className)}>
      {reminder.dueKm != null ? (
        <span dir="ltr" className="font-mono">{`${reminder.dueKm.toLocaleString('en-US')} km`}</span>
      ) : null}
      {reminder.dueKm != null && reminder.dueDate ? <span aria-hidden>·</span> : null}
      {reminder.dueDate ? <span>{formatDate(reminder.dueDate, language)}</span> : null}
    </span>
  )
}

/** The status column: the vehicle's own status, then the two signals the
 *  server holds — a due service and a paper running out. */
export function VehicleTags({ vehicle, signals }: { vehicle: Vehicle; signals: VehicleSignals }) {
  const { t } = usePreferences()
  return (
    <span className="flex flex-wrap items-center gap-1">
      <VehicleStatusBadge value={vehicle.status} />
      {signals.nextOf(vehicle)?.status === 'due' ? <StatusChip tone="attention">{t('Service due')}</StatusChip> : null}
      {signals.expiresSoon(vehicle) ? (
        <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-salis-orange px-2.5 text-[11px] font-semibold text-on-orange">
          {t('Docs expiring')}
        </span>
      ) : null}
    </span>
  )
}

/** The phone board's card: model and plate, owner and odometer, then the next
 *  service and the tags. The whole card opens the vehicle (the table's row
 *  click). */
export function VehicleCard({ vehicle, signals }: { vehicle: Vehicle; signals: VehicleSignals }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[15px] font-semibold text-heading">{vehicle.make}</span>
        <PlateTag plate={vehicle.plate} className="border-2 border-heading text-[13px]" />
      </span>
      <span className="text-xs text-muted">
        {derived(vehicle.owner)}
        {' · '}
        <span dir="ltr" className="font-mono">{derived(vehicle.mileage)}</span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5 text-xs">
        {signals.remindersOn ? (
          <span className="inline-flex items-baseline gap-1">
            <span className="text-muted">{`${t('Next service')}:`}</span>
            <NextService reminder={signals.nextOf(vehicle)} />
          </span>
        ) : null}
        <VehicleTags vehicle={vehicle} signals={signals} />
      </span>
    </div>
  )
}
