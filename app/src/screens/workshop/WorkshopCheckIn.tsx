import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { WorkflowStepper, WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { checkInPolicyApi, RepositoryError } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { assignJob } from './api'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageSegments } from './stage-chrome'
import { railIndexFor } from './stages'
import { useJobStage, type JobStageValue } from './useJobStage'
import { WalkaroundPhotos, WALKAROUND } from './WalkaroundPhotos'

/** The gauge the board draws, which runs from empty to full.
 *
 *  Five positions, as `CheckIn.dc.html` has them. The board labels the ends
 *  `E` and `F`; those are the glyphs on a dial, not words, and a bare "E" on
 *  an Arabic page says nothing — so the ends read `Empty` and `Full`, both of
 *  which the dictionaries already carry. The fractions stay as they are in
 *  both scripts, which is what a gauge shows. */
const FUEL_LEVELS = ['Empty', '1/4', '1/2', '3/4', 'Full'] as const

/** What customers leave in a car, as the board lists it. The board's fifth is
 *  a warning triangle; this list is the one already on the screen and in the
 *  Arabic dictionaries, and which item is offered is a counter's checklist
 *  rather than a design decision. */
const BELONGINGS = ['Sunglasses', 'Phone charger', 'Documents', 'Spare key', 'GPS device'] as const

/** Stage 1 of the workshop loop — receive the vehicle and open the job card.
 *
 *  `CheckIn.dc.html` and `CheckIn.Mobile.dc.html` are two compositions: the
 *  desktop is a 1240px column with a two-column body, the phone is a navy
 *  sub-header over one scrolling column with the actions pinned beneath it.
 *
 *  Customer contact details are hidden from technicians, QC and suppliers
 *  (FIELD_RULES), so phone redacts rather than disappears: the receiver can
 *  still see the field exists and that someone else holds it.
 *
 *  **What the boards draw that the data cannot hold**, recorded in
 *  `project-control/design-port/WAVE-0.md` rather than invented:
 *
 *   - **Bay.** No column, as on the job-card detail board.
 *   - **A promised time.** There is no `promisedAt`. On this board it is an
 *     *input*, so shipping it would be a field that accepts a time and drops
 *     it — worse than leaving it out.
 *   - **"Save draft" / "Save".** Nothing persists a partial check-in; the only
 *     write is completing it.
 *   - **"Customer signed the arrival condition".** No check-in signature is
 *     stored anywhere — `deliverySignoff` is the handover at the other end of
 *     the flow.
 *   - **The six named photo tiles** (Front / Rear / Left / Right / Dash /
 *     Interior) and their "4 of 6 required" counter. `inspectionMedia` carries
 *     no angle, so a photo cannot say which one it is. The walkaround strip
 *     below is the real record, and the garage's own `requirePhoto` /
 *     `conditionLog` policy is still enforced against it.
 *   - **The visible-damage diagram** — a car top-view with positioned marks.
 *     Nothing stores diagram coordinates; `inspectionMedia.annotations` marks
 *     up a *photo*, which `InspectionEvidence` already draws inside the
 *     walkaround strip, so damage is recorded there instead.
 *   - **An editable plate.** The board makes it the one editable identity
 *     field; the plate belongs to the vehicle record and nothing here writes
 *     one, so it reads as the rest of the identity block does.
 *   - The phone board draws **no way to reach navigation**. One is added
 *     anyway — see `MobileLayout`.
 *
 *  **What completing it writes.** `odometerKm` and `complaint` are real
 *  columns, so they are PATCHed onto the card; fuel, belongings and accepted
 *  add-ons have no columns and continue to travel in the transition's audit
 *  reason, which is where this screen has always put them. Completing is
 *  `POST /jobs/:id/transition` to `inspection` — never a toast and a timeout,
 *  which is the shape §60 forbids. */
