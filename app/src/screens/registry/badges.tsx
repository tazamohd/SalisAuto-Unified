import { Badge } from '@/components/ui/Badge'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Status pills for the registry screens — customers, vehicles, fleets,
 *  estimates and the invoice rows a customer's detail page lists.
 *
 *  `data/generated/badges.ts` carries the design's palette tables for job
 *  status, service type and priority, but not for these five, so the screens
 *  had the colours inline. Colours are named through the CSS custom properties
 *  the token files define rather than repeated as hex literals: a hex in a
 *  screen is a value that no longer changes when the theme does, which is the
 *  drift `scripts/check-tokens.mjs` counts.
 *
 *  Blue is active/settled, orange is attention, slate is inert. There is no
 *  green and no red in this product (README §7). */

const TINT = {
  blue: { background: 'var(--tint-blue)', color: 'var(--salis-blue)' },
  bright: { background: 'var(--tint-bright)', color: 'var(--salis-bright-ink)' },
  orange: { background: 'var(--tint-orange)', color: 'var(--salis-orange-ink)' },
  slate: { background: 'var(--tint-neutral)', color: 'var(--text-muted)' },
} as const

export type Tint = keyof typeof TINT

export function TintBadge({ tint, label }: { tint: Tint; label: string }) {
  const { t } = usePreferences()
  return <Badge {...TINT[tint]}>{t(label)}</Badge>
}

/** `active` | `service` | `inactive` — the three the contract's `vehicleStatus`
 *  enum allows. In service is Bright Blue, matching the vehicle registry. */
export function VehicleStatusBadge({ value }: { value: string }) {
  if (value === 'service') return <TintBadge tint="bright" label="In Service" />
  if (value === 'inactive') return <TintBadge tint="slate" label="Inactive" />
  return <TintBadge tint="blue" label="Active" />
}

export function EstimateStatusBadge({ value }: { value: string }) {
  if (value === 'sent') return <TintBadge tint="bright" label="Sent" />
  if (value === 'approved') return <TintBadge tint="blue" label="Approved" />
  return <TintBadge tint="slate" label="Draft" />
}

/** A fleet contract due for renewal is the one thing on that screen that needs
 *  acting on, so it takes the warning tint. */
export function FleetContractBadge({ value }: { value: string }) {
  return value === 'renewal' ? (
    <TintBadge tint="orange" label="Renewal Due" />
  ) : (
    <TintBadge tint="blue" label="Active" />
  )
}

/** Invoice settlement, as the customer's detail page lists it. */
export function InvoiceStatusBadge({ value }: { value: string }) {
  if (value === 'paid') return <TintBadge tint="blue" label="Paid" />
  if (value === 'overdue') return <TintBadge tint="orange" label="Overdue" />
  if (value === 'partial') return <TintBadge tint="bright" label="Partial" />
  return <TintBadge tint="orange" label="Unpaid" />
}

/** A driver's roster status (MM-01). The same four the contract's
 *  `driverStatus` allows: on the road, away from it, stood down, or no longer
 *  driving here. */
export function DriverStatusBadge({ value }: { value: string }) {
  if (value === 'on_leave') return <TintBadge tint="bright" label="On Leave" />
  if (value === 'suspended') return <TintBadge tint="orange" label="Suspended" />
  if (value === 'inactive') return <TintBadge tint="slate" label="Inactive" />
  return <TintBadge tint="blue" label="Active" />
}

/** Where a document stands against today, as the server computed it.
 *
 *  `valid` says nothing — a licence inside its term needs no pill, and a row
 *  of blue badges is noise. The two that need attention take the warning
 *  tint, with the date beside them: an expired licence and one about to
 *  expire are the two things on this roster somebody has to act on.
 *
 *  It says what the recorded date says. It does not say the document is
 *  genuine — that is a separate check with its own boundary
 *  (`docs/gov-access/REGISTER.md`). */
export function LicenceStateBadge({ value }: { value: string | null | undefined }) {
  if (value === 'expired') return <TintBadge tint="orange" label="Expired" />
  if (value === 'expiring') return <TintBadge tint="orange" label="Expires Soon" />
  return null
}
