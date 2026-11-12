import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { CustomerType, VinDecode } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The panels of `NewCustomer` (`/customers/new`): the numbered section card,
 *  the customer-type choice, the duplicate-mobile panel and the VIN decode
 *  panel, plus the two mobile-number rules the screen and its lookup share. */

/** A customer the new vehicle can belong to: one the lookup found, or the one
 *  this page just created. `id` is absent only on a demo fixture row. */
export interface Owner {
  id?: string
  name: string
  phone?: string
  /** The row's derived vehicle count, as text («—» when not derived yet). */
  vehicles?: string
}

/** The national part of a Saudi mobile, digits only: `+966 55 210 4471`,
 *  `0552104471` and `55 210 4471` all read `552104471`. */
export function nationalMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '')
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
  ['fleet', 'Fleet Account'],
]

/** The customer's account type — the contract's two values. The board calls
 *  the second «Corporate»; the registry's own word for it is the fleet
 *  account, which is what the column holds. */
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

/** The customers already holding this mobile. A number is unique per garage,
 *  so the only way forward with one of them is to add the vehicle to that
 *  profile — or to correct the number. Once chosen, the panel folds to one
 *  line with a way to change the choice. */
export function DuplicatePanel({
  matches,
  chosen,
  onChoose,
  hrefOf,
  disabled,
}: {
  matches: readonly Owner[]
  chosen: Owner | null
  onChoose: (owner: Owner | null) => void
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
      <span className="flex flex-col gap-0.5 text-orange-ink">
        <span className="text-sm font-bold">{t('A customer already has this mobile number')}</span>
        <span className="text-xs">{t('A mobile number belongs to one customer. Add the vehicle to that profile, or correct the number.')}</span>
      </span>
      {matches.map((match) => (
        <div key={match.id ?? match.name} className="flex flex-col gap-2">
          <Link
            to={hrefOf(match)}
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
              <span className="text-xs text-muted">
                <span dir="ltr">{match.phone}</span>
                {' · '}
                {`${t('Vehicles')}: ${match.vehicles ?? '—'}`}
              </span>
            </span>
            <span className="text-xs font-semibold text-link">{t('Open profile')}</span>
          </Link>
          <Button variant="secondary" onClick={() => onChoose(match)} disabled={disabled} className="justify-start">
            <Icon name="Link" size={16} />
            {t('Same person — add this vehicle to their profile')}
          </Button>
        </div>
      ))}
    </div>
  )
}

/** What the offline decoder read from the VIN — manufacturer, country and
 *  model year, the parts ISO 3779 publishes. The model and engine are each
 *  maker's private coding, so they are not shown. */
export function DecodedPanel({ decoded }: { decoded: VinDecode }) {
  const { t } = usePreferences()
  const facts: [string, ReactNode][] = [
    ['Make', decoded.make ?? '—'],
    ['Manufacturer', decoded.manufacturer ?? t('Not in the bundled WMI table')],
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
          <span className="text-sm font-semibold text-heading" dir="auto">
            {value}
          </span>
        </span>
      ))}
    </div>
  )
}