export function WorkshopCheckIn() {
  const { t } = usePreferences()
  const { fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const stage = useJobStage()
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

  /** The board's Assignment panel. `POST /jobs/:id/assign` sets the card's
   *  technician and files the offer the technician then answers, so this is a
   *  real write and not a local selection. */
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE, sort: 'name:asc' })
  const update = useUpdate('jobs')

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

  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState<string>('1/2')
  const [issues, setIssues] = useState('')
  const [belongings, setBelongings] = useState<readonly string[]>([])
  const [addOns, setAddOns] = useState<readonly string[]>([])
  const [techId, setTechId] = useState('')

  const assign = useMutation({
    mutationFn: (id: string) => assignJob(jobRef, id),
    onError: (cause) =>
      toast.show({
        title: t('Could not save'),
        description:
          cause instanceof RepositoryError
            ? cause.message
            : t('Something went wrong. Nothing was saved.'),
        error: true,
      }),
  })

  const isLoading = stage.loading || customers.isLoading || vehicles.isLoading
  const loadError = customers.error || vehicles.error
  const refetch = () => { void customers.refetch(); void vehicles.refetch() }
  if (isLoading) return <Loading label="Loading check-in..." />
  if (loadError) return <ErrorState description={loadError.message} onRetry={refetch} />

  const hideContact = fieldHidden('Customer contact details')
  const job = stage.job
  const customer = (customers.data ?? []).find((row) => row.name === job?.cust)
  const vehicle = (vehicles.data ?? []).find((row) => row.make === job?.veh && row.owner === job?.cust)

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

  async function complete() {
    /* The two the card has columns for are written to them. Everything the
     * board also collects — fuel, belongings, accepted add-ons — has no column
     * anywhere, so it stays in the transition's reason, which is the audit
     * note and the only place that can hold it today.
     *
     * `odometerKm` is a number on the contract's row and a digit string in the
     * field; a reading nobody typed must not become 0, so an empty field sends
     * nothing. The cast follows `JobCardForm`'s: the `jobs` collection is
     * typed off the design fixture's shape, which has neither key, while the
     * contract's `jobCardRow` and `jobCardUpdate` both carry them. */
    const reading = Number(odometer.replace(/[^\d]/g, ''))
    const patch: Record<string, unknown> = {}
    if (odometer.trim() && Number.isFinite(reading) && reading > 0) patch.odometerKm = reading
    if (issues.trim()) patch.complaint = issues.trim()
    if (job?._id && Object.keys(patch).length > 0) {
      try {
        await update.mutateAsync({
          id: job._id,
          patch: patch as unknown as Partial<RowOf<'jobs'>>,
        })
      } catch (cause) {
        toast.show({
          title: t('Could not save'),
          description:
            cause instanceof RepositoryError
              ? cause.message
              : t('Something went wrong. Nothing was saved.'),
          error: true,
        })
        return
      }
    }

    const noted = [
      `fuel ${fuel}`,
      belongings.length ? `belongings: ${belongings.join(', ')}` : '',
      addOns.length ? `add-ons accepted: ${addOns.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
    await stage.advance('inspection', { reason: noted.slice(0, 500), then: '/workshop-inspection' })
  }

  const parts: Parts = {
    stage,
    job,
    customer,
    vehicle,
    hideContact,
    odometer,
    setOdometer,
    fuel,
    setFuel,
    issues,
    setIssues,
    belongings,
    setBelongings,
    addOns,
    setAddOns,
    addOnPackages,
    offerAddOns,
    technicians: (technicians.data ?? []) as readonly RowOf<'technicians'>[],
    techId,
    pickTech: (id: string) => {
      setTechId(id)
      if (id) assign.mutate(id)
    },
    assigning: assign.isPending,
    policyBlock,
    complete,
  }

  if (isMobile) return <MobileLayout {...parts} />
  return <DesktopLayout {...parts} />
}

/* ----------------------------------------------------------------- desktop */

/** `CheckIn.dc.html`: the header strip, the title, the rail, then the arrival
 *  record on the left and the assignment beside it. */
function DesktopLayout(parts: Parts) {
  const { t, language } = usePreferences()
  const { stage, job, policyBlock, complete } = parts

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link to="/job-cards" className="text-muted no-underline hover:text-salis-blue">
            {t('Job cards')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" className="font-semibold text-heading">
            {t('Vehicle Check-In')}
          </span>
        </nav>
        <span className="flex-1" />
        {job ? (
          <span dir="ltr" className="font-mono text-label font-semibold text-muted">
            {job.id}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Vehicle Check-In')}</h1>
        {/* The board's subtitle is the moment the card was opened. It is the
            record's own stamp, not the clock: a check-in screen reopened
            tomorrow must not relabel yesterday's arrival as today's. */}
        {job?._createdAt ? (
          <span className="text-copy text-muted">
            {formatStamp(job._createdAt, language)}
          </span>
        ) : null}
      </div>

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <IdentityPanel {...parts} />
          <ConditionPanel {...parts} />
          <PhotosPanel {...parts} />
          <AddOnsPanel {...parts} />
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <AssignmentPanel {...parts} />
        </aside>
      </div>

      {/* The board's footer bar. Its "Save draft" is absent: nothing persists a
          partial check-in, so the button would do nothing. */}
      <Card className="flex flex-wrap items-center justify-end gap-3 p-4">
        {policyBlock ? (
          <p role="alert" className="m-0 me-auto font-action text-label text-salis-orange-ink">
            {policyBlock}
          </p>
        ) : null}
        <Button
          size="md"
          onClick={() => void complete()}
          disabled={stageBusy(stage) || policyBlock !== null}
        >
          <Icon name="Check" size={18} />
          {t(stageLabel(stage, 'Complete Check-In'))}
        </Button>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `CheckIn.Mobile.dc.html`: navy sub-header, the stage bar in a strip of its
 *  own, one scrolling column, the action pinned under it.
 *
 *  `/workshop-check-in` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main`. */
function MobileLayout(parts: Parts) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const { stage, job, policyBlock, complete } = parts
  const index = railIndexFor(job?.stage)

  return (
    <>
      <MobileSubHeader
        backTo="/job-cards"
        title={t('Vehicle Check-In')}
        subtitle={
          <>
            {job ? (
              <span dir="ltr" className="font-mono">
                {job.id}
              </span>
            ) : null}
            {job ? ' · ' : ''}
            {t('Progress')} <span dir="ltr">{index + 1}</span>/
            <span dir="ltr">{WORKSHOP_STAGES.length}</span>
          </>
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws nothing here — unlike
                 `JobCardDetail.Mobile`, which draws a "More" this could be.
                 But `e2e/tablet.spec.ts` requires a visible button named
                 "Open menu" on every `data-shell="app"` route at a mobile
                 width, across 441 routes ratcheted at zero, and a stage screen
                 is one of those routes. So the control is added rather than the
                 gate changed: the artboards simply do not show how this screen
                 reaches navigation, and the shell's drawer is the answer the
                 rest of the app already uses. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      {/* The board's own strip for the bar: white, with a bottom hairline. */}
      <div className="flex-shrink-0 border-b border-border bg-card px-4 py-2.5 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageSegments index={index} />
      </div>

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageNotice stage={stage} />
        <IdentityPanel {...parts} />
        <ConditionPanel {...parts} />
        <PhotosPanel {...parts} />
        <AssignmentPanel {...parts} />
        <AddOnsPanel {...parts} />
        {policyBlock ? (
          <p role="alert" className="m-0 font-action text-label text-salis-orange-ink">
            {policyBlock}
          </p>
        ) : null}
      </div>

      <MobileActionBar
        primary={
          <Button
            size="lg"
            onClick={() => void complete()}
            disabled={stageBusy(stage) || policyBlock !== null}
          >
            <Icon name="Check" size={18} />
            {t(stageLabel(stage, 'Complete Check-In'))}
          </Button>
        }
      />
    </>
  )
}

/* ------------------------------------------------------------------ panels */

/** The board's "Vehicle & customer": what the record already knows, read back
 *  so the receiver can check it against the car in front of them.
 *
 *  Every field is read-only. The board styles the plate as the one editable
 *  one; the plate is the vehicle record's and nothing on this screen writes a
 *  vehicle, so an input here would accept a correction and lose it. */
function IdentityPanel({ job, customer, vehicle, hideContact }: Parts) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-4 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Vehicle & customer')}</h2>
      <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ReadRow label={t('Plate')} value={vehicle?.plate} code />
        <ReadRow label="VIN" value={vehicle?.vin} code />
        <ReadRow label={t('Vehicle')} value={job?.veh} />
        <ReadRow
          label={t('Customer')}
          value={
            hideContact
              ? job?.cust
              : [job?.cust, customer?.phone].filter(Boolean).join(' · ') || job?.cust
          }
          hint={hideContact ? t('Hidden for your role') : undefined}
        />
      </dl>

      {vehicle ? (
        <p className="m-0 flex items-center gap-1.5 text-caption text-salis-blue-ink">
          <Icon name="Check" size={14} />
          {t('Auto-filled from vehicle history')}
        </p>
      ) : null}

      {/* The job names its customer and vehicle rather than linking them, so a
          name with no exact match on file is a real case — said here rather
          than left as a row of dashes (BLK-013 pack U). */}
      {job && !vehicle ? (
        <EmptyState
          icon="Car"
          title={t('Vehicle not in the register')}
          description={t('No vehicle record matches this job card, so plate, status and VIN cannot be shown. Check-in can still go ahead.')}
        />
      ) : null}
      {job && !customer ? (
        <EmptyState
          icon="UserSearch"
          title={t('Customer not in the register')}
          description={t('No customer record matches this job card, so contact details cannot be shown. Check-in can still go ahead.')}
        />
      ) : null}
    </Card>
  )
}

