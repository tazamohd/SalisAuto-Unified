import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  FLEET_CHECKIN_PHOTO_SLOTS,
  FLEET_PHOTO_SLOT_LABELS,
  type FleetCheckInView,
  type FleetFuelLevel,
  type FleetPhotoSlot,
} from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { fleetFlowApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Field, FleetFlowUnavailable, ReadError, WriteError, fleetRetry, useErrorText, useLocalized } from './fleetFlowBits'

/** G1 · Fleet vehicle check-in (`/fleet-check-in`) — the garage receives a
 *  fleet vehicle, from a fleet's service request or as a walk-in (HANDOFF §5,
 *  `screens/fleet/Garage-CheckIn.html`).
 *
 *  All six photos are required — front, rear, right, left, dashboard and
 *  existing damage — and the server refuses a check-in without them in its
 *  own words. A plate on a fleet's register with no request opens the job card
 *  as «awaiting fleet confirmation»: no estimate is sent until the fleet
 *  confirms, and if it declines or the plate is on no register the vehicle is
 *  treated as a retail customer who pays at release. The fleet is notified
 *  with the photos. Hijri dates come from the shared dual-date pill. */

const FUEL: readonly FleetFuelLevel[] = ['empty', 'quarter', 'half', 'three_quarters', 'full']
const FUEL_LABEL: Record<FleetFuelLevel, string> = {
  empty: 'Empty',
  quarter: 'A quarter',
  half: 'Half',
  three_quarters: 'Three quarters',
  full: 'Full',
}
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/i

type PhotoState = { status: 'uploading' } | { status: 'done'; mediaId: string } | { status: 'failed'; error: unknown }

export function FleetCheckIn() {
  if (!fleetFlowApi) return <FleetFlowUnavailable />
  return <Form />
}

