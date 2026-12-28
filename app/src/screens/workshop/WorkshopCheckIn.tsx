import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  CHECK_IN_BELONGINGS,
  FUEL_LEVELS,
  FUEL_LEVEL_EIGHTHS,
  decodeVin,
  fuelLevel,
  rules,
  type CheckInBelonging,
  type FuelLevel,
  type JobCheckInIntake,
} from '@contract'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { BiLabel } from '@/components/ui/BiLabel'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { vehicleBrandByName } from '@/data/vehicle-catalog'
import { formatDualDate, formatTime } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError, checkInPolicyApi, isLive } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { ArrivalSignature, SIGNATURE_NAME_ID, SIGNATURE_PAD_ID } from './ArrivalSignature'
import { AssignTechnicianControl } from './AssignTechnician'
import { CheckInBayControl } from './CheckInBay'
import { CheckInDamage, DAMAGE_ENTRY_ID, type DamageDraft, type DamageEntry } from './CheckInDamage'
import { CheckInPicker } from './CheckInPicker'
import { BELONGING_KEYS, BELONGING_LABEL, FUEL_LABEL } from './check-in-options'
import { PromisedTimeField } from './PromisedTime'
import { readPromisedTime } from './promised-time'
import { RecordedIntake } from './RecordedIntake'
import { StageGap } from './StageGap'
import { StageNotice, stageBusy } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'
import { useJobCustomer, useJobVehicle } from './jobLinks'
import { isOdometerRollback } from './odometer-rollback'
import { isJobStage, stageScreenFor } from './stages'
import { useArrivalSignature } from './useArrivalSignature'
import { useDamageRecord } from './useDamageRecord'
import { useJobStage } from './useJobStage'
import { useStageDraft } from './useStageDraft'
import { WalkaroundPhotos, WALKAROUND } from './WalkaroundPhotos'

const EMPTY_CHECK_IN = {
  odometer: '',
  /* Nobody has read the gauge yet. The form used to open at the half mark, so
   * a receiver who never looked at it recorded half a tank. */
  fuel: null as FuelLevel | null,
  issues: '',
  belongings: [] as readonly CheckInBelonging[],
  addOns: [] as readonly string[],
  damage: [] as readonly DamageDraft[],
  /* A mark opened and not yet added. */
  damageEntry: null as DamageEntry | null,
  /* The marks last sent with no answer back, so the next press can look on the
   * card for them before sending again. */
  damageSent: null as readonly DamageDraft[] | null,
  /* As the date-time field holds it, on this device's clock. */
  promisedAt: '',
}

/** The odometer as typed: empty (not read), or a whole number of kilometres.
 *  The server owns the rollback rule (CC-04) — a reading below the vehicle's
 *  highest earlier one is refused there and the refusal arrives through
 *  `StageNotice`; this only catches what can never be a reading. */
const ODOMETER_PATTERN = /^\d{1,7}$/

/** A linked record that has since been deleted. The register was read and does
 *  not hold it, which is the "not in the register" note, not a failed load: a
 *  retry can never bring it back, and it must not stop the car being taken in. */
function isGone(error: Error | null): boolean {
  return error instanceof RepositoryError && error.code === 'not_found'
}

/** The register is there and this role may not read it (quality check and parts
 *  see job cards but not customers). Also not a failed load: retrying as the
 *  same person is refused again, so the fields redact instead. */
function isDenied(error: Error | null): boolean {
  return error instanceof RepositoryError && error.code === 'forbidden'
}

/** Stage 1 of the workshop loop — receive the vehicle and open the job card.
 *
 *  Customer contact details are hidden from technicians, QC and suppliers
 *  (FIELD_RULES), so phone and email redact rather than disappear: the receiver
 *  can still see the fields exist and that someone else holds them.
 *
 *  Completing check-in is `POST /jobs/:id/transition` to `inspection`. It used
 *  to be a toast and a 700ms `setTimeout` into the next screen, which is the
 *  precise shape §60 forbids: the stage appeared to advance and nothing
 *  recorded it. The intake — the odometer, the fuel level, the belongings, the
 *  reported issues and the add-ons accepted — travels with the request as
 *  structured fields (`intake`), and the server stores them on the card with
 *  the move and takes the odometer through the one odometer writer, against
 *  the vehicle the card is linked to. */
export function WorkshopCheckIn() {
  /* One card, one form. Following the picker to another card stays on this
   * route, and the refusal, the bay picked but not yet moved and the
   * supervisor's reason belong to the card they were raised on. */
  const [params] = useSearchParams()
  return <CheckInForm key={params.get('id') ?? ''} />
}