/** The board's "Condition on arrival": the reading, the gauge, what the
 *  customer said, and what is in the car. */
function ConditionPanel({
  vehicle,
  odometer,
  setOdometer,
  fuel,
  setFuel,
  issues,
  setIssues,
  belongings,
  setBelongings,
}: Parts) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-4 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Condition on arrival')}</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="odometer" className="font-action text-label font-semibold text-heading">
            {t('Odometer Reading')}
          </label>
          <Input
            id="odometer"
            value={odometer}
            onChange={(event) => setOdometer(event.target.value)}
            dir="ltr"
            inputMode="numeric"
            aria-describedby={vehicle?.mileage ? 'odometer-hint' : undefined}
            className="h-input font-mono"
          />
          {/* The board's hint under the field. Only with a reading to compare
              against — the vehicle record's latest known mileage. */}
          {vehicle?.mileage ? (
            <span id="odometer-hint" className="text-caption text-muted">
              {t('Last recorded')} <span dir="ltr">{vehicle.mileage}</span>
            </span>
          ) : null}
        </div>

        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-0 p-0 font-action text-label font-semibold text-heading">
            {t('Fuel Level')}
          </legend>
          {/* A radiogroup, not the board's row of `aria-pressed` buttons: the
              gauge is one choice of five, which is what `role="radio"` says
              and what a screen reader can then navigate with arrows. */}
          <ChipGroup label={t('Fuel Level')} className="grid grid-cols-5 gap-1.5">
            {FUEL_LEVELS.map((level) => (
              <Chip
                key={level}
                label={t(level)}
                selected={fuel === level}
                onToggle={() => setFuel(level)}
              />
            ))}
          </ChipGroup>
        </fieldset>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="issues" className="font-action text-label font-semibold text-heading">
          {t('Reported Issues')}
        </label>
        <Textarea
          id="issues"
          rows={3}
          value={issues}
          onChange={(event) => setIssues(event.target.value)}
          placeholder={t('Describe reported issues...')}
        />
      </div>

      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-0 p-0 font-action text-label font-semibold text-heading">
          {t('Personal Belongings')}
        </legend>
        <ChipGroup label={t('Personal Belongings')} multi>
          {BELONGINGS.map((item) => (
            <Chip
              key={item}
              multi
              label={t(item)}
              selected={belongings.includes(item)}
              onToggle={() =>
                setBelongings((prev) =>
                  prev.includes(item) ? prev.filter((entry) => entry !== item) : [...prev, item]
                )
              }
            />
          ))}
        </ChipGroup>
      </fieldset>
    </Card>
  )
}

