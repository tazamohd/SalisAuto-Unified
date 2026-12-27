import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { INVOICE_STATUS_LABEL } from '@/screens/finance/invoice-status'

/** Status pills for the registry screens — customers, vehicles, fleets,
 *  estimates and the invoice rows a customer's detail page lists.
 *
 *  They are `StatusChip`s now, so a registry pill reads exactly like a job
 *  board pill (MASTER §2). The legacy tint names the screens already pass map
 *  onto the four status tones:
 *
 *  - `blue`, `bright` — in progress / active (blue-tint, blue-ink)
 *  - `done`           — finished, settled (solid blue, white)
 *  - `orange`         — attention (orange-tint, orange-ink)
 *  - `slate`          — inert (chip, ink)
 *
 *  Meaning is carried by the pill's text as well as its colour, and there is no
 *  green and no red in this product. */

const TINT_TONE = {
  blue: 'progress',
  bright: 'progress',
  done: 'done',
  orange: 'attention',
  slate: 'neutral',
} as const satisfies Record<string, StatusTone>

export type Tint = keyof typeof TINT_TONE

export function TintBadge({ tint, label }: { tint: Tint; label: string }) {
  const { t } = usePreferences()
  return <StatusChip tone={TINT_TONE[tint]}>{t(label)}</StatusChip>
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
  if (value === 'approved') return <TintBadge tint="done" label="Approved" />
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

/** Invoice settlement, as the customer's own pages list it: one word, so a late
 *  invoice reads "Overdue" (`invoiceIsLate`) in place of unpaid or partial. An
 *  invoice that was credited or cancelled asks for nothing and must not read as
 *  unpaid. */
export function InvoiceStatusBadge({ value, late = false }: { value: string; late?: boolean }) {
  if (value === 'paid') return <TintBadge tint="done" label="Paid" />
  if (value === 'credited') return <TintBadge tint="slate" label={INVOICE_STATUS_LABEL.credited} />
  if (value === 'cancelled') return <TintBadge tint="slate" label="Cancelled" />
  if (late || value === 'overdue') return <TintBadge tint="orange" label="Overdue" />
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
