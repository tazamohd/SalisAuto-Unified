import type { VehicleRegisterFacts } from '@contract'
import { SERVICE_NEAR_KM } from '@contract'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import type { RegisterVehicle } from '@/data/repository/apis-vehicle-register'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { minuteOfDay } from '@/screens/workshop-ops/floor-time'
import { VehicleStatusBadge } from './badges'
import { formatCount, useVisitDay } from './register-list'
import type { VehicleFigures } from './vehicles-list'
import { derived } from './writes'

/** What one row of the Vehicles list is made of, shared by the table and the
 *  phone's cards, and the figures over it. Private to `Vehicles.tsx`. */
type Vehicle = RegisterVehicle

const Km = ({ value, about }: { value: number; about?: boolean }) => (
  <span dir="ltr" className="font-mono">{`${about ? '~' : ''}${formatCount(value)} km`}</span>
)

/** «Due now», «Within ~600 km», or when it falls: orange for the first two. */
export function NextService({ vehicle, className }: { vehicle: Vehicle; className?: string }) {
  const { t, language } = usePreferences()
  const next = vehicle.facts?.nextService
  if (!next) return <span className={cn('text-muted', className)}>—</span>
  const left = next.dueKm == null || vehicle.mileageKm == null ? null : next.dueKm - vehicle.mileageKm
  const nearByKm = next.state === 'near' && left != null && left <= SERVICE_NEAR_KM
  return (
    <span
      className={cn(
        'inline-flex flex-wrap items-baseline gap-x-1',
        next.state === 'later' ? 'text-muted' : 'font-semibold text-orange-ink',
        className,
      )}
    >
      {next.state === 'due' ? (
        <span>{t('Due now')}</span>
      ) : nearByKm ? (
        <>
          {t('Within')} <Km value={left} about />
        </>
      ) : (
        <>
          {next.dueKm != null ? <Km value={next.dueKm} /> : null}
          {next.dueKm != null && next.dueDate ? <span aria-hidden>·</span> : null}
          {next.dueDate ? <span>{formatDate(next.dueDate, language)}</span> : null}
        </>
      )}
    </span>
  )
}

/** When it was last here; for a car that is booked in today, that instead. */
export function LastVisit({ vehicle }: { vehicle: Vehicle }) {
  const { t, language } = usePreferences()
  const visitDay = useVisitDay()
  const { facts } = vehicle
  if (!facts) return <>{derived(vehicle.last && t(vehicle.last))}</>
  if (facts.bookedTodayMinute != null && !facts.inShop) {
    return (
      <>
        {t('Appointment')} <bdi>{minuteOfDay(facts.bookedTodayMinute, language)}</bdi>
      </>
    )
  }
  return <>{derived(visitDay(facts.lastVisitAt))}</>
}

/** The paper by name, so the person knows what to ask the customer for. */
const PAPER: Record<string, readonly [ending: string, ended: string]> = {
  periodic_inspection: ['Inspection ending', 'Inspection expired'],
  registration: ['Registration ending', 'Registration expired'],
  insurance: ['Insurance ending', 'Insurance expired'],
}
const paperLabel = ({ kind, expired }: NonNullable<VehicleRegisterFacts['paper']>) =>
  (PAPER[kind] ?? ['Docs expiring', 'Docs expired'])[expired ? 1 : 0]

export function VehicleTags({ vehicle }: { vehicle: Vehicle }) {
  const { t } = usePreferences()
  const { facts } = vehicle
  return (
    <span className="flex flex-wrap items-center gap-1">
      {/* Without the job cards to go by, the vehicle's own status is all there is. */}
      {facts?.inShop == null || vehicle.status === 'inactive' ? <VehicleStatusBadge value={vehicle.status} /> : null}
      {facts?.inShop ? <StatusChip tone="progress">{t('In shop')}</StatusChip> : null}
      {facts?.waitingForParts ? <StatusChip tone="neutral">{t('Waiting for parts')}</StatusChip> : null}
      {facts?.nextService?.state === 'due' ? <StatusChip tone="attention">{t('Service due')}</StatusChip> : null}
      {facts?.paper ? (
        <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-salis-orange px-2.5 text-[11px] font-semibold text-on-orange">
          {t(paperLabel(facts.paper))}
        </span>
      ) : null}
      {facts?.fleet ? <StatusChip tone="neutral">{t('Fleet vehicle')}</StatusChip> : null}
    </span>
  )
}

