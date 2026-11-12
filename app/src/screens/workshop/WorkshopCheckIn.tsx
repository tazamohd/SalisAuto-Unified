import { useQuery } from '@tanstack/react-query'
import { BackLink } from '@/components/ui/BackLink'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Panel, FieldGrid, ReadField } from '@/components/ui/FieldGrid'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useBiLabel } from '@/components/ui/BiLabel'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { checkInPolicyApi } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageRail } from './StageFrame'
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

  /* Every heading on the canvas's boards carries both languages — "المركبة
   * والعميل · Vehicle & customer". `PageHeader` and `Panel` take a `string`
   * title, not a node, so the joined form is what goes in; it is the same
   * string the boards set. Hooks, so they sit above the early returns. */
  const pageName = useBiLabel('Vehicle Check-In')
  const customerPanel = useBiLabel('Customer Information')
  const vehiclePanel = useBiLabel('Vehicle Information')
  const detailsPanel = useBiLabel('Check-In Details')
  const addOnPanel = useBiLabel('Add-On Suggestions')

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

  async function complete() {
    const noted = [
      odometer.trim() ? `odometer ${odometer.trim()}` : '',
      `fuel ${fuel}`,
      belongings.length ? `belongings: ${belongings.join(', ')}` : '',
      addOns.length ? `add-ons accepted: ${addOns.join(', ')}` : '',
      issues.trim(),
    ]
      .filter(Boolean)
      .join(' · ')
    if (await stage.advance('inspection', { reason: noted.slice(0, 500), then: '/workshop-inspection' })) clear()
  }


  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <BackLink to="/job-cards" label="Back to Job Cards" />

      <PageHeader
        icon="ClipboardCheck"
        title={pageName.both}
        subtitle={<span dir="ltr">{job ? `${job.id} · ${job.cust}` : '—'}</span>}
      />

      <StageRail job={job} current={stage.stageLabel} />

      <StageNotice stage={stage} />
      {saved ? <p role="status" className="m-0 text-xs text-muted">{t('Draft saved')}</p> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel icon="User" title={customerPanel.both}>
            <FieldGrid>
              <ReadField label={t('Name')} value={job?.cust ?? '—'} emphasis />
              <ReadField
                label={t('Phone')}
                value={customer?.phone ?? '—'}
                code
                emphasis
                redacted={hideContact}
              />
              <ReadField
                label={t('Email')}
                value={customer?.email ?? '—'}
                redacted={hideContact}
              />
              <ReadField label={t('Total Visits')} value={customer?.vehicles ?? '—'} />
            </FieldGrid>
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
          </Panel>

          <Panel icon="Car" title={vehiclePanel.both}>
            <FieldGrid>
              <ReadField label={t('Make & Model')} value={job?.veh ?? '—'} emphasis />
              <ReadField label={t('Plate')} value={vehicle?.plate ?? '—'} code emphasis />
              <ReadField label={t('Status')} value={t(vehicle?.status ?? '—')} />
              <ReadField
                label="VIN"
                value={vehicle?.vin ?? '—'}
                code
              />
            </FieldGrid>
            {job && !vehicle ? (
              <EmptyState
                icon="Car"
                title={t('Vehicle not in the register')}
                description={t('No vehicle record matches this job card, so plate, status and VIN cannot be shown. Check-in can still go ahead.')}
              />
            ) : null}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel icon="ClipboardList" title={detailsPanel.both}>
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="odometer"
                    className="font-action text-[11px] font-medium text-heading"
                  >
                    {t('Odometer Reading')}
                  </label>
                  <Input
                    id="odometer"
                    value={odometer}
                    onChange={(e) => setOdometer(e.target.value)}
                    dir="ltr"
                    inputMode="numeric"
                    inputSize="sm"
                    className="font-mono"
                    aria-describedby={lastReading ? 'odometer-hint' : undefined}
                  />
                  {/* The board puts the previous reading under the field — a
                    * receiver typing 4,821 for a vehicle last seen at 41,980
                    * has dropped a digit, and this is where that shows. From
                    * the vehicle's own record; absent when there is none, not
                    * a zero. */}
                  {lastReading ? (
                    <span id="odometer-hint" className="text-[11px] text-muted">
                      {t('Last reading')}{' '}
                      <span dir="ltr" className="font-mono">
                        {lastReading}
                      </span>
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-action text-[11px] font-medium text-heading">
                    {t('Fuel Level')}
                  </span>
                  <ChipGroup label={t('Fuel Level')} className="h-10">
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
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="issues"
                  className="font-action text-[11px] font-medium text-heading"
                >
                  {t('Reported Issues')}
                </label>
                <Textarea
                  id="issues"
                  rows={3}
                  value={issues}
                  onChange={(e) => setIssues(e.target.value)}
                  placeholder={t('Describe reported issues...')}
                  className="text-[13px]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="font-action text-[11px] font-medium text-heading">
                  {t('Personal Belongings')}
                </span>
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

              <div className="flex flex-col gap-1">
                <span className="font-action text-[11px] font-medium text-heading">
                  {t('Exterior Condition')}
                </span>
                <WalkaroundPhotos jobRef={job?._id ?? job?.id ?? ''} disabled={stageBusy(stage)} />
              </div>
            </div>
          </Panel>

          {offerAddOns ? (
            <Panel icon="Sparkles" title={addOnPanel.both}>
              {addOnPackages.length === 0 ? (
                <EmptyState
                  icon="PackageSearch"
                  title={t('No service packages on file')}
                  description={t('This workshop asks the counter to offer add-ons at check-in, but no active package is priced yet. Create one under Canned Jobs.')}
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="text-[12px] text-muted">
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
            </Panel>
          ) : null}

          {/* The board states an unmet requirement as a filled orange notice
            * with a warning glyph, not a line of coloured text — it sits
            * directly above the button it is blocking, and `chip-orange`
            * carries its own ink so it holds contrast in both themes. */}
          {policyBlock ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md bg-chip-orange px-3 py-2.5 text-[13px] font-semibold text-chip-orange-ink"
            >
              <Icon name="AlertTriangle" size={16} className="mt-px flex-shrink-0" />
              {policyBlock}
            </p>
          ) : null}

          {/* The boards close every stage screen with its actions in a bar of
            * their own, the primary at the end. "Save draft" sits beside it on
            * the board; it is not here, because the draft store this screen
            * would write to has not landed yet. */}
          <div className="flex justify-end rounded-lg border border-border bg-card p-4">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => void complete()}
              disabled={stageBusy(stage) || policyBlock !== null}
            >
              <Icon name="Check" size={18} />
              {t(stageLabel(stage, 'Complete Check-In'))}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