/** The board's "Photos", filled by the walkaround strip that exists.
 *
 *  Not the board's six named tiles: `inspectionMedia` carries no angle, so a
 *  photo cannot claim to be the dash rather than the interior, and a grid of
 *  six slots would be six promises the data cannot keep. The garage's own
 *  `requirePhoto` and `conditionLog` switches are still enforced — the notice
 *  that blocks completion names whichever is missing. */
function PhotosPanel({ job, stage }: Parts) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Photos')}</h2>
      <span className="font-action text-caption text-muted">{t('Exterior Condition')}</span>
      <WalkaroundPhotos jobRef={job?._id ?? job?.id ?? ''} disabled={stageBusy(stage)} />
    </Card>
  )
}

/** The board's "Assignment", minus the two fields with nowhere to go.
 *
 *  The technician is real: `POST /jobs/:id/assign` sets the card's technician
 *  and files the offer the technician answers, so choosing one here is a write
 *  and a later choice supersedes the earlier offer rather than duplicating it.
 *  Bay and promised time are not — no columns — and the board's
 *  customer-signed checkbox has no check-in signature to record. */
function AssignmentPanel({ technicians, techId, pickTech, assigning, stage }: Parts) {
  const { t } = usePreferences()
  /* A technician is addressed by the id the server knows. The collection is
   * typed off the design fixture, whose rows are `{name, specialty, jobs,
   * rating}` with no id of their own, so the id is the row's `_id` — present
   * on a live read and absent on a seeded demo row, which is why a row without
   * one is not offered rather than offered and refused. */
  const assignable = technicians.filter((tech) => Boolean(tech._id))

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Assignment')}</h2>
      {assignable.length === 0 ? (
        <EmptyState icon="Users" title={t('Nothing here yet')} />
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="technician" className="font-action text-label font-semibold text-heading">
            {t('Technician')}
          </label>
          <Select
            id="technician"
            size="md"
            className="h-input"
            value={techId}
            disabled={assigning || stageBusy(stage)}
            onChange={(event) => pickTech(event.target.value)}
          >
            <option value="">{t('Not assigned')}</option>
            {assignable.map((tech) => (
              <option key={tech._id} value={tech._id}>
                {tech.specialty ? `${tech.name} · ${tech.specialty}` : tech.name}
              </option>
            ))}
          </Select>
        </div>
      )}
    </Card>
  )
}