function Form() {
  const { t } = usePreferences()
  const errorText = useErrorText()
  const local = useLocalized()
  const toast = useToast()
  const [mode, setMode] = useState<'request' | 'walk_in'>('request')
  const [requestId, setRequestId] = useState('')
  const [plate, setPlate] = useState('')
  const [vin, setVin] = useState('')
  const [po, setPo] = useState('')
  const [complaint, setComplaint] = useState('')
  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState<FleetFuelLevel>('half')
  const [driver, setDriver] = useState('')
  const [idLast4, setIdLast4] = useState('')
  const [photos, setPhotos] = useState<Partial<Record<FleetPhotoSlot, PhotoState>>>({})
  const [error, setError] = useState<unknown>(null)
  const [result, setResult] = useState<FleetCheckInView | null>(null)

  const upload = (slot: FleetPhotoSlot, file: File) => {
    setPhotos((current) => ({ ...current, [slot]: { status: 'uploading' } }))
    fleetFlowApi!
      .uploadCheckInPhoto(file, `${plate.trim() || 'fleet'} · ${FLEET_PHOTO_SLOT_LABELS[slot].en}`)
      .then((created) => setPhotos((current) => ({ ...current, [slot]: { status: 'done', mediaId: created.id } })))
      .catch((cause: unknown) => setPhotos((current) => ({ ...current, [slot]: { status: 'failed', error: cause } })))
  }
  const doneSlots = FLEET_CHECKIN_PHOTO_SLOTS.filter((slot) => photos[slot]?.status === 'done')
  const km = Number(odometer)
  const requestOk = mode === 'walk_in' || ULID.test(requestId.trim())
  const vinOk = vin.trim() === '' || /^[A-HJ-NPR-Z0-9]{17}$/i.test(vin.trim())
  const complete =
    requestOk &&
    vinOk &&
    plate.trim() !== '' &&
    complaint.trim() !== '' &&
    odometer.trim() !== '' &&
    Number.isInteger(km) &&
    km >= 0 &&
    driver.trim() !== '' &&
    /^\d{4}$/.test(idLast4) &&
    doneSlots.length === FLEET_CHECKIN_PHOTO_SLOTS.length

  const submit = useMutation({
    mutationFn: () =>
      fleetFlowApi!.checkIn({
        serviceRequestId: mode === 'request' ? requestId.trim() : null,
        plate: plate.trim(),
        vin: vin.trim() === '' ? null : vin.trim().toUpperCase(),
        poNumber: po.trim() === '' ? null : po.trim(),
        odometerKm: km,
        fuelLevel: fuel,
        dropOffDriverName: driver.trim(),
        dropOffDriverIdLast4: idLast4,
        complaint: complaint.trim(),
        photos: FLEET_CHECKIN_PHOTO_SLOTS.map((slot) => {
          const state = photos[slot]
          return { slot, mediaId: state?.status === 'done' ? state.mediaId : '' }
        }),
      }),
    onSuccess: (view) => {
      setError(null)
      setResult(view)
      toast.show({ title: t('Job card opened') })
    },
    onError: setError,
  })

  if (result) return <Result result={result} />

  return (
    <div className="flex flex-col gap-4" data-testid="fleet-check-in">
      <PageHeader title="Fleet vehicle check-in" titleEn="Fleet vehicle check-in" subtitle={t('The fleet is notified with the photos.')}>
        <DatePill />
      </PageHeader>
      <Card padded>
        <form
          className="flex flex-col gap-5"
          aria-label={t('Fleet vehicle check-in')}
          onSubmit={(event) => {
            event.preventDefault()
            if (complete) submit.mutate()
          }}
        >
          <div role="tablist" aria-label={t('How the vehicle arrived')} className="flex flex-wrap gap-2">
            {(['request', 'walk_in'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={mode === tab}
                onClick={() => setMode(tab)}
                className={`inline-flex h-11 items-center rounded-full border px-5 text-sm font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue ${
                  mode === tab ? 'border-salis-blue bg-salis-blue text-white' : 'border-border-strong bg-card text-body'
                }`}
              >
                {t(tab === 'request' ? 'From a fleet request' : 'Walk-in')}
              </button>
            ))}
          </div>

          {mode === 'request' ? (
            <Field label="Fleet request ID" hint="The request the fleet sent from its portal.">
              <Input dir="ltr" className="font-mono" value={requestId} invalid={requestId.trim() !== '' && !ULID.test(requestId.trim())} onChange={(event) => setRequestId(event.target.value)} />
            </Field>
          ) : (
            <Alert variant="info" title={t('Walk-in without a booking')}>
              {t('If the plate is on a fleet register with no request, the job card opens as awaiting fleet confirmation and no estimate is sent until the fleet confirms. If the fleet declines or the plate is on no register, the vehicle is treated as a retail customer who pays at release.')}
            </Alert>
          )}

          <WriteError error={error} title="Couldn't open the job card" text={errorText} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Plate">
              <Input dir="ltr" className="font-mono" value={plate} maxLength={20} onChange={(event) => setPlate(event.target.value)} />
            </Field>
            <Field label="VIN">
              <Input dir="ltr" className="font-mono" value={vin} maxLength={17} invalid={!vinOk} onChange={(event) => setVin(event.target.value)} />
            </Field>
            <Field label="Fleet PO number">
              <Input dir="ltr" className="font-mono" value={po} maxLength={40} onChange={(event) => setPo(event.target.value)} />
            </Field>
            <Field label="Odometer (km)">
              <Input dir="ltr" inputMode="numeric" className="font-mono" value={odometer} onChange={(event) => setOdometer(event.target.value.replace(/\D/g, ''))} />
            </Field>
            <Field label="Fuel">
              <Select value={fuel} onChange={(event) => setFuel(event.target.value as FleetFuelLevel)}>
                {FUEL.map((level) => (
                  <option key={level} value={level}>
                    {t(FUEL_LABEL[level])}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Driver dropping off">
              <Input value={driver} maxLength={120} onChange={(event) => setDriver(event.target.value)} />
            </Field>
            <Field label="ID, last 4 digits">
              <Input dir="ltr" inputMode="numeric" autoComplete="off" className="font-mono" value={idLast4} maxLength={4} onChange={(event) => setIdLast4(event.target.value.replace(/\D/g, ''))} />
            </Field>
          </div>
          <Field label="Fleet complaint">
            <Textarea value={complaint} maxLength={2000} onChange={(event) => setComplaint(event.target.value)} />
          </Field>

          <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
            <legend className="mb-1 flex flex-wrap items-center gap-3">
              <BiLabel label="Check-in photos" size="md" />
              <span className="text-sm text-muted" role="status">
                <span dir="ltr" className="font-mono">{doneSlots.length}/{FLEET_CHECKIN_PHOTO_SLOTS.length}</span> {t('photos required')}
              </span>
            </legend>
            <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {FLEET_CHECKIN_PHOTO_SLOTS.map((slot) => {
                const state = photos[slot]
                const name = local(FLEET_PHOTO_SLOT_LABELS[slot])
                return (
                  <li key={slot} className="flex flex-col gap-1">
                    <label
                      className={`relative flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 text-sm font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-salis-blue ${
                        state?.status === 'done' ? 'border-salis-blue bg-blue-tint text-blue-ink' : 'border-border-strong bg-card text-body'
                      }`}
                    >
                      <Icon name={state?.status === 'done' ? 'CheckCircle2' : 'Camera'} size={18} />
                      <span>{name}</span>
                      {state?.status === 'uploading' ? <span className="text-xs text-muted">{t('Uploading…')}</span> : null}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        aria-label={`${t('Photo')} · ${name}`}
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          if (file) upload(slot, file)
                          event.target.value = ''
                        }}
                      />
                    </label>
                    {state?.status === 'failed' ? (
                      <p role="alert" className="m-0 text-xs text-orange-ink">
                        {errorText(state.error)}
                      </p>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={submit.isPending} disabled={!complete}>
              <BiLabel label={mode === 'walk_in' ? 'Open job card and ask the fleet to confirm' : 'Open job card'} size="sm" inline className="[&>span]:text-inherit" />
            </Button>
            {!complete ? <span className="text-xs text-muted">{t('Complete every field and all six photos to continue.')}</span> : null}
          </div>
        </form>
      </Card>
    </div>
  )
}

function Result({ result }: { result: FleetCheckInView }) {
  const { t } = usePreferences()
  const retail = result.status === 'retail'
  const awaiting = result.status === 'awaiting_fleet_confirmation'
  return (
    <div className="flex flex-col gap-4" data-testid="fleet-check-in-result">
      <PageHeader title="Fleet vehicle check-in" titleEn="Fleet vehicle check-in" />
      <Card padded className="flex flex-col gap-3">
        <p role="status" className="m-0 flex flex-wrap items-center gap-3">
          <Icon name={awaiting || retail ? 'AlertTriangle' : 'CheckCircle2'} size={20} />
          <BiLabel label="Job card opened" size="md" />
          <MonoId id={result.jobCode} />
          <StatusChip variant={awaiting || retail ? 'attention' : 'positive'}>
            {t(awaiting ? 'Awaiting fleet confirmation' : retail ? 'Retail customer' : 'Checked in')}
          </StatusChip>
        </p>
        {awaiting ? (
          <p className="m-0 text-sm text-body" data-testid="fleet-walk-in-note">
            {t('The plate is on a fleet register and has no request. No estimate is sent until the fleet confirms.')}
          </p>
        ) : null}
        {retail ? (
          <p className="m-0 text-sm text-body" data-testid="fleet-retail-note">
            {t('The plate is on no fleet register: treat this vehicle as a retail customer who pays at release.')}
          </p>
        ) : null}
        {result.fleetNotified ? <p className="m-0 text-sm text-muted">{t('The fleet was notified with the photos.')}</p> : null}
      </Card>
      {result.fleetId ? <Account fleetId={result.fleetId} /> : null}
    </div>
  )
}

function Account({ fleetId }: { fleetId: string }) {
  const { t } = usePreferences()
  const query = useQuery({ queryKey: ['fleet-account', fleetId], retry: fleetRetry, queryFn: () => fleetFlowApi!.account(fleetId) })
  if (query.isLoading) return <Loading label="Loading the fleet account" />
  if (query.isError || !query.data) return <ReadError error={query.error} onRetry={() => void query.refetch()} title="Couldn't load the fleet account" backTo="/fleet-check-in" />
  const account = query.data
  return (
    <Card padded className="flex flex-col gap-3" data-testid="fleet-account">
      <span className="flex flex-wrap items-center gap-3">
        <BiLabel label="Fleet account" size="md" />
        <span className="text-sm font-semibold text-heading">{account.name}</span>
        <StatusChip variant={account.status === 'active' ? 'positive' : 'attention'}>
          {t(account.status === 'active' ? 'Active' : account.status === 'on_hold' ? 'On hold' : account.status === 'overdue' ? 'Overdue' : 'Suspended')}
        </StatusChip>
      </span>
      <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted"><BiLabel label="Credit used" size="sm" /></dt>
          <dd className="m-0 flex flex-wrap items-center gap-1 font-semibold text-heading">
            <Money halalas={account.creditUsedHalalas} />
            {account.creditLimitHalalas !== null ? (
              <>
                / <Money halalas={account.creditLimitHalalas} />
              </>
            ) : null}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted"><BiLabel label="Auto-approval limit" size="sm" /></dt>
          <dd className="m-0 font-semibold text-heading">{account.autoApprovalLimitHalalas === null ? t('Off') : <Money halalas={account.autoApprovalLimitHalalas} />}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted"><BiLabel label="PO required" size="sm" /></dt>
          <dd className="m-0 font-semibold text-heading">{t(account.poRequired ? 'Yes' : 'No')}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-muted"><BiLabel label="Release" size="sm" /></dt>
          <dd className="m-0 font-semibold text-heading">{t(account.releaseMode === 'on_account' ? 'On account' : 'Pay at release')}</dd>
        </div>
      </dl>
    </Card>
  )
}
