import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { asciiDigits, type CustomerType, type VinDecode } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCustomerProfile } from './customer-profile-parts'

/** The panels of `NewCustomer` (`/customers/new`): the numbered section card,
 *  the customer-type choice, the duplicate-mobile panel and the VIN decode
 *  panel, plus the two mobile-number rules the screen and its lookup share. */

/** A customer the new vehicle can belong to: one the lookup found, or the one
 *  this page just created. `id` is absent only on a demo fixture row. */
export interface Owner {
  id?: string
  name: string
  phone?: string
}

/** The national part of a Saudi mobile, digits only: `+966 55 210 4471`,
 *  `0552104471` and `55 210 4471` all read `552104471`. */
export function nationalMobile(raw: string): string {
  const digits = asciiDigits(raw).replace(/\D/g, '')
  const local = digits.startsWith('966') ? digits.slice(3) : digits
  return local.startsWith('0') ? local.slice(1) : local
}

/** A national mobile as the registry stores it — the spacing the design and
 *  the existing rows use, `+966 55 210 4471`. */
export function storedMobile(national: string): string {
  return `+966 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`
}

const LINK_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline hover:no-underline'
export const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:border-salis-blue`
export const LINK_PRIMARY = `${LINK_BUTTON} border-salis-orange bg-salis-orange px-5 text-on-orange`

/** One numbered card of the form: «1. Customer», «2. Vehicle». */
export function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="m-0 text-base font-bold text-heading">{`${n}. ${t(title)}`}</h2>
      {children}
    </Card>
  )
}

const TYPES: readonly [CustomerType, string][] = [
  ['individual', 'Individual'],
  ['fleet', 'Company'],
]

/** The customer's account type: a person, or a company (the contract's
 *  `fleet`). */
export function TypePicker({
  value,
  onChange,
  disabled,
}: {
  value: CustomerType
  onChange: (next: CustomerType) => void
  disabled?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div
      role="radiogroup"
      aria-label={t('Customer type')}
      className="grid max-w-[360px] grid-cols-2 gap-1 rounded-[10px] bg-chip p-1"
    >
      {TYPES.map(([key, label]) => {
        const on = key === value
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(key)}
            className={cn(
              'h-11 cursor-pointer rounded-lg border-none text-sm font-semibold disabled:cursor-not-allowed',
              on ? 'bg-card text-heading' : 'bg-transparent text-muted',
            )}
          >
            {t(label)}
          </button>
        )
      })}
    </div>
  )
}

/** Two letters for the avatar, from the customer's own name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)).toUpperCase()
}

/** A car the desk is about to register that the workshop already knows. */
export interface VehicleOnFile {
  id?: string
  plate: string
  make: string
  owner: string
}

/** Says a plate or VIN is already registered, before anything is saved. */
export function OnFilePanel({ vehicle, what }: { vehicle: VehicleOnFile; what: 'plate' | 'vin' }) {
  const { t } = usePreferences()
  const href = vehicle.id
    ? `/vehicle-detail?id=${encodeURIComponent(vehicle.id)}`
    : `/vehicle-detail?plate=${encodeURIComponent(vehicle.plate)}`
  return (
    <div role="alert" className="flex flex-col gap-1 rounded-[10px] border border-orange-tint-border bg-orange-tint px-4 py-3 text-[13px] text-orange-ink">
      <span className="flex items-center gap-2 font-bold">
        <Icon name="AlertTriangle" size={15} className="flex-shrink-0" />
        {t(what === 'plate' ? 'A vehicle with this plate is already registered' : 'A vehicle with this VIN is already registered')}
      </span>
      <span className="flex flex-wrap items-center gap-x-2">
        <span dir="auto">{vehicle.make}</span>
        <span dir="ltr" className="font-mono">
          {vehicle.plate}
        </span>
        {vehicle.owner ? <span dir="auto">{vehicle.owner}</span> : null}
        <Link to={href} className="font-semibold text-link">
          {t('Open vehicle')}
        </Link>
      </span>
      <span className="text-xs">{t('If the car changed hands, transfer it to its new owner from the vehicle page.')}</span>
    </div>
  )
}

/** The customer who holds the number, with what tells them apart at the
 *  counter: their cars, and how often they came. What this role may not read,
 *  or the server could not say, is left out. */
function MatchCard({ match, href }: { match: Owner; href: string }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const cars = useCollection(
    'vehicles',
    { filter: { customerId: match.id ?? '' }, pageSize: CARS_SHOWN + 1 },
    { enabled: Boolean(match.id) && can('vehicles', 'v') },
  )
  const visits = useCustomerProfile(match.id).data?.visits
  const rows = match.id ? (cars.data ?? []) : []
  return (
    <Link
      to={href}
      className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-heading no-underline hover:border-salis-blue hover:no-underline"
    >
      <span
        aria-hidden
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-chip text-[13px] font-semibold"
      >
        {initialsOf(match.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{match.name}</span>
        <span className="flex flex-wrap gap-x-2 text-xs text-muted">
          <span dir="ltr">{match.phone}</span>
          {rows.slice(0, CARS_SHOWN).map((car) => (
            <span key={car._id ?? car.plate}>
              <span aria-hidden>· </span>
              <span dir="auto">{car.make}</span>{' '}
              <span dir="ltr" className="font-mono">
                {car.plate}
              </span>
            </span>
          ))}
          {rows.length > CARS_SHOWN ? (
            <span>
              <span aria-hidden>· </span>
              {t('and more vehicles')}
            </span>
          ) : null}
          {typeof visits === 'number' ? (
            <span>
              <span aria-hidden>· </span>
              {t('Visits')}: <span dir="ltr">{visits}</span>
            </span>
          ) : null}
        </span>
      </span>
      <span className="text-xs font-semibold text-link">{t('Open profile')}</span>
    </Link>
  )
}
const CARS_SHOWN = 3

/** The customers already holding this mobile. A number is unique per garage,
 *  so the vehicle joins one of their profiles, or the person at the counter
 *  gives a number of their own (`onOther`). Once a profile is chosen, the panel
 *  folds to one line with a way to change the choice. */
export function DuplicatePanel({
  matches,
  chosen,
  other,
  onChoose,
  onOther,
  hrefOf,
  disabled,
}: {
  matches: readonly Owner[]
  chosen: Owner | null
  /** Somebody else is at the counter, whose own number is still to be typed. */
  other: boolean
  onChoose: (owner: Owner | null) => void
  onOther: () => void
  hrefOf: (owner: Owner) => string
  disabled?: boolean
}) {
  const { t } = usePreferences()
  if (chosen) {
    return (
      <span className="flex flex-wrap items-center gap-2 text-[13px] text-blue-ink">
        <Icon name="Check" size={15} className="flex-shrink-0" />
        <span>
          {t('The vehicle will join the existing profile of')} <strong>{chosen.name}</strong>
        </span>
        <Button variant="ghost" size="sm" onClick={() => onChoose(null)} disabled={disabled}>
          {t('Change')}
        </Button>
      </span>
    )
  }
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-[10px] border border-orange-tint-border bg-orange-tint px-4 py-3.5">
      <span className="flex items-center gap-2 text-sm font-bold text-orange-ink">
        <Icon name="AlertTriangle" size={16} className="flex-shrink-0" />
        {t('A customer already has this mobile number')}
      </span>
      {matches.map((match) => (
        <MatchCard key={match.id ?? match.name} match={match} href={hrefOf(match)} />
      ))}
      <div role="radiogroup" aria-label={t('Is it the same person?')} className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-2">
        {matches.map((match) => (
          <Choice key={match.id ?? match.name} on={false} onPick={() => onChoose(match)} disabled={disabled}>
            {t('Same person — add this vehicle to their profile')}
            {matches.length > 1 ? <strong className="ms-1">{match.name}</strong> : null}
          </Choice>
        ))}
        <Choice on={other} onPick={onOther} disabled={disabled}>
          {t('Different person')}
        </Choice>
      </div>
      {other ? (
        <span className="text-[13px] text-orange-ink">
          {t('Two customers cannot share a mobile number. Enter this person’s own number above.')}
        </span>
      ) : null}
    </div>
  )
}

function Choice({
  on,
  onPick,
  disabled,
  children,
}: {
  on: boolean
  onPick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={disabled}
      onClick={onPick}
      className={cn(
        'flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm font-semibold disabled:cursor-not-allowed',
        on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-heading',
      )}
    >
      <span
        aria-hidden
        className={cn('h-5 w-5 flex-shrink-0 rounded-full bg-card', on ? 'border-[6px] border-salis-blue' : 'border-2 border-muted')}
      />
      <span>{children}</span>
    </button>
  )
}

/** What the offline decoder read from the VIN — maker, country and
 *  model year, the parts ISO 3779 publishes. The model and engine are each
 *  maker's private coding, so they are not shown. */
export function DecodedPanel({ decoded }: { decoded: VinDecode }) {
  const { t } = usePreferences()
  const facts: [string, ReactNode][] = [
    ['Make', decoded.make ?? decoded.manufacturer ?? t('Not in the bundled WMI table')],
    ['Country', decoded.country ?? '—'],
    [
      'Model year',
      decoded.modelYear === null ? (
        '—'
      ) : (
        <>
          <span dir="ltr" className="font-mono">
            {decoded.modelYear}
          </span>
          {decoded.modelYearBasis === 'latest_plausible' ? (
            <span className="ms-1 text-xs font-normal text-muted">({t('probable')})</span>
          ) : null}
        </>
      ),
    ],
  ]
  return (
    <div
      role="status"
      className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-3 rounded-[10px] border border-blue-tint-border bg-blue-tint px-4 py-3.5"
    >
      {facts.map(([label, value]) => (
        <span key={label} className="flex flex-col">
          <span className="text-xs text-blue-ink">{t(label)}</span>
          <span className="text-sm font-semibold text-heading">
            <bdi>{value}</bdi>
          </span>
        </span>
      ))}
    </div>
  )
}
