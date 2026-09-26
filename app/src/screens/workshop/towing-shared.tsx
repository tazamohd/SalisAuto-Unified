import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError, type TowProviderRow, type TowRequestRow, type TowRequestStatus } from '@/data/repository'

/** Shared pieces of the two towing screens (BLK-013): Towing Assistance
 *  (workshop dispatch) and Towing Services (partner operators). Both read the
 *  same `towRequests` collection; neither holds the lifecycle — the server's
 *  `WRITERS.towRequests` enforces it and stamps every timestamp, so these
 *  helpers only mirror which buttons to offer. */

export const TOW_STATUS_LABEL: Record<TowRequestStatus, string> = {
  requested: 'Requested',
  dispatched: 'Dispatched',
  en_route: 'En route',
  arrived: 'Arrived',
  towing: 'Towing',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

/** The forward step from each status, mirroring `TOW_TRANSITIONS` in
 *  `@salis/contract` (the server refuses anything else with a 422). */
export const TOW_NEXT: Partial<Record<TowRequestStatus, TowRequestStatus>> = {
  requested: 'dispatched',
  dispatched: 'en_route',
  en_route: 'arrived',
  arrived: 'towing',
  towing: 'delivered',
}

export const TOW_CANCELLABLE: readonly TowRequestStatus[] = ['requested', 'dispatched', 'en_route', 'arrived']

export function TowStatusBadge({ status }: { status: TowRequestStatus }) {
  const { t } = usePreferences()
  const closed = status === 'delivered' || status === 'cancelled'
  const waiting = status === 'requested'
  return (
    <Badge
      background={closed ? 'var(--tint-neutral)' : waiting ? 'var(--tint-orange)' : 'var(--tint-blue)'}
      color={closed ? 'var(--text-muted)' : waiting ? 'var(--salis-orange)' : 'var(--salis-blue)'}
    >
      {t(TOW_STATUS_LABEL[status] ?? status)}
    </Badge>
  )
}

/** Decimal degrees typed by a dispatcher → integer micro-degrees, the unit the
 *  column stores. Empty means "no coordinate"; anything unparsable is null and
 *  the form refuses to submit rather than guessing. */
export function toMicro(value: string): number | null | undefined {
  const trimmed = value.trim()
  if (trimmed === '') return undefined
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return null
  return Math.round(parsed * 1_000_000)
}

export interface TowRequestInput {
  pickupLocation: string
  dropLocation: string
  vehicleLabel?: string
  contactName?: string
  contactPhone?: string
  pickupLatMicro?: number
  pickupLngMicro?: number
  providerId?: string
  feeHalalas?: number
}

/** The new-request form both screens offer. Coordinates are optional and must
 *  come as a pair; the fee is typed in SAR and sent as integer halalas. */
export function TowRequestForm({
  providers,
  onCreate,
}: {
  providers: readonly TowProviderRow[]
  onCreate: (input: TowRequestInput) => Promise<unknown>
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const [pickup, setPickup] = useState('')
  const [drop, setDrop] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [contact, setContact] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [providerId, setProviderId] = useState('')
  const [fee, setFee] = useState('')
  const [busy, setBusy] = useState(false)

  const latMicro = toMicro(lat)
  const lngMicro = toMicro(lng)
  const coordsOk = latMicro !== null && lngMicro !== null && (latMicro === undefined) === (lngMicro === undefined)
  const feeValue = fee.trim() === '' ? undefined : Number(fee)
  const feeOk = feeValue === undefined || (Number.isFinite(feeValue) && feeValue >= 0)
  const ready = pickup.trim() !== '' && drop.trim() !== '' && coordsOk && feeOk && !busy

  const submit = async () => {
    if (!ready) return
    setBusy(true)
    try {
      await onCreate({
        pickupLocation: pickup.trim(),
        dropLocation: drop.trim(),
        ...(vehicle.trim() ? { vehicleLabel: vehicle.trim() } : {}),
        ...(contact.trim() ? { contactName: contact.trim() } : {}),
        ...(latMicro !== undefined && latMicro !== null && lngMicro !== undefined && lngMicro !== null
          ? { pickupLatMicro: latMicro, pickupLngMicro: lngMicro }
          : {}),
        ...(providerId ? { providerId } : {}),
        ...(feeValue !== undefined ? { feeHalalas: Math.round(feeValue * 100) } : {}),
      })
      setPickup('')
      setDrop('')
      setVehicle('')
      setContact('')
      setLat('')
      setLng('')
      setProviderId('')
      setFee('')
      toast.show({ title: t('Tow request created') })
    } catch (cause) {
      toast.show({
        title: t('Could not create the tow request'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[13px] font-semibold text-heading">{t('New tow request')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder={t('Pickup location')} aria-label={t('Pickup location')} />
        <Input value={drop} onChange={(e) => setDrop(e.target.value)} placeholder={t('Drop location')} aria-label={t('Drop location')} />
        <Input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder={t('Vehicle')} aria-label={t('Vehicle')} />
        <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder={t('Contact name')} aria-label={t('Contact name')} />
        <Input value={lat} onChange={(e) => setLat(e.target.value)} placeholder={t('Pickup latitude (optional)')} aria-label={t('Pickup latitude')} dir="ltr" inputMode="decimal" />
        <Input value={lng} onChange={(e) => setLng(e.target.value)} placeholder={t('Pickup longitude (optional)')} aria-label={t('Pickup longitude')} dir="ltr" inputMode="decimal" />
        <Select value={providerId} onChange={(e) => setProviderId(e.target.value)} aria-label={t('Tow provider')}>
          <option value="">{t('No provider yet')}</option>
          {providers.map((p) => (
            <option key={p._id ?? p.name} value={p._id ?? ''}>
              {p.name}
            </option>
          ))}
        </Select>
        <Input value={fee} onChange={(e) => setFee(e.target.value)} placeholder={t('Fee in SAR (optional)')} aria-label={t('Fee in SAR')} dir="ltr" inputMode="decimal" />
      </div>
      {!coordsOk ? <p className="m-0 text-[12px] text-salis-orange">{t('Enter both latitude and longitude as decimal degrees, or neither.')}</p> : null}
      {!feeOk ? <p className="m-0 text-[12px] text-salis-orange">{t('The fee must be a positive amount.')}</p> : null}
      <div>
        <Button size="sm" disabled={!ready} onClick={() => void submit()}>
          <Icon name="Plus" size={15} />
          {t('Request Tow')}
        </Button>
      </div>
    </Card>
  )
}

/** The lifecycle buttons on one row: the next forward step and, while towing
 *  has not started, cancel. A request with no provider is dispatched by
 *  choosing one — the server refuses a dispatch without it. */
export function TowActions({
  row,
  providers,
  onMove,
}: {
  row: TowRequestRow
  providers: readonly TowProviderRow[]
  onMove: (row: TowRequestRow, status: TowRequestStatus, providerId?: string) => void
}) {
  const { t } = usePreferences()
  const next = TOW_NEXT[row.status]
  const needsProvider = next === 'dispatched' && !row.providerId
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {needsProvider ? (
        <Select
          value=""
          onChange={(e) => {
            if (e.target.value) onMove(row, 'dispatched', e.target.value)
          }}
          aria-label={t('Dispatch to a provider')}
        >
          <option value="">{t('Dispatch to…')}</option>
          {providers.map((p) => (
            <option key={p._id ?? p.name} value={p._id ?? ''}>
              {p.name}
            </option>
          ))}
        </Select>
      ) : next ? (
        <Button size="sm" variant="subtle" onClick={() => onMove(row, next)}>
          {t(TOW_STATUS_LABEL[next])}
        </Button>
      ) : null}
      {TOW_CANCELLABLE.includes(row.status) ? (
        <Button size="sm" variant="ghost" onClick={() => onMove(row, 'cancelled')}>
          {t('Cancel')}
        </Button>
      ) : null}
    </div>
  )
}
