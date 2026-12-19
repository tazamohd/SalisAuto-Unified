import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  CHECK_IN_BELONGINGS,
  FUEL_LEVELS,
  decodeVin,
  fuelLevel,
  type CheckInBelonging,
  type FuelLevel,
  type JobCheckInIntake,
} from '@contract'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { ValidationSummary, type ValidationIssue } from '@/components/ui/ValidationSummary'
import { vehicleBrandByName } from '@/data/vehicle-catalog'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { checkInPolicyApi, isLive } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { AssignTechnicianControl } from './AssignTechnician'
import { CheckInBayControl } from './CheckInBay'
import { StageNotice, stageBusy } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'
import { useJobCustomer, useJobVehicle } from './jobLinks'
import type { JobRow } from './stages'
import { useJobStage } from './useJobStage'
import { useStageDraft } from './useStageDraft'
import { WalkaroundPhotos, WALKAROUND } from './WalkaroundPhotos'

/** The five levels the Workshop Flow canvas's check-in board offers, which is
 *  one more than this screen had: there was no way to record an **empty** tank,
 *  so a vehicle that arrived dry was logged as a quarter full.
 *
 *  The board draws them as the mono glyphs `E · 1/4 · 1/2 · 3/4 · F`, to fit
 *  five across. They are words here because the glyphs are abbreviations, and
 *  `Empty`/`Full` already carry Arabic (`فارغ`/`كامل`) where `E`/`F` would be
 *  two new keys that mean nothing to read aloud in either language. The
 *  contract's stable keys are what the draft holds and the server stores; the
 *  label is the screen's to translate. */
const FUEL_LABEL: Readonly<Record<FuelLevel, string>> = {
  empty: 'Empty',
  quarter: '1/4',
  half: '1/2',
  three_quarter: '3/4',
  full: 'Full',
}
const BELONGING_LABEL: Readonly<Record<CheckInBelonging, string>> = {
  sunglasses: 'Sunglasses',
  phone_charger: 'Phone charger',
  documents: 'Documents',
  spare_key: 'Spare key',
  gps_device: 'GPS device',
}
const BELONGING_KEYS: ReadonlySet<string> = new Set(CHECK_IN_BELONGINGS)
const EMPTY_CHECK_IN = {
  odometer: '',
  fuel: 'half' as FuelLevel,
  issues: '',
  belongings: [] as readonly CheckInBelonging[],
  addOns: [] as readonly string[],
}

/** The odometer as typed: empty (not read), or a whole number of kilometres.
 *  The server owns the rollback rule (CC-04) — a reading below the vehicle's
 *  highest earlier one is refused there and the refusal arrives through
 *  `StageNotice`; this only catches what can never be a reading. */
