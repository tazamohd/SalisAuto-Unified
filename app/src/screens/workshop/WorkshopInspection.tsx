import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { isArrivalWalkaround, rules } from '@contract'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { WORKSHOP_STAGES, WorkflowStepper, type WorkshopStage } from '@/components/ui/WorkflowStepper'
import { useBiLabel } from '@/components/ui/BiLabel'
import type { InspectionResult } from '@/components/ui/TriStateControl'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, queryKeys, useCollection, useEntity, useUpdate, type RowOf } from '@/data/useCollection'
import type { InspectionMeasurement } from '@/data/repository'
import { ChosenJob } from './ChosenJob'
import { ComplaintPanel } from './ComplaintPanel'
import { StageGap } from './StageGap'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageTrail } from './StageFrame'
import { useJobStage } from './useJobStage'
import { useJobVehicle } from './jobLinks'
import { transitionFailureMessage } from './api'
import { createInspectionFinding, type InspectionSeverity, type InspectionVerdict } from './inspection-api'
import { INSPECTION_CATEGORIES, INSPECTION_POINT_COUNT } from './inspection-points'
import {
  CategoryCard,
  ChecksRecorded,
  EvidencePanel,
  InspectionLegend,
  OtherFindings,
  ResultCounts,
  ResultPanel,
  keyOf,
  outcomeOf,
  type ChecklistModel,
  type Finding,
  type MediaRow,
  type OutcomeCounts,
} from './inspection-parts'

const CHECKLIST_KEYS: ReadonlySet<string> = new Set(
  INSPECTION_CATEGORIES.flatMap((category) => category.items.map((item) => keyOf(category.label, item))),
)

/** The multi-point inspection (`Inspection{,.Mobile,.Tablet}.dc.html`).
 *
 *  Every result is saved as it is chosen, as a finding on the job card. The
 *  board's three results stand over the record's five severities; "needs
 *  repair" opens the three that mean it. */
export function WorkshopInspection() {
  return (
    <ChosenJob screen="inspection">
      <InspectionForJob />
    </ChosenJob>
  )
}

