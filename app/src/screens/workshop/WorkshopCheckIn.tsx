import { useState } from 'react'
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
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { checkInPolicyApi } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { useJobStage } from './useJobStage'
import { WalkaroundPhotos, WALKAROUND } from './WalkaroundPhotos'

const FUEL_LEVELS = ['1/4', '1/2', '3/4', 'Full'] as const
const BELONGINGS = ['Sunglasses', 'Phone charger', 'Documents', 'Spare key', 'GPS device'] as const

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
  const isMobile = useIsMobile()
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

  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState<string>('1/2')
  const [issues, setIssues] = useState('')
  const [belongings, setBelongings] = useState<readonly string[]>([])
  const [addOns, setAddOns] = useState<readonly string[]>([])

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
    const noted = [
      odometer.trim() ? `odometer ${odometer.trim()}` : '',
      `fuel ${fuel}`,
      belongings.length ? `belongings: ${belongings.join(', ')}` : '',
      addOns.length ? `add-ons accepted: ${addOns.join(', ')}` : '',
      issues.trim(),
    ]
      .filter(Boolean)
      .join(' · ')
    await stage.advance('inspection', { reason: noted.slice(0, 500), then: '/workshop-inspection' })
  }


  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <BackLink to="/job-cards" label="Back to Job Cards" />

      <PageHeader
        icon="ClipboardCheck"
        title={t('Vehicle Check-In')}
        subtitle={<span dir="ltr">{job ? `${job.id} · ${job.cust}` : '—'}</span>}
        compact={isMobile}
      />

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel icon="User" title={t('Customer Information')}>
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

          <Panel icon="Car" title={t('Vehicle Information')}>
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
          <Panel icon="ClipboardList" title={t('Check-In Details')}>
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
                  />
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
            <Panel icon="Sparkles" title={t('Add-On Suggestions')}>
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

          {policyBlock ? (
            <p role="alert" className="font-action text-sm text-salis-orange-ink">
              {policyBlock}
            </p>
          ) : null}

          <Button
            size="lg"
            className="w-full"
            onClick={() => void complete()}
            disabled={stageBusy(stage) || policyBlock !== null}
          >
            <Icon name="Check" size={18} />
            {t(stageLabel(stage, 'Complete Check-In'))}
          </Button>
        </div>
      </div>
    </div>
  )
}