/** The shop's own packages, offered at the counter when the garage asked for
 *  them. Not on the board; kept because it is a real, policy-gated capability
 *  the screen already had. */
function AddOnsPanel({ offerAddOns, addOnPackages, addOns, setAddOns }: Parts) {
  const { t } = usePreferences()
  if (!offerAddOns) return null

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Add-On Suggestions')}</h2>
      {addOnPackages.length === 0 ? (
        <EmptyState
          icon="PackageSearch"
          title={t('No service packages on file')}
          description={t('This workshop asks the counter to offer add-ons at check-in, but no active package is priced yet. Create one under Canned Jobs.')}
        />
      ) : (
        <>
          <p className="m-0 text-caption text-muted">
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
        </>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ pieces */

/** One read-back field of the identity block. An absent value is an em dash,
 *  never a guess. */
function ReadRow({
  label,
  value,
  hint,
  code,
}: {
  label: string
  value?: string | null
  hint?: string
  code?: boolean
}) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-muted">{label}</dt>
      <dd
        dir={code ? 'ltr' : undefined}
        title={hint}
        className={cn(
          'm-0 mt-1 truncate font-semibold text-heading',
          code ? 'font-mono text-label' : 'text-label'
        )}
      >
        {value || '—'}
      </dd>
    </div>
  )
}

/** The arrival stamp under the title, in the reader's language. */
function formatStamp(value: string, language: 'en' | 'ar'): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

/* ------------------------------------------------------------------- types */

interface Parts {
  stage: JobStageValue
  job: JobStageValue['job']
  customer?: RowOf<'customers'>
  vehicle?: RowOf<'vehicles'>
  hideContact: boolean
  odometer: string
  setOdometer: (next: string) => void
  fuel: string
  setFuel: (next: string) => void
  issues: string
  setIssues: (next: string) => void
  belongings: readonly string[]
  setBelongings: (next: (prev: readonly string[]) => readonly string[]) => void
  addOns: readonly string[]
  setAddOns: (next: (prev: readonly string[]) => readonly string[]) => void
  addOnPackages: readonly RowOf<'cannedJobs'>[]
  offerAddOns: boolean
  technicians: readonly RowOf<'technicians'>[]
  techId: string
  pickTech: (id: string) => void
  assigning: boolean
  policyBlock: string | null
  complete: () => Promise<void>
}