function InspectionForJob() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3): recording a finding, editing its severity and
   * notes, and attaching media are all `jobcards:e` on the server
   * (`routes/inspection.ts` — creation included; there is no `jobcards:c`
   * route here). Verdict and submit controls are hidden, not disabled, from a
   * role without the grant; `stage.mayAdvance` still carries the live-API
   * half of the check for roles that hold it. */
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const stage = useJobStage()
  const job = stage.job
  const cancelled = job?.st === 'cancelled'
  const mayInspect = can('jobcards', 'e') && !cancelled
  const jobRef = job?._id ?? job?.id ?? ''

  const { vehicle } = useJobVehicle(job)
  const plate = job?.plate ?? vehicle?.plate
  const roster = useEntity(
    'technicians',
    can('technicians', 'v') && !job?.assignedTechName ? (job?.assignedTechId ?? undefined) : undefined,
  )
  const technician = job?.assignedTechName ?? (roster.data as RowOf<'technicians'> | undefined)?.name

  /* The shell's phone app bar names the page, the step and the car; this
   * screen draws no header bar of its own. */
  const step = job ? WORKSHOP_STAGES.indexOf(stage.stageLabel as WorkshopStage) + 1 : 0
  const caption = [step > 0 ? `${step} ${t('of')} ${WORKSHOP_STAGES.length}` : null, plate].filter(Boolean).join(' · ')
  useMobileAppBar({ title: t('Multi-point inspection'), caption: caption || undefined })

  /* The whole card's findings: a page short of one would offer its check as
   * unanswered and record it twice. */
  const findingsQuery = useCollection('inspectionFindings', { filter: { jobCardId: jobRef }, pageSize: MAX_PAGE_SIZE })
  const findings = (findingsQuery.data ?? []) as readonly Finding[]
  const mediaQuery = useCollection('inspectionMedia', { filter: { jobCardId: jobRef }, pageSize: MAX_PAGE_SIZE })
  const media = (mediaQuery.data ?? []) as readonly MediaRow[]
  const updateFinding = useUpdate('inspectionFindings')

  /* A finding's writes go one at a time. Each PATCH carries the row's
   * `_version` from the cache, and only a settled save brings the new one in:
   * two overlapping saves (a reading blurred straight into the next field, a
   * note then a verdict) would send the same version and the second would come
   * back 409. Chaining per finding makes the later save start from the row the
   * earlier one returned. A failed save does not block the next. */
  const findingWrites = useRef(new Map<string, Promise<unknown>>())
  function patchFinding(id: string, patch: Partial<Finding>) {
    const previous = findingWrites.current.get(id) ?? Promise.resolve()
    const next = previous.catch(() => undefined).then(() => updateFinding.mutateAsync({ id, patch }))
    findingWrites.current.set(id, next)
    void next.finally(() => {
      if (findingWrites.current.get(id) === next) findingWrites.current.delete(id)
    }).catch(() => undefined)
    return next
  }

  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(new Set())

  const findingByKey = useMemo(() => new Map(findings.map((f) => [keyOf(f.category, f.item), f])), [findings])
  const mediaByFinding = useMemo(() => {
    const map = new Map<string, MediaRow[]>()
    for (const m of media) {
      const list = map.get(m.findingId) ?? []
      list.push(m)
      map.set(m.findingId, list)
    }
    return map
  }, [media])

  /* The check-in's photos hang on a finding of their own, marked `ok` because
   * the record needs a severity. Nobody inspected anything to get it, so it is
   * not a result. */
  const inspected = useMemo(() => findings.filter((f) => !isArrivalWalkaround(f)), [findings])
  const others = useMemo(() => inspected.filter((f) => !CHECKLIST_KEYS.has(keyOf(f.category, f.item))), [inspected])
  const counts = useMemo(() => {
    const tally: OutcomeCounts = { ok: 0, monitor: 0, repair: 0 }
    for (const f of inspected) {
      const outcome = outcomeOf(f.severity)
      if (outcome) tally[outcome] += 1
    }
    return tally
  }, [inspected])
  const checked = [...CHECKLIST_KEYS].filter((key) => findingByKey.has(key)).length
  const total = INSPECTION_POINT_COUNT

  function markPending(key: string, on: boolean) {
    setPendingKeys((prev) => {
      if (prev.has(key) === on) return prev
      const next = new Set(prev)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function setVerdict(category: string, item: string, result: InspectionResult, severity?: InspectionSeverity) {
    const existing = findingByKey.get(keyOf(category, item))
    /* Pressing "Needs repair" on a point already marked urgent or unsafe is
     * not a request to lower it. */
    if (existing && !severity && outcomeOf(existing.severity) === result) return
    void saveVerdict(category, item, severity ?? (result === 'repair' ? 'attention' : result))
  }

  async function saveVerdict(category: string, item: string, severity: InspectionVerdict) {
    const key = keyOf(category, item)
    const existing = findingByKey.get(key)
    markPending(key, true)
    try {
      if (existing?._id) {
        await patchFinding(existing._id, { severity })
      } else {
        await createInspectionFinding(jobRef, { category, item, severity })
        await client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      }
    } catch (cause) {
      toast.show({
        title: t('Could not save'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      markPending(key, false)
    }
  }

  /* FIX-008: a point's measured readings, replaced as a whole list. */
  async function saveReadings(finding: Finding, measurements: InspectionMeasurement[]) {
    if (!finding._id) return
    try {
      await patchFinding(finding._id, { measurements })
    } catch (cause) {
      toast.show({
        title: t('Could not save the reading'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    }
  }

  async function saveNotes(finding: Finding, patch: { internalNote?: string; customerNote?: string }) {
    if (!finding._id) return
    try {
      await patchFinding(finding._id, patch)
    } catch (cause) {
      toast.show({
        title: t('Could not save notes'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    }
  }

  async function submit() {
    // An inspection that recorded nothing is worse than none — the estimate
    // would be built on it.
    if (checked < total) {
      toast.show({
        title: t('Incomplete inspection'),
        description: `${checked}/${total} ${t('checks recorded')}`,
        error: true,
      })
      return
    }
    await stage.advance('estimate', {
      reason: `inspection ${checked}/${total}, ${counts.repair} repair, ${counts.monitor} monitor`,
      then: '/workshop-estimate',
    })
  }

  const model: ChecklistModel = {
    findingByKey,
    mediaByFinding,
    pendingKeys,
    mayInspect,
    /* Not before the card and its saved findings have loaded: a verdict needs
     * the card's id to be saved against, and the saved finding to update
     * rather than duplicate. */
    locked: !stage.mayAdvance || !jobRef || findingsQuery.isLoading,
    onVerdict: (category, item, result, severity) => setVerdict(category, item, result, severity),
    onNotApplicable: (category, item) => void saveVerdict(category, item, 'na'),
    onSaveNotes: (finding, patch) => void saveNotes(finding, patch),
    onSaveReadings: (finding, measurements) => void saveReadings(finding, measurements),
  }

  const pageName = useBiLabel('Multi-point inspection')
  const resultName = useBiLabel('Result')

  const vehicleLine = job ? (
    <span className="flex flex-wrap items-center gap-2 text-sm text-body">
      <span dir="auto">{job.veh}</span>
      {plate ? <PlateTag plate={plate} /> : null}
    </span>
  ) : null

  const checklist = (
    <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,360px),1fr))] items-start gap-4 tablet:grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] max-sm:gap-3">
      {INSPECTION_CATEGORIES.map((category) => (
        <CategoryCard key={category.label} category={category} model={model} />
      ))}
      <OtherFindings findings={others} />
    </div>
  )

  const evidence = (
    <EvidencePanel
      media={media}
      findings={findings}
      loading={mediaQuery.isLoading}
      error={mediaQuery.error as Error | null}
      onRetry={() => void mediaQuery.refetch()}
    />
  )

  /* Only once the findings have loaded: before that every point looks missing. */
  const gap =
    job?.stage === 'inspection' && !cancelled && findingsQuery.data && !findingsQuery.isError ? (
      <StageGap
        stage={stage}
        to="estimate"
        missing={rules.missingInspectionPoints(findings)}
        options={{ then: '/workshop-estimate' }}
      />
    ) : null

  const buildEstimate = mayInspect ? (
    <Button
      variant="primary"
      size="lg"
      className={isMobile ? 'flex-1' : 'w-full tablet:min-h-16'}
      onClick={() => void submit()}
      disabled={stageBusy(stage)}
    >
      <Icon name="FileText" size={18} />
      {t(stageLabel(stage, 'Build estimate'))}
    </Button>
  ) : null

  return (
    <div className="flex max-w-[1240px] flex-col gap-6 max-sm:gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-sm:block">
        <StageTrail stage="Inspection" title="Inspection" job={job} />
        {isMobile ? null : vehicleLine}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          title={pageName.primary}
          subtitle={
            <>
              <span lang={pageName.otherLang}>{pageName.secondary}</span>
              {technician ? (
                <>
                  {' · '}
                  {t('Technician')}: <span dir="auto">{technician}</span>
                </>
              ) : null}
            </>
          }
          compact={isMobile}
        />
        {isMobile ? vehicleLine : null}
        <InspectionLegend />
      </div>

      {/* On a phone the stage bar above stands in for the rail, and the counts
        * lead because the aside is below the whole checklist. */}
      {isMobile ? (
        <Card role="group" aria-label={resultName.primary} className="flex flex-col gap-2 p-3">
          <ResultCounts counts={counts} compact />
          <ChecksRecorded checked={checked} total={total} />
        </Card>
      ) : (
        <WorkflowStepper current={job?.stage ? stage.stageLabel : 'Inspection'} />
      )}

      <StageNotice stage={stage} />

      {job ? <ComplaintPanel complaint={job.complaint} reportedIssues={job.reportedIssues} /> : null}

      {/* The saved-findings read's states (BLK-013 pack U): a failure offers
        * the retry, and a job nobody has inspected yet says so rather than
        * presenting an unticked checklist as a result. */}
      {findingsQuery.isError ? (
        <ErrorState
          title={t("Couldn't load saved findings for this job — new ones will still save.")}
          description={findingsQuery.error?.message}
          onRetry={() => void findingsQuery.refetch()}
        />
      ) : findingsQuery.isLoading ? (
        <Loading inline label={t('Loading saved findings...')} />
      ) : job && inspected.length === 0 ? (
        /* The read answered with nothing saved for this job — a fresh
         * inspection, not a failed one. The checklist below is where the
         * first finding is recorded. */
        <EmptyState
          icon="SearchCheck"
          title="No findings recorded yet"
          description="Mark each check below. A result is saved as soon as you choose it."
        />
      ) : null}

      {isMobile ? (
        <>
          {checklist}
          {evidence}
          {gap}
          {buildEstimate ? <BottomActionBar>{buildEstimate}</BottomActionBar> : null}
        </>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-[999_1_560px]">{checklist}</div>
          <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
            <ResultPanel counts={counts} checked={checked} total={total} findingByKey={findingByKey} />
            {evidence}
            {gap}
            {buildEstimate}
          </aside>
        </div>
      )}
    </div>
  )
}
