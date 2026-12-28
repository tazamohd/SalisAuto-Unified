import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { StatusChip } from '@/components/ui/StatusChip'
import type { RegisterCustomer } from '@/data/repository/apis-customer-register'
import { cn } from '@/lib/cn'
import { formatDate, workshopDay } from '@/lib/formatDate'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { formatCount, type CustomerFigures } from './customers-list'
import { derived } from './writes'

/** What one row of the Customers list is made of, shared by the table and the
 *  phone's cards. Private to `Customers.tsx`; not a screen. */
type Customer = RegisterCustomer

/** Two letters for the avatar, from the customer's own name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

export function Avatar({ customer }: { customer: Customer }) {
  const fleet = customer.type === 'fleet'
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-10 w-10 flex-shrink-0 items-center justify-center text-sm font-semibold',
        fleet ? 'rounded-[10px] bg-salis-navy text-white' : 'rounded-full bg-chip text-heading',
      )}
    >
      {initialsOf(customer.name)}
    </span>
  )
}

/** The lifetime spend, from the server's halalas where it sent them. */
export function Spent({ customer, className }: { customer: Customer; className?: string }) {
  const halalas = customer.totalSpentHalalas ?? toHalalas(customer.spent ?? '')
  return halalas == null ? (
    <span className="text-muted">—</span>
  ) : (
    <Money halalas={halalas} className={cn('whitespace-nowrap font-semibold', halalas > 0 ? 'text-heading' : 'text-muted', className)} />
  )
}

/** What the customer owes: orange when there is something to collect. */
export function Balance({ customer, className }: { customer: Customer; className?: string }) {
  const halalas = customer.facts?.balanceHalalas
  return halalas == null ? (
    <span className="text-muted">—</span>
  ) : (
    <Money
      halalas={halalas}
      className={cn('whitespace-nowrap font-semibold', halalas > 0 ? 'text-orange-ink' : 'text-muted', className)}
    />
  )
}

/** A person's car by name, with how many more they have; a company's cars as a
 *  number, because the first of forty says nothing. */
export function VehiclesOf({ customer }: { customer: Customer }) {
  const { t } = usePreferences()
  const { facts } = customer
  if (!facts || facts.vehicleCount == null) {
    return <span dir="ltr" className="font-mono">{derived(customer.vehicles)}</span>
  }
  const { vehicleCount, firstVehicle } = facts
  if (!firstVehicle || customer.type === 'fleet') {
    return (
      <span>
        <span dir="ltr" className="font-mono">{formatCount(vehicleCount)}</span> {t('vehicles')}
      </span>
    )
  }
  return (
    <span>
      <bdi>{firstVehicle.makeModel}</bdi> · <span dir="ltr" className="whitespace-nowrap font-mono">{firstVehicle.plate}</span>
      {vehicleCount > 1 ? <span dir="ltr" className="font-mono">{` +${vehicleCount - 1}`}</span> : null}
    </span>
  )
}

/** The last visit as this list says it: today, yesterday, or the date on the
 *  workshop's own calendar. */
export function useLastVisitOf(): (customer: Customer) => string | null {
  const { t, language } = usePreferences()
  const timeZone = useWorkshopTimeZone()
  return (customer) => {
    const { facts } = customer
    if (!facts) return customer.last ? t(customer.last) : null
    const day = workshopDay(facts.lastVisitAt, timeZone)
    if (!day) return null
    if (day === workshopToday(timeZone)) return t('Today')
    if (day === workshopToday(timeZone, new Date(Date.now() - 86_400_000))) return t('Yesterday')
    return formatDate(day, language)
  }
}

export function hasTags({ type, facts }: Customer): boolean {
  return type === 'fleet' || Boolean(facts?.inShop || facts?.serviceDue || facts?.loyaltyTier)
}

export function Tags({ customer }: { customer: Customer }) {
  const { t } = usePreferences()
  const { facts } = customer
  return (
    <span className="flex flex-wrap gap-1">
      {customer.type === 'fleet' ? <StatusChip tone="neutral">{t('Corporate customer')}</StatusChip> : null}
      {facts?.inShop ? <StatusChip tone="progress">{t('In shop')}</StatusChip> : null}
      {facts?.serviceDue ? <StatusChip tone="attention">{t('Service due')}</StatusChip> : null}
      {/* The workshop's own name for the tier, so it is not translated. */}
      {facts?.loyaltyTier ? (
        <StatusChip tone="done">
          <bdi>{facts.loyaltyTier}</bdi>
        </StatusChip>
      ) : null}
    </span>
  )
}

/** The figures over the list. One the person may not see is left out rather
 *  than drawn empty. */
export function CustomerKpis({ figures }: { figures: CustomerFigures }) {
  const { t } = usePreferences()
  const { counts, live, failed } = figures
  const waiting = failed ? '—' : '…'
  const n = (value: number) => <span dir="ltr" className="font-mono">{formatCount(value)}</span>
  return (
    <KpiGrid label="Key figures">
      <KpiCard
        label={t('Customers')}
        labelEn="Customers"
        icon="Users"
        value={counts.all ?? waiting}
        context={
          live ? (
            <>
              <span dir="ltr" className="font-mono">{`+${formatCount(live.addedThisMonth)}`}</span> {t('this month')}
            </>
          ) : undefined
        }
      />
      {live?.activeCustomers != null ? (
        <KpiCard
          label={t('Active 90 days')}
          labelEn="Active 90 days"
          icon="Activity"
          value={formatCount(live.activeCustomers)}
          context={
            live.customers > 0 ? (
              <>
                <span dir="ltr" className="font-mono">{`${Math.round((live.activeCustomers / live.customers) * 100)}%`}</span>{' '}
                {t('of all customers')}
              </>
            ) : undefined
          }
        />
      ) : null}
      {live?.serviceDue != null ? (
        <KpiCard
          label={t('Service due')}
          labelEn="Service due"
          icon="Wrench"
          tone={live.serviceDue > 0 ? 'attention' : 'default'}
          to="/customers?view=due"
          value={formatCount(live.serviceDue)}
          context={live.serviceDue > 0 ? t('Show these customers') : undefined}
        />
      ) : null}
      <KpiCard
        label={t('Corporate')}
        labelEn="Corporate"
        icon="Building2"
        value={counts.fleet ?? waiting}
        context={live?.corporateVehicles != null ? <>{n(live.corporateVehicles)} {t('vehicles')}</> : undefined}
      />
    </KpiGrid>
  )
}