function CheckInForm() {
  const { t, language } = usePreferences()
  const { fieldHidden, can } = useSession()
  const stage = useJobStage()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()
  /* Whether the URL names a card. The sidebar's «رحلة العمل» opens this
   * route bare; the page is then the picker, with the way to raise a new
   * card. Only the demo build, which cannot save, draws its first card under
   * the picker strip (API-043). */
  const [params] = useSearchParams()
  const requested = params.get('id')
  /* The card's customer and vehicle by the ids the card carries, and by name
   * only for an older card that was never linked — and then only when exactly
   * one record fits (`jobLinks.ts`). The name search runs at the page-size
   * ceiling, so a record past row 25 is still found (DEF-002). */
  const {
    customer,
    linked: customerLinked,
    ambiguous: customerAmbiguous,
    loading: customerLoading,
    error: customerError,
    refetch: refetchCustomer,
  } = useJobCustomer(stage.job)
  const {
    vehicle,
    linked: vehicleLinked,
    ambiguous: vehicleAmbiguous,
    loading: vehicleLoading,
    error: vehicleError,
    refetch: refetchVehicle,
  } = useJobVehicle(stage.job)

  const jobRef = stage.job?._id ?? stage.job?.id ?? ''
  const walkaround = useCollection(
    'inspectionFindings',
    { filter: { jobCardId: jobRef } },
    { enabled: Boolean(jobRef) },
  )
  const walkaroundMedia = useCollection(
    'inspectionMedia',
    { filter: { jobCardId: jobRef }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(jobRef) },
  )
  const policy = useQuery({
    queryKey: ['workshop', 'check-in-policy'],
    queryFn: () => checkInPolicyApi!.read(),
    enabled: checkInPolicyApi !== null,
  })
  /* One submission at a time (see `complete`). A hook, so it is declared with
   * the others and before any early return: a live load renders the loading
   * state first, and a hook reached only on a later render changes the hook
   * count between renders, which React refuses (rules of Hooks). */
  const submitting = useRef(false)

  /* The shop's own service packages, offered as add-ons at the counter when
   * the garage turned `workshop.checkInAddOnSuggestions` on. Real packages from
   * `cannedJobs` — nothing is suggested that the shop has not priced — and
   * what the customer accepted travels with the transition, so the estimate
   * stage knows what was already discussed. */
  const offerAddOns = policy.data?.addOnSuggestions === true
  const cannedJobs = useCollection(
    'cannedJobs',
    { pageSize: MAX_PAGE_SIZE, sort: 'name:asc' },
    { enabled: offerAddOns },
  )

  const { draft, setDraft, saved, save, clear } = useStageDraft('check-in', stage.job?.id, EMPTY_CHECK_IN)
  /* A draft written before the keys were stable holds display labels; one
   * that no longer names a level reads as not recorded rather than selecting a
   * chip that is not on the board. */
  const fuel: FuelLevel | null = fuelLevel.safeParse(draft.fuel).success ? draft.fuel : null
  const { odometer, issues, addOns, damage, damageEntry } = draft
  const belongings = draft.belongings.filter((key): key is CheckInBelonging => BELONGING_KEYS.has(key))
  /* The customer signs for the condition as it stands, so a hand that changes
   * it afterwards (every setter down to the damage marks) takes the signature
   * with it. Storing the marks on the card does not: that changes nothing the
   * customer saw. */
  const signature = useArrivalSignature(walkaroundMedia.data)
  const setCondition = (change: Partial<typeof EMPTY_CHECK_IN>) => {
    signature.withdraw()
    setDraft((current) => ({ ...current, ...change }))
  }
  const setOdometer = (value: string) => setCondition({ odometer: value })
  const setFuel = (value: FuelLevel | null) => setCondition({ fuel: value })
  const setIssues = (value: string) => setCondition({ issues: value })
  const setBelongings = (value: readonly CheckInBelonging[]) => setCondition({ belongings: value })
  const setDamage = (value: readonly DamageDraft[]) => setCondition({ damage: value })
  const setDamageEntry = (value: DamageEntry | null) => setDraft((current) => ({ ...current, damageEntry: value }))
  const setAddOns = (update: (current: readonly string[]) => readonly string[]) =>
    setDraft((current) => ({ ...current, addOns: update(current.addOns) }))

  /* Validation waits for the submit that earns it (MASTER §6): the summary and
   * the inline message appear once «حفظ ومتابعة» is pressed, then follow the
   * field as it is corrected. */
  const [submitted, setSubmitted] = useState(false)
  /* The reading the server refused as lower than the vehicle's highest earlier
   * one (CC-04), and the supervisor's reason for it. Tied to that one reading:
   * a corrected number is a new reading, and must not carry the old excuse. */
  const [rollback, setRollback] = useState<{ reading: string; reason: string } | null>(null)
  const damageRecord = useDamageRecord(stage.job?._id, draft, save)
  const explaining = rollback !== null && rollback.reading === odometer.trim()
  const odometerError =
    odometer.trim() && !ODOMETER_PATTERN.test(odometer.trim())
      ? t('Enter the odometer as a whole number of kilometres, digits only.')
      : null
  const [promiseIncomplete, setPromiseIncomplete] = useState(false)
  const promised = readPromisedTime(draft.promisedAt, promiseIncomplete)
  const signed = signature.read(stage.job?.cust ?? '')
  const issuesList: ValidationIssue[] = submitted
    ? [
        ...(odometerError ? [{ fieldId: 'odometer', message: `${t('Odometer Reading')}: ${odometerError}` }] : []),
        ...(damageEntry
          ? [{ fieldId: DAMAGE_ENTRY_ID, message: t('A damage mark is still open. Add it or cancel it.') }]
          : []),
        ...(promised.error ? [{ fieldId: 'promised-time', message: `${t('Promised time')}: ${t(promised.error)}` }] : []),
        ...(signed.error === 'path'
          ? [{ fieldId: SIGNATURE_PAD_ID, message: t('The signature is incomplete. Clear it and sign again.') }]
          : []),
        ...(signed.error === 'name'
          ? [{ fieldId: SIGNATURE_NAME_ID, message: t('Enter the name of the person who signed.') }]
          : []),
      ]
    : []

  if (stage.loading) return <Loading label="Loading check-in..." />
  if (stage.loadError) return <ErrorState description={stage.loadError} onRetry={stage.reload} />
  /* A register that cannot be read is not a register with nobody in it: the
   * screen says it could not look the customer and the vehicle up, and offers
   * to try again, rather than the "not in the register" note below. */
  const lookupError = [customerError, vehicleError].find(
    (error) => error && !isGone(error) && !isDenied(error),
  ) ?? null
  if (lookupError) {
    return (
      <ErrorState
        description={lookupError.message}
        onRetry={() => {
          void refetchCustomer()
          void refetchVehicle()
        }}
      />
    )
  }

  const hideContact = fieldHidden('Customer contact details')
  const job = stage.job
  const decoded = vehicle?.vin ? decodeVin(vehicle.vin) : null
  const decodedOk = decoded !== null && decoded.problems.length === 0
  const decodedBrand = decodedOk && decoded.make ? (vehicleBrandByName(decoded.make)?.name ?? decoded.make) : null
  const decodedYear = decodedOk ? decoded.modelYear : null

  const findings = (walkaround.data ?? []) as readonly RowOf<'inspectionFindings'>[]
  const media = (walkaroundMedia.data ?? []) as readonly RowOf<'inspectionMedia'>[]
  const walkaroundFinding = findings.find(
    (finding) => finding.category === WALKAROUND.category && finding.item === WALKAROUND.item,
  )
  const walkaroundPhotos = walkaroundFinding?._id
    ? media.filter((row) => row.findingId === walkaroundFinding._id).length
    : 0
  const hasWalkaroundPhoto = walkaroundPhotos > 0
  const addOnPackages = ((cannedJobs.data ?? []) as readonly RowOf<'cannedJobs'>[]).filter(
    (pkg) => pkg.active,
  )
  /* The odometer the vehicle was last seen at. `mileageKm` is what the server
   * serves; `mileage` is the design fixture's already-formatted string, which
   * is all the mock has. Null when neither is on file — the hint disappears
   * rather than claiming a reading of zero. */
  const lastReading =
    vehicle?.mileageKm != null
      ? `${vehicle.mileageKm.toLocaleString('en-US')} km`
      : (vehicle?.mileage ?? null)
  /* CC-09: the garage's own check-in policy, as `GET /workshop/check-in-policy`
   * serves it. The two walkaround flags are separate switches and this screen
   * reads them the way the server's `checkCheckInPolicy` does (the contract's
   * pure rule — mirrored rather than imported, since this layer does not
   * depend on `@salis/contract`): the condition log is the walkaround record,
   * the mandatory photo is a capture inside it. The late-arrival flag is the
   * server's alone — it needs the booked time and the actor's approve
   * authority — and its refusal arrives through `StageNotice` like any other.
   */
  const requirePhoto = policy.data?.requirePhoto === true
  const requireCondition = policy.data?.conditionLog === true
  const conditionLogged = Boolean(walkaroundFinding?._id)
  const policyBlock = requireCondition && !conditionLogged
    ? t('This workshop requires the arrival walkaround before continuing. Take a photo under Photos to record it.')
    : requirePhoto && !hasWalkaroundPhoto
      ? t('A check-in photo is required by this workshop before continuing.')
      : null

  /* One submission at a time. The server refuses a repeat by the stage
   * machine anyway; this is so a double tap never sends the second request
   * at all, and so the form is not cleared or navigated twice. */
  async function complete(exception?: string): Promise<boolean> {
    if (submitting.current) return false
    setSubmitted(true)
    if (odometerError || damageEntry || promised.error || signed.error) return false
    /* A blank field is `null` — nothing was read, nothing is recorded and the
     * vehicle's mileage is left alone — where "0" is a real reading and is
     * sent as one. The vehicle is not named here: the server takes the reading
     * against the one the card is linked to. */
    const reading = odometer.trim() === '' ? null : Number(odometer.trim())
    const intake: JobCheckInIntake = {
      odometerKm: reading,
      ...(explaining && rollback.reason.trim() ? { odometerOverride: { reason: rollback.reason.trim() } } : {}),
      ...(fuel ? { fuelLevel: fuel } : {}),
      belongings: [...belongings],
      ...(issues.trim() ? { reportedIssues: issues.trim() } : {}),
      ...(addOns.length ? { addOnsAccepted: [...addOns] } : {}),
      ...(promised.iso ? { promisedAt: promised.iso } : {}),
      ...(signed.signature ? { signature: signed.signature } : {}),
    }
    submitting.current = true
    try {
      if (!(await damageRecord.record())) return false
      const moved = await stage.advance('inspection', {
        intake,
        ...(exception ? { exception } : {}),
        then: '/workshop-inspection',
        onRefused: (cause) => {
          if (isOdometerRollback(cause)) {
            const refusedReading = odometer.trim()
            setRollback((current) =>
              current?.reading === refusedReading ? current : { reading: refusedReading, reason: '' },
            )
          }
        },
      })
      if (moved) clear()
      return moved
    } finally {
      submitting.current = false
    }
  }

  /* The server takes an override only from someone who may approve. */
  const mayExplain = can('approvals', 'a')

  /** Saves on demand. The caption already says a draft is kept, so the press
   *  answers with a toast of its own — and says so when the device refused. */
  function saveDraft() {
    const kept = save()
    toast.show({
      title: t('Save Draft'),
      description: t(kept ? 'Draft saved on this device' : 'This device could not keep the draft.'),
      error: !kept,
    })
  }

  /* P1-4 (H9): the sidebar's «رحلة العمل» opens this route with no card,
   * which used to answer «بطاقة العمل غير موجودة» over a dead form. With no
   * card chosen the page IS the picker: the cards waiting at check-in, and
   * the way to raise a new one. */
  if (!job) {
    return (
      <>
        <StageHeader
          stage="Check-In"
          title="Vehicle Check-In"
          titleEn="Vehicle Check-In"
          job={undefined}
          showPlate={false}
          breadcrumb={[{ label: 'Job Cards', to: '/job-cards' }, { label: 'Vehicle Check-In' }]}
        />
        {requested ? <StageNotice stage={stage} /> : null}
        <CheckInPicker />
      </>
    )
  }

  /* A card the server has already moved on. Its intake is on record, and the
   * server takes no second one, so the page reads it back instead of offering
   * an empty form whose button can only be refused. A fixture row carries no
   * stage and reads as still at check-in, as it does on the rail. */
  const recorded = isJobStage(job.stage) && job.stage !== 'checkin'
  const nextScreen = recorded ? stageScreenFor(job) : null

  const openedOn = job._createdAt ? formatDualDate(job._createdAt) : null
  const customerDenied = isDenied(customerError)
  const vehicleDenied = isDenied(vehicleError)
  const customerMissing = !customer && !customerLoading && !customerDenied
  const vehicleMissing = !vehicle && !vehicleLoading && !vehicleDenied
  const fromRecord = Boolean((customer && customerLinked) || (vehicle && vehicleLinked))
  /* Only a warning. The server allows a tolerance and compares with the highest
   * reading on file, so it, not this hint, decides. */
  const belowLast =
    ODOMETER_PATTERN.test(odometer.trim()) &&
    vehicle?.mileageKm != null &&
    Number(odometer.trim()) < vehicle.mileageKm

  /* Both readings in the button's own ink: the muted second line is about 2:1 on
   * the orange button in light and 1.1:1 in dark. */
  const primaryLabel = (
    <Bilingual
      en="Complete Check-In"
      /* The phone board's shorter reading; the full one overruns a 360px bar. */
      ar={isMobile ? 'إتمام وبدء الفحص' : 'إتمام الاستلام وبدء الفحص'}
      inline
      subClassName="text-current"
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Check-In"
        title="Vehicle Check-In"
        titleEn="Vehicle Check-In"
        dual
        meta={
          job._createdAt ? (
            <span className="text-sm text-muted">
              {t('Card opened')} {openedOn ? `${openedOn.hijri} · ${openedOn.gregorian} · ` : ''}
              {formatTime(job._createdAt, language)}
            </span>
          ) : undefined
        }
        job={job}
        showPlate={false}
        /* The check-in board's two crumbs: Job cards, then this page — the
         * card's code sits beside the title, not in the trail. */
        breadcrumb={[{ label: 'Job Cards', to: '/job-cards' }, { label: 'Vehicle Check-In' }]}
      />

      <StageNotice stage={stage} />
      {!requested ? <CheckInPicker current={job?.id} /> : null}
      {saved && !recorded ? <p role="status" className="m-0 text-xs text-muted">{t('Draft saved on this device')}</p> : null}

      {issuesList.length ? <ValidationSummary issues={issuesList} /> : null}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <StagePanel
            icon="Car"
            title="Vehicle & Customer"
            dual
            action={customerMissing ? <StatusChip tone="neutral">{t('Walk-in')}</StatusChip> : null}
          >
            {isMobile ? (
              /* The phone board's summary: the plate, then one tinted block. */
              <div className="flex flex-col gap-3">
                {vehicle?.plate ? <PlateTag plate={vehicle.plate} className="self-start text-base" /> : null}
                <div
                  className={
                    fromRecord
                      ? 'flex flex-col gap-1 rounded-lg bg-blue-tint p-3 text-blue-ink'
                      : 'flex flex-col gap-1 rounded-lg bg-inset p-3 text-body'
                  }
                >
                  <span className="text-sm font-semibold">{job.veh}</span>
                  <span className="text-[13px]">
                    {job.cust}
                    {hideContact || customerDenied ? (
                      <> · {t('Hidden for your role')}</>
                    ) : customer?.phone ? (
                      <> · <span dir="ltr" className="font-mono">{customer.phone}</span></>
                    ) : null}
                  </span>
                  {vehicle?.vin ? <span dir="ltr" className="self-start font-mono text-xs">VIN {vehicle.vin}</span> : null}
                  {fromRecord ? <span className="text-xs">{t('Filled from the customer and vehicle records')}</span> : null}
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoField
                    label={<BiLabel label="Plate" inline />}
                    value={vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : '—'}
                    redacted={vehicleDenied}
                  />
                  <InfoField
                    label={<BiLabel label="VIN" inline />}
                    value={vehicle?.vin ?? '—'}
                    code
                    autoFilled={Boolean(vehicle?.vin) && vehicleLinked}
                    redacted={vehicleDenied}
                  />
                  <InfoField
                    label={<BiLabel label="Vehicle" inline />}
                    value={job.veh}
                    autoFilled={Boolean(vehicle) && vehicleLinked}
                  />
                  <InfoField
                    label={<BiLabel label="Customer" inline />}
                    value={job.cust}
                    autoFilled={Boolean(customer) && customerLinked}
                  />
                  <InfoField
                    label={<BiLabel label="Phone" inline />}
                    value={customer?.phone ?? '—'}
                    code
                    autoFilled={Boolean(customer?.phone) && customerLinked && !hideContact}
                    redacted={hideContact || customerDenied}
                  />
                  {/* Read from the VIN itself by the contract's offline decoder:
                    * the manufacturer from its first three characters, the model
                    * year from the tenth. */}
                  {decodedBrand ? (
                    <InfoField label={<BiLabel label="Brand" inline />} value={t(decodedBrand)} autoFilled hint={t('Filled from the VIN')} />
                  ) : null}
                  {decodedYear ? (
                    <InfoField label={<BiLabel label="Model Year" inline />} value={String(decodedYear)} code autoFilled hint={t('Filled from the VIN')} />
                  ) : null}
                </div>
                {fromRecord ? (
                  <span className="flex items-center gap-1.5 text-xs text-blue-ink">
                    <Icon name="Check" size={14} />
                    {t('Filled from the customer and vehicle records')}
                  </span>
                ) : null}
              </>
            )}
            {/* The card carries no customer id and no record matches its name
              * exactly, a real case for a walk-in, said here rather than left
              * as a row of dashes (BLK-013 pack U). A name two records share
              * matches neither, and that is said too. Not while the register is
              * still being read, when it would be a guess. */}
            {customerMissing ? (
              <EmptyState
                icon="UserSearch"
                title={t('Customer not in the register')}
                description={
                  customerAmbiguous
                    ? t('More than one customer record has this name, so none is shown. Link the customer on the job card to show the right one.')
                    : t('No customer record matches this job card, so contact details cannot be shown. Check-in can still go ahead.')
                }
              />
            ) : null}
            {vehicleMissing ? (
              <EmptyState
                icon="Car"
                title={t('Vehicle not in the register')}
                description={
                  vehicleAmbiguous
                    ? t('More than one vehicle record matches this job card’s name, so none is shown. Link the vehicle on the job card to show the right one.')
                    : t('No vehicle record matches this job card, so plate, status and VIN cannot be shown. Check-in can still go ahead.')
                }
              />
            ) : null}
            {/* An older card that names its car but was never linked to the
              * record. The record shown is the one that matches by name, but
              * nothing is written against it: the server records the odometer
              * on the card and leaves this vehicle's mileage alone, because a
              * name is not a link. Said plainly, with the way to fix it. */}
            {job && vehicle && !vehicleLinked && isLive ? (
              <Card tint="orange" role="note" className="flex items-start gap-2 p-3 text-xs font-medium text-orange-ink">
                <Icon name="Info" size={16} className="flex-shrink-0" />
                <span>
                  {t(
                    'This job card is not linked to a vehicle record, so the odometer is kept on the job card and no vehicle’s mileage is updated. Link the vehicle on the job card to record the reading against it.',
                  )}
                </span>
              </Card>
            ) : null}
          </StagePanel>

          {recorded ? <RecordedIntake job={job} /> : (
          <StagePanel icon="ClipboardList" title="Condition on Arrival" dual>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <label htmlFor="odometer" className="text-heading">
                  <BiLabel label="Odometer Reading" inline />
                </label>
                {/* The unit is placed at the wrapper's end and the digits padded at the
                  * input's. Both must read left to right, or Arabic prints one over
                  * the other. */}
                <div dir="ltr">
                <Input
                  id="odometer"
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  dir="ltr"
                  inputMode="numeric"
                  invalid={submitted && Boolean(odometerError)}
                  aria-invalid={(submitted && Boolean(odometerError)) || undefined}
                  aria-describedby={submitted && odometerError ? 'odometer-help' : lastReading ? 'odometer-help odometer-hint' : 'odometer-help'}
                  trailing={<span dir="ltr" translate="no" className="font-mono text-xs font-semibold text-muted">km</span>}
                  className="font-mono"
                />
                </div>
                {submitted && odometerError ? (
                  <span id="odometer-help" className="flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
                    <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
                    {odometerError}
                  </span>
                ) : (
                  <span id="odometer-help" className="text-xs text-muted">
                    {t('Whole kilometres as the dash shows them. A reading below the last one is refused unless a supervisor explains it.')}
                  </span>
                )}
                {/* The board puts the previous reading under the field — a
                    receiver typing 4,821 for a vehicle last seen at 41,980
                    has dropped a digit, and this is where that shows. From
                    the vehicle's own record; absent when there is none, not
                    a zero. (Restored after the merge dropped it.) */}
                {lastReading ? (
                  <span
                    id="odometer-hint"
                    className={belowLast ? 'flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-orange-ink' : 'text-xs text-muted'}
                  >
                    {belowLast ? <Icon name="AlertTriangle" size={14} className="flex-shrink-0" /> : null}
                    <span>
                      {t('Last reading')}{' '}
                      <span dir="ltr" className="font-mono">
                        {lastReading}
                      </span>
                    </span>
                    {belowLast ? <span>{t('Lower than the last reading. Check the number.')}</span> : null}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <BiLabel label="Fuel Level" inline className="text-heading" />
                <ChipGroup label={t('Fuel Level')} className="grid grid-cols-5 gap-1.5">
                  {FUEL_LEVELS.map((level) => (
                    <Chip
                      key={level}
                      label={t(FUEL_LABEL[level])}
                      selected={fuel === level}
                      className="h-11 justify-center rounded-lg px-1 text-[13px]"
                      /* Pressed again, a mis-tap goes back to not recorded. */
                      onToggle={() => setFuel(fuel === level ? null : level)}
                    />
                  ))}
                </ChipGroup>
                {fuel ? null : <span className="text-xs text-muted">{t('Not recorded')}</span>}
              </div>
              </div>

              {explaining && !mayExplain ? (
                <p role="alert" className="m-0 flex items-start gap-1.5 text-xs font-semibold text-orange-ink">
                  <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
                  {t('Your role cannot accept a lower reading. Correct the number, or ask a supervisor to complete this check-in.')}
                </p>
              ) : null}
              {explaining && mayExplain ? (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="odometer-override" className="text-sm font-semibold text-heading">
                    {t('Supervisor override reason')}
                  </label>
                  <Input
                    id="odometer-override"
                    value={rollback.reason}
                    onChange={(e) => setRollback({ reading: rollback.reading, reason: e.target.value })}
                    maxLength={500}
                    aria-describedby="odometer-override-help"
                  />
                  <span id="odometer-override-help" className="text-xs text-muted">
                    {t('A supervisor must record why this reading is lower, then save again.')}
                  </span>
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="issues" className="text-heading">
                  <BiLabel label="Reported Issues" inline />
                </label>
                <Textarea
                  id="issues"
                  rows={3}
                  maxLength={4000}
                  value={issues}
                  onChange={(e) => setIssues(e.target.value)}
                  aria-describedby="issues-help"
                />
                <span id="issues-help" className="text-xs text-muted">
                  {t("The customer's own words. They travel with the job card to the inspection.")}
                </span>
                {/* What the card was opened with. Shown so it is not asked and
                  * typed again; this field is stored beside it, never over it. */}
                {job.complaint?.trim() ? (
                  <span className="text-xs text-muted">
                    {t('Already on the job card')}: <span dir="auto" className="text-body">{job.complaint}</span>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <BiLabel label="Personal Belongings" inline className="text-heading" />
                <ChipGroup label={t('Personal Belongings')} multi>
                  {CHECK_IN_BELONGINGS.map((item) => (
                    <Chip
                      key={item}
                      multi
                      label={t(BELONGING_LABEL[item])}
                      selected={belongings.includes(item)}
                      className="h-11 rounded-lg"
                      onToggle={() =>
                        setBelongings(
                          belongings.includes(item)
                            ? belongings.filter((entry) => entry !== item)
                            : [...belongings, item]
                        )
                      }
                    />
                  ))}
                </ChipGroup>
              </div>
            </div>
          </StagePanel>
          )}

          <StagePanel
            icon="Camera"
            title="Photos"
            dual
            action={
              walkaroundPhotos > 0 ? (
                <span className="text-xs text-muted">
                  <span dir="ltr" className="font-mono">{walkaroundPhotos}</span> {t('taken')}
                </span>
              ) : null
            }
          >
            <WalkaroundPhotos jobRef={job?._id ?? job?.id ?? ''} disabled={recorded || stageBusy(stage)} />
          </StagePanel>

          {offerAddOns && !recorded ? (
            <StagePanel icon="Sparkles" title="Add-On Suggestions" dual>
              {addOnPackages.length === 0 ? (
                <EmptyState
                  icon="PackageSearch"
                  title={t('No service packages on file')}
                  description={t('This workshop asks the counter to offer add-ons at check-in, but no active package is priced yet. Create one under Canned Jobs.')}
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="m-0 text-xs text-muted">
                    {t('Offer these to the customer and mark what they accepted. The advisor prices them on the estimate.')}
                  </p>
                  <ChipGroup label={t('Add-On Suggestions')} multi>
                    {addOnPackages.map((pkg) => (
                      <Chip
                        key={pkg._id ?? pkg.name}
                        multi
                        label={pkg.name}
                        selected={addOns.includes(pkg.name)}
                        onToggle={() =>
                          setAddOns((prev) =>
                            prev.includes(pkg.name)
                              ? prev.filter((entry) => entry !== pkg.name)
                              : [...prev, pkg.name]
                          )
                        }
                      />
                    ))}
                  </ChipGroup>
                </div>
              )}
            </StagePanel>
          ) : null}
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <StagePanel icon="Crosshair" title="Visible Damage" dual>
            <CheckInDamage
              jobRef={job._id ?? job.id}
              /* What this device still holds is not on a card already done. */
              marks={recorded ? [] : damage}
              onChange={setDamage}
              entry={damageEntry}
              onEntryChange={setDamageEntry}
              disabled={recorded || stageBusy(stage) || damageRecord.saving}
              failure={damageRecord.failure}
            />
            {recorded && damage.length > 0 ? (
              <p className="m-0 mt-3 flex items-start gap-1.5 text-xs text-orange-ink">
                <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
                {t('Damage marks drafted on this device are not shown here. They were not saved from this draft.')}
              </p>
            ) : null}
          </StagePanel>

          {/* FIX-004: who works on the car and where, settled at the counter.
            * Both are the job card's own writers (`POST /jobs/:id/assign`,
            * `PUT /jobs/:id/bay`), written when their button is pressed, and
            * both are optional — check-in completes without them, and the job
            * card and the bay board can still set them later. Each control
            * hides itself from a role the server would refuse. */}
          {!recorded && isLive && stage.chosen && can('jobcards', 'e') ? (
            <StagePanel icon="UserCog" title="Technician and bay" dual>
              <div className="flex flex-col gap-4">
                <p className="m-0 text-xs text-muted">
                  {t('Optional. Assign now, or later from the job card.')}
                </p>
                <AssignTechnicianControl job={job} currentName={job.assignedTechName ?? undefined} />
                <CheckInBayControl job={job} />
              </div>
            </StagePanel>
          ) : null}

          {recorded ? null : (
            <StagePanel icon="PenTool" title="Agreed With the Customer" dual>
              <PromisedTimeField
                id="promised-time"
                label={<BiLabel label="Promised time" inline />}
                value={draft.promisedAt}
                onChange={(value) => setDraft((current) => ({ ...current, promisedAt: value }))}
                onIncomplete={setPromiseIncomplete}
                error={submitted && promised.error ? t(promised.error) : null}
                hint={t('Optional. When you told the customer the car will be ready.')}
                disabled={stageBusy(stage)}
              />
              <ArrivalSignature
                state={signature}
                customerName={job.cust}
                error={submitted ? signed.error : null}
                disabled={stageBusy(stage) || damageRecord.saving}
              />
            </StagePanel>
          )}
        </aside>
      </div>

      {/* Disabled with its reason beside it (MASTER §6): the workshop's own
        * check-in policy, served by the server. */}
      {policyBlock && !recorded ? (
        <Card tint="orange" role="alert" className="flex items-start gap-2 p-4 text-sm font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={18} className="flex-shrink-0" />
          {policyBlock}
        </Card>
      ) : null}

      {!recorded && !policyBlock && job.stage === 'checkin' && job.st !== 'cancelled' ? (
        <StageGap
          stage={stage}
          to="inspection"
          missing={rules.missingCheckInItems({
            odometerKm: odometer.trim() === '' ? null : Number(odometer.trim()),
            fuelEighths: fuel ? FUEL_LEVEL_EIGHTHS[fuel] : null,
            complaint: job.complaint,
            reportedIssues: issues,
          })}
          onException={(reason) => complete(reason)}
        />
      ) : null}

      {recorded ? (
        nextScreen ? (
          <StageActions
            primary={
              <Button
                size="lg"
                className={isMobile ? 'flex-1' : 'min-w-[240px]'}
                onClick={() => navigate(nextScreen.href)}
              >
                {t(nextScreen.action)}
              </Button>
            }
          />
        ) : null
      ) : (
      <StageActions
        secondary={
          /* The draft already saves itself; this says so on demand, and says
           * where: it is on this device, not on the job card. */
          <Button variant="outline" size={isMobile ? 'lg' : 'md'} onClick={saveDraft}>
            <BiLabel label="Save Draft" inline />
          </Button>
        }
        primary={
          <Button
            size={isMobile ? 'lg' : 'md'}
            className={isMobile ? 'flex-1' : 'min-w-[240px]'}
            onClick={() => void complete()}
            loading={damageRecord.saving || stage.status === 'saving'}
            disabled={!stage.job || !stage.mayAdvance || policyBlock !== null}
          >
            {primaryLabel}
            {isMobile ? null : <Icon name={language === 'ar' ? 'ChevronLeft' : 'ChevronRight'} size={18} />}
          </Button>
        }
      />
      )}
    </div>
  )
}
