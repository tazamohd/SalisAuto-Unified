import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { decodeVin } from '@contract'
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
import { checkInPolicyApi } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy } from './StageNotice'
import { InfoField, StageActions, StageHeader, StagePanel } from './StageFrame'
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
 *  two new keys that mean nothing to read aloud in either language. */
const FUEL_LEVELS = ['Empty', '1/4', '1/2', '3/4', 'Full'] as const
const BELONGINGS = ['Sunglasses', 'Phone charger', 'Documents', 'Spare key', 'GPS device'] as const
const EMPTY_CHECK_IN = {
  odometer: '',
  fuel: '1/2',
  issues: '',
  belongings: [] as readonly string[],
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
 *  recorded it. The reported issues and the odometer reading travel with the
 *  request as its reason, so the trail says what was found on arrival. */
export function WorkshopCheckIn() {
  const { t } = usePreferences()
  const { fieldHidden } = useSession()
  const stage = useJobStage()
  const isMobile = useIsMobile()
  /* Whether the URL names a card. The sidebar's «رحلة العمل» opens this
   *  route bare; the first card on file then loads as the design draws it,
   *  and the picker strip below offers the rest — including raising a new
   *  one — instead of pretending bare meant "nothing to check in". */
  const [params] = useSearchParams()
  const requested = params.get('id')
  /* The job names its customer and vehicle rather than linking them, so both
   * are searched on the server by the customer's name, at the page-size
   * ceiling, once the job is known — and matched exactly below. Not page 1 of
   * each list, where a customer past row 25 simply was not (DEF-002). */
  const byCustomer = { q: stage.job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const ready = { enabled: Boolean(stage.job?.cust) }
  const customers = useCollection('customers', byCustomer, ready)
  const vehicles = useCollection('vehicles', byCustomer, ready)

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
  const { odometer, fuel, issues, belongings, addOns } = draft
  const setOdometer = (value: string) => setDraft((current) => ({ ...current, odometer: value }))
  const setFuel = (value: string) => setDraft((current) => ({ ...current, fuel: value }))
  const setIssues = (value: string) => setDraft((current) => ({ ...current, issues: value }))
  const setBelongings = (update: (current: readonly string[]) => readonly string[]) =>
    setDraft((current) => ({ ...current, belongings: update(current.belongings) }))
  const setAddOns = (update: (current: readonly string[]) => readonly string[]) =>
    setDraft((current) => ({ ...current, addOns: update(current.addOns) }))

  /* Validation waits for the submit that earns it (MASTER §6): the summary and
   * the inline message appear once «حفظ ومتابعة» is pressed, then follow the
   * field as it is corrected. */
  const [submitted, setSubmitted] = useState(false)
  /* Asked for only after the server refused the reading as a rollback (CC-04,
   * audit H3) — the same recovery `JobCardForm` offers: a supervisor records
   * why the reading is lower, then saves again. Component state, not the
   * draft: an override reason is for this attempt, not worth persisting. */
  const [overrideReason, setOverrideReason] = useState('')
  const odometerError =
    odometer.trim() && !ODOMETER_PATTERN.test(odometer.trim())
      ? t('Enter the odometer as a whole number of kilometres, digits only.')
      : null
  const issuesList: ValidationIssue[] = submitted && odometerError
    ? [{ fieldId: 'odometer', message: `${t('Odometer Reading')}: ${odometerError}` }]
    : []

  const isLoading = stage.loading || customers.isLoading || vehicles.isLoading
  const loadError = customers.error || vehicles.error
  const refetch = () => { void customers.refetch(); void vehicles.refetch() }
  if (isLoading) return <Loading label="Loading check-in..." />
  if (loadError) return <ErrorState description={loadError.message} onRetry={refetch} />

  const hideContact = fieldHidden('Customer contact details')
  const job = stage.job
  const customer = (customers.data ?? []).find((row) => row.name === job?.cust)
  const vehicle = (vehicles.data ?? []).find((row) => row.make === job?.veh && row.owner === job?.cust)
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

  /* The server refused the typed reading as lower than the vehicle's history
   *  (CC-04): it named the field, so the refusal and the override input sit on
   *  the odometer control rather than only at the top of the page. */
  const rollback = stage.errorField === 'odometerKm'

  async function complete() {
    setSubmitted(true)
    if (odometerError) return
    const noted = [
      odometer.trim() ? `odometer ${odometer.trim()}` : '',
      `fuel ${fuel}`,
      belongings.length ? `belongings: ${belongings.join(', ')}` : '',
      addOns.length ? `add-ons accepted: ${addOns.join(', ')}` : '',
      issues.trim(),
    ]
      .filter(Boolean)
      .join(' · ')
    /* The reading travels structured beside the free-text note (audit H3/B5):
     * the server runs the rollback rule on it and writes the vehicle's history
     * row in the same transaction as the stage move. The note keeps carrying
     * it for the audit trail's prose. */
    const reading = odometer.trim()
      ? {
          km: Number(odometer.trim()),
          ...(overrideReason.trim() ? { overrideReason: overrideReason.trim() } : {}),
        }
      : undefined
    const moved = await stage.advance('inspection', {
      reason: noted.slice(0, 500),
      then: '/workshop-inspection',
      odometer: reading,
    })
    if (moved) {
      setOverrideReason('')
      clear()
    }
  }

  /* P1-4 (H9): the sidebar's «رحلة العمل» opens this route with no card,
   *  which used to answer «بطاقة العمل غير موجودة» over a dead form. With no
   *  card chosen the page IS the picker: the cards waiting at check-in, and
   *  the way to raise a new one. */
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


  /* On the orange primary fill the secondary language must be on-orange ink
   * too — `Bilingual`'s default muted grey is tuned for white and reads
   * ~2.5:1 on the brand orange (live-audit L2). `text-current` inherits the
   * button's `text-on-orange`, which the palette defines for this ground. */
  const primaryLabel = (
    <Bilingual en="Complete Check-In" ar="إتمام الاستلام وبدء الفحص" inline subClassName="text-current" />
  )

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
            {/* The job names its customer rather than linking one, so a name
              * with no exact match on file is a real case — said here rather
              * than left as a row of dashes (BLK-013 pack U). */}
            {job && !customer ? (
              <EmptyState
                icon="UserSearch"
                title={t('Customer not in the register')}
                description={t('No customer record matches this job card, so contact details cannot be shown. Check-in can still go ahead.')}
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
                description={t('No vehicle record matches this job card, so plate, status and VIN cannot be shown. Check-in can still go ahead.')}
              />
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
                {/* The server refused the reading as a rollback (CC-04, audit
                  * H3): its own bilingual sentence sits on the field it named,
                  * and the recovery it describes — a supervisor's reason —
                  * opens right under it, the same path JobCardForm offers. */}
                {rollback ? (
                  <>
                    <span role="alert" className="flex items-start gap-1.5 text-xs font-semibold text-orange-ink">
                      <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
                      {stage.error}
                    </span>
                    <label htmlFor="odometer-override" className="mt-1 text-sm font-semibold text-heading">
                      {t('Supervisor override reason')}
                    </label>
                    <Input
                      id="odometer-override"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      aria-describedby="odometer-override-help"
                    />
                    <span id="odometer-override-help" className="text-xs text-muted">
                      {t('A supervisor must record why this reading is lower, then save again.')}
                    </span>
                  </>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-heading">{t('Fuel Level')}</span>
                <ChipGroup label={t('Fuel Level')}>
                  {FUEL_LEVELS.map((level) => (
                    <Chip
                      key={level}
                      label={t(level)}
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
                  {BELONGINGS.map((item) => (
                    <Chip
                      key={item}
                      multi
                      label={t(item)}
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
            disabled={!stage.job || !stage.mayAdvance || policyBlock !== null}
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
   *  row is simply never "waiting" and the list says so honestly. */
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
         *  form, so the button goes there rather than restating it. */}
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