const ODOMETER_PATTERN = /^\d{1,7}$/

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
  const { t } = usePreferences()
  const { fieldHidden, can } = useSession()
  const stage = useJobStage()
  const isMobile = useIsMobile()
  /* Whether the URL names a card. The sidebar's «رحلة العمل» opens this
   * route bare; the first card on file then loads as the design draws it,
   * and the picker strip below offers the rest — including raising a new
   * one — instead of pretending bare meant "nothing to check in". */
  const [params] = useSearchParams()
  const requested = params.get('id')
  /* The card's customer and vehicle by the ids the card carries, and by name
   * only for an older card that was never linked — and then only when exactly
   * one record fits (`jobLinks.ts`). The name search runs at the page-size
   * ceiling, so a record past row 25 is still found (DEF-002). */
  const {
    customer,
    ambiguous: customerAmbiguous,
    error: customerError,
    refetch: refetchCustomer,
  } = useJobCustomer(stage.job)
  const {
    vehicle,
    linked: vehicleLinked,
    ambiguous: vehicleAmbiguous,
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
    { filter: { jobCardId: jobRef } },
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

  const { draft, setDraft, saved, clear } = useStageDraft('check-in', stage.job?.id, EMPTY_CHECK_IN)
  /* A draft written before the keys were stable holds display labels; one
   * that no longer names a level falls back to the default rather than
   * selecting a chip that is not on the board. */
  const fuel: FuelLevel = fuelLevel.safeParse(draft.fuel).success ? draft.fuel : EMPTY_CHECK_IN.fuel
  const { odometer, issues, addOns } = draft
  const belongings = draft.belongings.filter((key): key is CheckInBelonging => BELONGING_KEYS.has(key))
  const setOdometer = (value: string) => setDraft((current) => ({ ...current, odometer: value }))
  const setFuel = (value: FuelLevel) => setDraft((current) => ({ ...current, fuel: value }))
  const setIssues = (value: string) => setDraft((current) => ({ ...current, issues: value }))
  const setBelongings = (update: (current: readonly CheckInBelonging[]) => readonly CheckInBelonging[]) =>
    setDraft((current) => ({ ...current, belongings: update(current.belongings) }))
  const setAddOns = (update: (current: readonly string[]) => readonly string[]) =>
    setDraft((current) => ({ ...current, addOns: update(current.addOns) }))

  /* Validation waits for the submit that earns it (MASTER §6): the summary and
   * the inline message appear once «حفظ ومتابعة» is pressed, then follow the
   * field as it is corrected. */
  const [submitted, setSubmitted] = useState(false)
  const odometerError =
    odometer.trim() && !ODOMETER_PATTERN.test(odometer.trim())
      ? t('Enter the odometer as a whole number of kilometres, digits only.')
      : null
  const issuesList: ValidationIssue[] = submitted && odometerError
    ? [{ fieldId: 'odometer', message: `${t('Odometer Reading')}: ${odometerError}` }]
    : []

  if (stage.loading) return <Loading label="Loading check-in..." />
  if (stage.loadError) return <ErrorState description={stage.loadError} onRetry={stage.reload} />
  /* A register that cannot be read is not a register with nobody in it: the
   * screen says it could not look the customer and the vehicle up, and offers
   * to try again, rather than the "not in the register" note below. */
  const lookupError = customerError ?? vehicleError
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
  const hasWalkaroundPhoto = Boolean(
    walkaroundFinding?._id && media.some((row) => row.findingId === walkaroundFinding._id),
  )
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
    ? t('This workshop requires the exterior-condition walkaround to be recorded before continuing.')
    : requirePhoto && !hasWalkaroundPhoto
      ? t('A check-in photo is required by this workshop before continuing.')
      : null

  /* One submission at a time. The server refuses a repeat by the stage
   * machine anyway; this is so a double tap never sends the second request
   * at all, and so the form is not cleared or navigated twice. */
  async function complete() {
    if (submitting.current) return
    setSubmitted(true)
    if (odometerError) return
    /* A blank field is `null` — nothing was read, nothing is recorded and the
     * vehicle's mileage is left alone — where "0" is a real reading and is
     * sent as one. The vehicle is not named here: the server takes the reading
     * against the one the card is linked to. */
    const reading = odometer.trim() === '' ? null : Number(odometer.trim())
    const intake: JobCheckInIntake = {
      odometerKm: reading,
      fuelLevel: fuel,
      belongings: [...belongings],
      ...(issues.trim() ? { reportedIssues: issues.trim() } : {}),
      ...(addOns.length ? { addOnsAccepted: [...addOns] } : {}),
    }
    submitting.current = true
    try {
      if (await stage.advance('inspection', { intake, then: '/workshop-inspection' })) clear()
    } finally {
      submitting.current = false
    }
  }

  /* The server lets the front desk complete the one move that is theirs with
   * `jobcards:c` alone (P1-5); the shared `mayAdvance` asks for `e` or `a`,
   * which every *other* stage move needs. This screen is that one move. */
  const mayComplete = stage.mayAdvance || (isLive && stage.chosen && can('jobcards', 'c'))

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
        <StageNotice stage={stage} />
        <CheckInPicker />
      </>
    )
  }


  const primaryLabel = <Bilingual en="Complete Check-In" ar="إتمام الاستلام وبدء الفحص" inline />

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Check-In"
        title="Vehicle Check-In"
        titleEn="Vehicle Check-In"
        job={job}
        showPlate={false}
        /* The check-in board's two crumbs: Job cards, then this page — the
         * card's code sits beside the title, not in the trail. */
        breadcrumb={[{ label: 'Job Cards', to: '/job-cards' }, { label: 'Vehicle Check-In' }]}
      />

      <StageNotice stage={stage} />
      {!requested ? <CheckInPicker current={job?.id} /> : null}
      {saved ? <p role="status" className="m-0 text-xs text-muted">{t('Draft saved')}</p> : null}

      {issuesList.length ? <ValidationSummary issues={issuesList} /> : null}

      <div className="flex flex-wrap gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <StagePanel
            icon="User"
            title="Customer Information"
            action={job && !customer ? <StatusChip tone="neutral">{t('Walk-in')}</StatusChip> : null}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label={t('Name')} value={job?.cust ?? '—'} />
              <InfoField label={t('Phone')} value={customer?.phone ?? '—'} code redacted={hideContact} />
              <InfoField label={t('Email')} value={customer?.email ?? '—'} code redacted={hideContact} />
              <InfoField label={t('Total Visits')} value={customer?.vehicles ?? '—'} code />
            </div>
            {/* The card carries no customer id and no record matches its name
              * exactly — a real case for a walk-in, said here rather than left
              * as a row of dashes (BLK-013 pack U). A name two records share
              * matches neither, and that is said too. */}
            {job && !customer ? (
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
          </StagePanel>

          <StagePanel icon="Car" title="Vehicle Information">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InfoField label={t('Make & Model')} value={job?.veh ?? '—'} />
              <InfoField label={t('Plate')} value={vehicle?.plate ? <PlateTag plate={vehicle.plate} /> : '—'} />
              <InfoField label="VIN" value={vehicle?.vin ?? '—'} code />
              <InfoField label={t('Status')} value={t(vehicle?.status ?? '—')} />
              {/* Read from the VIN itself by the contract's offline decoder:
                * the manufacturer from its first three characters, the model
                * year from the tenth. Blue tint says the system filled it. */}
              {decodedBrand ? (
                <InfoField label={t('Brand')} value={t(decodedBrand)} autoFilled hint={t('Filled from the VIN')} />
              ) : null}
              {decodedYear ? (
                <InfoField label={t('Model Year')} value={String(decodedYear)} code autoFilled hint={t('Filled from the VIN')} />
              ) : null}
            </div>
            {job && !vehicle ? (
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
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <StagePanel icon="ClipboardList" title="Check-In Details">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="odometer" className="text-sm font-semibold text-heading">
                  {t('Odometer Reading')}
                </label>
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
                  <span id="odometer-hint" className="text-[11px] text-muted">
                    {t('Last reading')}{' '}
                    <span dir="ltr" className="font-mono">
                      {lastReading}
                    </span>
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-heading">{t('Fuel Level')}</span>
                <ChipGroup label={t('Fuel Level')}>
                  {FUEL_LEVELS.map((level) => (
                    <Chip
                      key={level}
                      label={t(FUEL_LABEL[level])}
                      selected={fuel === level}
                      onToggle={() => setFuel(level)}
                    />
                  ))}
                </ChipGroup>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="issues" className="text-sm font-semibold text-heading">
                  {t('Reported Issues')}
                </label>
                <Textarea
                  id="issues"
                  rows={3}
                  value={issues}
                  onChange={(e) => setIssues(e.target.value)}
                  aria-describedby="issues-help"
                />
                <span id="issues-help" className="text-xs text-muted">
                  {t("The customer's own words. They travel with the job card to the inspection.")}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-heading">{t('Personal Belongings')}</span>
                <ChipGroup label={t('Personal Belongings')} multi>
                  {CHECK_IN_BELONGINGS.map((item) => (
                    <Chip
                      key={item}
                      multi
                      label={t(BELONGING_LABEL[item])}
                      selected={belongings.includes(item)}
                      onToggle={() =>
                        setBelongings((prev) =>
                          prev.includes(item)
                            ? prev.filter((entry) => entry !== item)
                            : [...prev, item]
                        )
                      }
                    />
                  ))}
                </ChipGroup>
              </div>
            </div>
          </StagePanel>

          {/* FIX-004: who works on the car and where, settled at the counter.
            * Both are the job card's own writers (`POST /jobs/:id/assign`,
            * `PUT /jobs/:id/bay`), written when their button is pressed, and
            * both are optional — check-in completes without them, and the job
            * card and the bay board can still set them later. Each control
            * hides itself from a role the server would refuse. */}
          {isLive && stage.chosen && can('jobcards', 'e') ? (
            <StagePanel icon="UserCog" title="Technician and bay">
              <div className="flex flex-col gap-4">
                <p className="m-0 text-xs text-muted">
                  {t('Optional. Assign now, or later from the job card.')}
                </p>
                <AssignTechnicianControl job={job} currentName={job.assignedTechName ?? undefined} />
                <CheckInBayControl job={job} />
              </div>
            </StagePanel>
          ) : null}

          <StagePanel icon="Camera" title="Exterior Condition">
            <WalkaroundPhotos jobRef={job?._id ?? job?.id ?? ''} disabled={stageBusy(stage)} />
          </StagePanel>

          {offerAddOns ? (
            <StagePanel icon="Sparkles" title="Add-On Suggestions">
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
      </div>

      {/* Disabled with its reason beside it (MASTER §6): the workshop's own
        * check-in policy, served by the server. */}
      {policyBlock ? (
        <Card tint="orange" role="alert" className="flex items-start gap-2 p-4 text-sm font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={18} className="flex-shrink-0" />
          {policyBlock}
        </Card>
      ) : null}

      <StageActions
        primary={
          <Button
            size="lg"
            className={isMobile ? 'flex-1' : 'min-w-[240px]'}
            onClick={() => void complete()}
            loading={stage.status === 'saving'}
            disabled={!stage.job || !mayComplete || policyBlock !== null}
          >
            <Icon name="Check" size={18} />
            {primaryLabel}
          </Button>
        }
      />
    </div>
  )
}

/** P1-4 (H9): the check-in job card picker.
 *
 *  Two faces of one list. With no card on file the page IS the picker — the
 *  cards waiting at check-in, and the way to raise a new one — instead of the
 *  bare «بطاقة العمل غير موجودة» over a dead form the sidebar's «رحلة العمل»
 *  used to land on. With a card loaded from the design's first-card fallback
 *  (no `?id` in the URL), the same list is the strip above the form: every
 *  OTHER waiting card is one click away, named by its code, customer and
 *  vehicle, and the new-card button goes where cards are raised. */
function CheckInPicker({ current }: { current?: string }) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const jobs = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  /* `stage` is the API's column; the design fixture predates it, so a fixture
   * row is simply never "waiting" and the list says so honestly. */
  const waiting = (jobs.data ?? []).filter(
    (row) => (row as JobRow).stage === 'checkin' && row.id !== current,
  )

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 flex items-center gap-1.5 font-display text-sm font-bold text-heading">
          <Icon name="ListChecks" size={15} className="text-salis-blue" />
          {t('Choose a job card to check in')}
        </p>
        {/* The way to raise a card: the Job Cards screen's own modal owns the
         * form, so the button goes there rather than restating it. */}
        <Button variant="outline" size="sm" onClick={() => navigate('/job-cards')}>
          <Icon name="Plus" size={14} />
          {t('New job card')}
        </Button>
      </div>
      {jobs.isLoading ? (
        <Loading inline label={t('Loading job cards...')} />
      ) : waiting.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">
          {current
            ? t('No other job cards are waiting at check-in.')
            : t('No job cards are waiting at check-in. Raise one to begin.')}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {waiting.map((row) => (
            <li key={row.id} className="border-0 border-t border-solid border-border first:border-t-0">
              <Link
                to={`/workshop-check-in?id=${encodeURIComponent(row.id)}`}
                className="flex min-h-11 flex-wrap items-center gap-3 px-1 py-2 no-underline hover:bg-inset"
              >
                <span dir="ltr" className="font-mono text-[13px] font-semibold text-salis-blue">{row.id}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-body">{row.cust} · {row.veh}</span>
                <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={15} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