/** Whose car it is. One with no customer behind it says so, with the name that
 *  was typed or imported for it, if any, beside the notice. The demo rows carry
 *  no link at all, so nothing is claimed about them. */
export function OwnerName({ vehicle }: { vehicle: Vehicle }) {
  const { t } = usePreferences()
  if (vehicle.customerId !== null) return <>{derived(vehicle.owner)}</>
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusChip tone="attention">{t('No owner on record')}</StatusChip>
      {vehicle.owner ? <bdi className="text-muted">{vehicle.owner}</bdi> : null}
    </span>
  )
}

/** The phone board's card: model and plate, owner and odometer, then the next
 *  service and the tags. The whole card opens the vehicle (the table's row
 *  click). */
export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[15px] font-semibold text-heading">{vehicle.make}</span>
        <PlateTag plate={vehicle.plate} className="border-2 border-heading text-[13px]" />
      </span>
      <span className="text-xs text-muted">
        <OwnerName vehicle={vehicle} />
        {' · '}
        <span dir="ltr" className="font-mono">{derived(vehicle.mileage)}</span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5 text-xs">
        {vehicle.facts ? (
          <span className="inline-flex items-baseline gap-1">
            <span className="text-muted">{`${t('Next service')}:`}</span>
            <NextService vehicle={vehicle} />
          </span>
        ) : null}
        <VehicleTags vehicle={vehicle} />
      </span>
    </div>
  )
}

/** The figures over the list. One this build or this person has no answer for
 *  is left out rather than drawn as a zero. */
export function VehicleKpis({ figures }: { figures: VehicleFigures }) {
  const { t } = usePreferences()
  const { counts, live, failed } = figures
  const waiting = failed ? '—' : '…'
  const split = (first: string | number, firstLabel: string, second: string | number, secondLabel: string) => (
    <>
      <span dir="ltr" className="font-mono">{typeof first === 'number' ? formatCount(first) : first}</span> {t(firstLabel)}
      {' · '}
      <span dir="ltr" className="font-mono">{typeof second === 'number' ? formatCount(second) : second}</span> {t(secondLabel)}
    </>
  )
  return (
    <KpiGrid label="Key figures">
      <KpiCard
        label={t('Total vehicles')}
        labelEn="Total vehicles"
        icon="Car"
        value={counts.all ?? waiting}
        context={
          live
            ? live.individuals != null && live.fleet != null
              ? split(live.individuals, 'individuals', live.fleet, 'fleet')
              : undefined
            : 'active' in counts
              ? split(counts.active ?? waiting, 'Active', counts.inactive ?? waiting, 'Inactive')
              : undefined
        }
      />
      {'service' in counts ? (
        <KpiCard
          label={t('In Service')}
          labelEn="In Service"
          icon="Wrench"
          value={counts.service ?? waiting}
          context={t('Vehicles in the workshop now')}
        />
      ) : null}
      {live?.inShop != null && live.inBay != null ? (
        <KpiCard
          label={t('In shop now')}
          labelEn="In shop now"
          icon="Wrench"
          to="/vehicles?view=shop"
          value={formatCount(live.inShop)}
          context={split(live.inBay, 'in a bay', live.inShop - live.inBay, 'waiting')}
        />
      ) : null}
      {live ? (
        <KpiCard
          label={t('Service due')}
          labelEn="Service due"
          icon="CalendarClock"
          to="/vehicles?view=due"
          value={formatCount(live.serviceDue)}
          context={t('By kilometres or date')}
        />
      ) : null}
      {live ? (
        <KpiCard
          label={t('Docs expiring')}
          labelEn="Docs expiring"
          icon="CalendarX"
          tone={live.papersExpiring > 0 ? 'attention' : 'default'}
          to="/vehicles?view=papers"
          value={formatCount(live.papersExpiring)}
          context={t('Within 30 days, or already ended')}
        />
      ) : null}
    </KpiGrid>
  )
}
