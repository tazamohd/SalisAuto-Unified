import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BackLink } from '@/components/ui/BackLink'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Panel, FieldGrid, ReadField } from '@/components/ui/FieldGrid'
import { Toggle } from '@/components/ui/Toggle'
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
/** The declined-job statuses still worth re-offering at the counter. A job
 *  already taken up (`approved_later`), refused for good or expired is not a
 *  suggestion any more. */
const OPEN_DECLINE_STATUSES = ['declined', 'follow_up_scheduled', 'contacted', 'reconsidering']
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

  const requirePhoto = policy.data?.requirePhoto === true
  const requireCondition = policy.data?.conditionLog === true
  const offersAddOns = policy.data?.addOnSuggestions === true
  /* Only a card opened from a booking can be a late arrival, which is exactly
   * what the server's rule says — so a walk-in is never asked to approve one. */
  const lateNeedsApproval =
    policy.data?.lateArrivalApproval === true && Boolean(stage.job?.appointmentId)

  /* CC-09: the add-on suggestions this garage offers at check-in are the work
   * this customer was already quoted and said no to — the garage's own
   * `declined_jobs` rows, searched by customer the same way the customer and
   * vehicle lookups above are, and narrowed to this vehicle below. Nothing is
   * suggested that was not quoted and refused, so there is no invented list of
   * "recommended" services anywhere in this screen. */
  const declined = useCollection(
    'declinedJobs',
    { q: stage.job?.cust ?? '', pageSize: MAX_PAGE_SIZE },
    { enabled: offersAddOns && Boolean(stage.job?.cust) },
  )

  const [odometer, setOdometer] = useState('')
  const [fuel, setFuel] = useState<string>('1/2')
  const [issues, setIssues] = useState('')
  const [belongings, setBelongings] = useState<readonly string[]>([])
  const [lateApproved, setLateApproved] = useState(false)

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
  const blockedByPhoto = (requirePhoto || requireCondition) && !hasWalkaroundPhoto

  /* This vehicle's own open declines. Matched exactly on the names the job
   * card carries, like the customer and vehicle above: the search is a
   * contains match, so another customer's rows can come back in it. */
  const addOns = offersAddOns
    ? (declined.data ?? []).filter(
        (row) =>
          row.customer === job?.cust &&
          row.vehicle === job?.veh &&
          OPEN_DECLINE_STATUSES.includes(row.status),
      )
    : []

  async function complete() {
    const noted = [
      odometer.trim() ? `odometer ${odometer.trim()}` : '',
      `fuel ${fuel}`,
      belongings.length ? `belongings: ${belongings.join(', ')}` : '',
      issues.trim(),
    ]
      .filter(Boolean)
      .join(' · ')
    await stage.advance('inspection', {
      reason: noted.slice(0, 500),
      then: '/workshop-inspection',
      lateArrivalApproved: lateApproved,
    })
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

          {offersAddOns ? (
            <Panel icon="Lightbulb" title={t('Add-On Suggestions')}>
              {addOns.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {addOns.map((row) => (
                    <li
                      key={row._id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-subtle p-3"
                    >
                      <span className="flex flex-col gap-0.5">
                        <span className="font-action text-[13px] font-medium text-heading">
                          {row.description}
                        </span>
                        <span className="text-[11px] text-muted">
                          {t('Declined earlier by this customer')}
                        </span>
                      </span>
                      <span dir="ltr" className="font-mono text-[13px] font-extrabold text-heading">
                        {row.value}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="Lightbulb"
                  title={t('Nothing to suggest for this vehicle')}
                  description={t('This workshop offers add-on suggestions at check-in. Nothing this customer declined earlier on this vehicle is still open, so there is nothing to re-offer.')}
                />
              )}
            </Panel>
          ) : null}

          {lateNeedsApproval ? (
            <Panel icon="Clock" title={t('Late Arrival')}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12px] text-muted">
                  {t('If this vehicle came in after its booked slot, this workshop requires an approval before check-in can complete. Only staff who may approve job cards can give one.')}
                </p>
                <Toggle
                  on={lateApproved}
                  label={t('Approve this late arrival')}
                  disabled={stageBusy(stage)}
                  onToggle={() => setLateApproved((prev) => !prev)}
                />
              </div>
            </Panel>
          ) : null}

          {blockedByPhoto ? (
            <p role="alert" className="font-action text-sm text-salis-orange-ink">
              {t('A check-in photo is required by this workshop before continuing.')}
            </p>
          ) : null}

          <Button
            size="lg"
            className="w-full"
            onClick={() => void complete()}
            disabled={stageBusy(stage) || blockedByPhoto}
          >
            <Icon name="Check" size={18} />
            {t(stageLabel(stage, 'Complete Check-In'))}
          </Button>
        </div>
      </div>
    </div>
  )
}
