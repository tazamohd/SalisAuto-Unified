import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/FieldGrid'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { BiLabel, biLabelBoth, useBiLabel } from '@/components/ui/BiLabel'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageTrail } from './StageFrame'
import { useJobStage } from './useJobStage'
import { transitionFailureMessage } from './api'
import { createInspectionFinding, type InspectionSeverity } from './inspection-api'
import { InspectionEvidence } from './InspectionEvidence'
import {
  INSPECTION_CATEGORIES,
  READINGS_FOR_ITEM,
  RELEASED_REVIEW_STATUSES,
  type InspectionReadingKey,
} from './inspection-points'
import { ReadingFields, ReadingSummary } from './InspectionReadings'
import type { InspectionMeasurement } from '@/data/repository'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

type Verdict = 'pass' | 'fail' | 'na'
type Finding = RowOf<'inspectionFindings'>
type MediaRow = RowOf<'inspectionMedia'>

const FAIL_SEVERITIES: readonly { value: InspectionSeverity; label: string }[] = [
  { value: 'monitor', label: 'Monitor' },
  { value: 'attention', label: 'Attention' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'unsafe', label: 'Unsafe' },
]

function keyOf(category: string, item: string): string {
  return `${category}-${item}`
}

/** `ok` reads as Pass, anything else on the ladder reads as Fail — `na` has no
 *  place on the severity ladder at all (Sprint 2, P0 names exactly five
 *  values: ok/monitor/attention/urgent/unsafe) and is never persisted as a
 *  finding; it is a local "nothing to report here" mark that clears if the
 *  page reloads, which is the honest behaviour for a state the server has no
 *  record of. */
function verdictOf(severity: InspectionSeverity): Verdict {
  return severity === 'ok' ? 'pass' : 'fail'
}

/** What a finding means for the car, as the canvas's inspection board reports
 *  it: sound, worth watching, or needing work.
 *
 *  This is a third reading of the same five severities, not a replacement for
 *  either of the other two. `verdictOf` answers the question the buttons ask
 *  ("did this pass?") and lumps `monitor` in with the failures; the board asks
 *  the question the estimate asks, where a pad with life left in it is not a
 *  repair. Both are true of a `monitor` finding, and a technician reading
 *  "2 need repair" before pressing Build estimate wants this one. */
type Outcome = 'ok' | 'monitor' | 'repair'

function outcomeOf(severity: InspectionSeverity): Outcome {
  if (severity === 'ok') return 'ok'
  return severity === 'monitor' ? 'monitor' : 'repair'
}

/** The three counts, in the board's order, with the label each one carries.
 *  `OK`, `Monitor` and `Needs repair` are all already in the dictionary — the
 *  board's own wording, which is why it is used verbatim. */
const OUTCOMES: readonly { key: Outcome; label: string; tone: string }[] = [
  { key: 'ok', label: 'OK', tone: 'bg-tint-blue text-salis-blue' },
  { key: 'monitor', label: 'Monitor', tone: 'bg-tint-neutral text-body' },
  { key: 'repair', label: 'Needs repair', tone: 'bg-chip-orange text-chip-orange-ink' },
]

/** The same three, worst first — a system with one pad to replace and two
 *  things to watch is reported as the repair. */
const CATEGORY_OUTCOME = [...OUTCOMES].reverse()

export function WorkshopInspection() {
  const { t, rtl, ar } = usePreferences()
  /* The shell's phone app bar names the page; this screen draws no header of
   * its own above the page's `h1`. */
  useMobileAppBar({ title: t('Vehicle Inspection') })
  /* Action-level RBAC (S3-3): recording a finding, editing its severity and
   * notes, and attaching media are all `jobcards:e` on the server
   * (`routes/inspection.ts` — creation included; there is no `jobcards:c`
   * route here). Verdict and submit controls are hidden, not disabled, from a
   * role without the grant; `stage.mayAdvance` still carries the live-API
   * half of the check for roles that hold it. */
  const { can } = useSession()
  const mayInspect = can('jobcards', 'e')
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const stage = useJobStage()
  const jobRef = stage.job?._id ?? stage.job?.id ?? ''

  const findingsQuery = useCollection('inspectionFindings', { filter: { jobCardId: jobRef } })
  const findings = (findingsQuery.data ?? []) as readonly Finding[]
  const mediaQuery = useCollection('inspectionMedia', { filter: { jobCardId: jobRef } })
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

  const [naKeys, setNaKeys] = useState<Set<string>>(new Set())
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set())
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())

  const findingByKey = useMemo(() => {
    const map = new Map<string, Finding>()
    for (const f of findings) map.set(keyOf(f.category, f.item), f)
    return map
  }, [findings])

  const mediaByFinding = useMemo(() => {
    const map = new Map<string, MediaRow[]>()
    for (const m of media) {
      const list = map.get(m.findingId) ?? []
      list.push(m)
      map.set(m.findingId, list)
    }
    return map
  }, [media])

  const { checked, total } = useMemo(() => {
    const all = INSPECTION_CATEGORIES.flatMap((category) => category.items.map((item) => keyOf(category.label, item)))
    const done = all.filter((key) => findingByKey.has(key) || naKeys.has(key)).length
    return { checked: done, total: all.length }
  }, [findingByKey, naKeys])

  const failures = useMemo(
    () => findings.filter((f) => verdictOf(f.severity) === 'fail').length,
    [findings]
  )

  /* The board's result panel, from the findings themselves. Nothing here is a
   * fixture: a category with no findings yet contributes nothing to any of the
   * three counts, which is why they do not add up to `total` until the
   * checklist does. */
  const tally = useMemo(() => {
    const counts: Record<Outcome, number> = { ok: 0, monitor: 0, repair: 0 }
    for (const f of findings) counts[outcomeOf(f.severity)] += 1
    return counts
  }, [findings])

  async function setVerdict(category: string, item: string, verdict: Verdict, severity?: InspectionSeverity) {
    const key = keyOf(category, item)

    if (verdict === 'na') {
      setNaKeys((prev) => new Set(prev).add(key))
      return
    }
    setNaKeys((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })

    const resolvedSeverity: InspectionSeverity = verdict === 'pass' ? 'ok' : (severity ?? 'attention')
    const existing = findingByKey.get(key)
    setPendingKeys((prev) => new Set(prev).add(key))
    try {
      if (existing?._id) {
        await patchFinding(existing._id, { severity: resolvedSeverity })
      } else {
        await createInspectionFinding(jobRef, { category, item, severity: resolvedSeverity })
        await client.invalidateQueries({ queryKey: queryKeys.all('inspectionFindings') })
      }
    } catch (cause) {
      toast.show({
        title: t('Could not save'),
        description: transitionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
        error: true,
      })
    } finally {
      setPendingKeys((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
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

  function toggleExpanded(key: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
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
      reason: `inspection ${checked}/${total}, ${failures} fail`,
      then: '/workshop-estimate',
    })
  }

  const findingsUnavailable = findingsQuery.isError
  const pageName = useBiLabel('Vehicle Inspection')
  const resultName = useBiLabel('Result')

  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <StageTrail stage="Inspection" title="Vehicle Inspection" job={stage.job} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          icon="SearchCheck"
          title={pageName.both}
          subtitle={<span dir="ltr">{stage.job ? `${stage.job.id} · ${stage.job.veh}` : '—'}</span>}
          compact={isMobile}
        />
        <div className="flex flex-col items-end gap-2">
          {/* The board's legend beside the title: the three readings the
            * result panel counts, a disc in each one's own tint and the
            * reading in words — the disc is decoration, the word is the key. */}
          <ul className="m-0 flex list-none flex-wrap items-center gap-3 p-0">
            {OUTCOMES.map((outcome) => (
              <li key={outcome.key} className="flex items-center gap-1.5 text-xs text-body">
                <span aria-hidden="true" className={cn('h-2.5 w-2.5 rounded-full', outcome.tone)} />
                <BiLabel label={outcome.label} size="sm" />
              </li>
            ))}
          </ul>
          <span className="font-mono text-[13px] text-muted">
            {checked}/{total} {t('checks recorded')}
          </span>
        </div>
      </div>

      {/* On a phone the stage bar above stands in for the rail. */}
      {isMobile ? null : <WorkflowStepper current={stage.stageLabel} />}

      {/* What the inspection has found so far — the board's result panel. Three
        * readings rather than one "fail" count, because a pad worth watching
        * and a pad worth replacing are different answers to the estimate. */}
      <div
        role="group"
        aria-label={resultName.both}
        className="grid grid-cols-3 gap-2 text-center"
      >
        {OUTCOMES.map((outcome) => (
          <div key={outcome.key} className={cn('rounded-md px-2 py-3', outcome.tone)}>
            <span dir="ltr" className="block font-mono text-2xl font-semibold">
              {tally[outcome.key]}
            </span>
            <BiLabel label={outcome.label} size="sm" />
          </div>
        ))}
      </div>

      <StageNotice stage={stage} />

      {/* The saved-findings read's states (BLK-013 pack U): a failure offers
        * the retry, and a job nobody has inspected yet says so rather than
        * presenting an unticked checklist as a result. */}
      {findingsUnavailable ? (
        <ErrorState
          title={t("Couldn't load saved findings for this job — new ones will still save.")}
          description={findingsQuery.error?.message}
          onRetry={() => void findingsQuery.refetch()}
        />
      ) : findingsQuery.isLoading ? (
        <Loading inline label={t('Loading saved findings...')} />
      ) : stage.job && findings.length === 0 ? (
        /* The read answered with nothing saved for this job — a fresh
         * inspection, not a failed one. The checklist below is where the
         * first finding is recorded. */
        <EmptyState
          icon="SearchCheck"
          title="No findings recorded yet"
          description="Mark each check below. A Pass or Fail is saved as soon as you choose it."
        />
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {INSPECTION_CATEGORIES.map((category) => {
          const done = category.items.filter((item) => {
            const key = keyOf(category.label, item)
            return findingByKey.has(key) || naKeys.has(key)
          }).length
          /* The board labels each system with what it found, not only with how
           * much of it has been ticked. The fraction stays — it answers "am I
           * finished here" — and the chip answers "what did I find", which is
           * the question the next screen asks. Absent until there is something
           * to report. */
          const worst = CATEGORY_OUTCOME.find((outcome) =>
            category.items.some((item) => {
              const finding = findingByKey.get(keyOf(category.label, item))
              return finding ? outcomeOf(finding.severity) === outcome.key : false
            })
          )
          return (
            <Panel
              key={category.label}
              icon={category.icon}
              title={biLabelBoth(category.label, rtl, ar)}
              action={
                <span className="flex items-center gap-2">
                  {worst ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-action text-[10px] font-semibold',
                        worst.tone
                      )}
                    >
                      <span dir="ltr" className="font-mono">
                        {category.items.filter((item) => {
                          const finding = findingByKey.get(keyOf(category.label, item))
                          return finding ? outcomeOf(finding.severity) === worst.key : false
                        }).length}
                      </span>
                      {t(worst.label)}
                    </span>
                  ) : null}
                  <span className="font-mono text-[11px] font-semibold text-muted">
                    {done}/{category.items.length}
                  </span>
                </span>
              }
            >
              <div className="flex flex-col">
                {category.items.map((item) => {
                  const key = keyOf(category.label, item)
                  const finding = findingByKey.get(key)
                  const verdict: Verdict | undefined = finding
                    ? verdictOf(finding.severity)
                    : naKeys.has(key)
                      ? 'na'
                      : undefined
                  const isFail = verdict === 'fail'
                  /* Not before the card and its saved findings have loaded: a
                   * verdict needs the card's id to be saved against, and the
                   * saved finding to update rather than duplicate. */
                  const busy = pendingKeys.has(key) || !stage.mayAdvance || !jobRef || findingsQuery.isLoading
                  const expanded = expandedKeys.has(key)
                  const evidenceMedia = finding?._id ? (mediaByFinding.get(finding._id) ?? []) : []
                  const readingKeys = READINGS_FOR_ITEM[item] ?? []

                  return (
                    <div key={item} className="border-b border-border py-2 last:border-b-0">
                      <div className="flex items-center gap-2.5">
                        <span className="flex flex-1 flex-col gap-0.5">
                          <span className="text-[13px] text-body">{t(item)}</span>
                          {finding && readingKeys.length > 0 ? (
                            <ReadingSummary keys={readingKeys} measurements={finding.measurements ?? []} />
                          ) : null}
                        </span>
                        {mayInspect ? (
                        <div
                          role="radiogroup"
                          aria-label={`${t(item)} — ${t(category.label)}`}
                          className="flex gap-1"
                        >
                          <VerdictButton
                            label={t('Pass')}
                            selected={verdict === 'pass'}
                            tone="pass"
                            disabled={busy}
                            onSelect={() => void setVerdict(category.label, item, 'pass')}
                          />
                          <VerdictButton
                            label={t('Fail')}
                            selected={isFail}
                            tone="fail"
                            disabled={busy}
                            onSelect={() => void setVerdict(category.label, item, 'fail')}
                          />
                          <VerdictButton
                            label={t('N/A')}
                            selected={verdict === 'na'}
                            tone="na"
                            disabled={busy}
                            onSelect={() => void setVerdict(category.label, item, 'na')}
                          />
                        </div>
                        ) : null}
                        {finding ? (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(key)}
                            aria-expanded={expanded}
                            aria-label={t('Notes and evidence')}
                            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded text-muted hover:text-salis-blue"
                          >
                            <Icon name={expanded ? 'ChevronUp' : 'ChevronDown'} size={14} />
                          </button>
                        ) : null}
                      </div>

                      {isFail && mayInspect ? (
                        <div className="flex flex-wrap gap-1 pt-1.5 ps-0">
                          {FAIL_SEVERITIES.map((s) => (
                            <button
                              key={s.value}
                              type="button"
                              disabled={busy}
                              onClick={() => void setVerdict(category.label, item, 'fail', s.value)}
                              className={cn(
                                'min-h-11 cursor-pointer whitespace-nowrap rounded-[4px] border-none px-2 font-action text-[10px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
                                finding?.severity === s.value
                                  ? SEVERITY_TONE[s.value]
                                  : 'bg-inset text-muted'
                              )}
                            >
                              {t(s.label)}
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {expanded && finding ? (
                        <FindingDetails
                          finding={finding}
                          media={evidenceMedia}
                          readingKeys={readingKeys}
                          disabled={!stage.mayAdvance || !mayInspect}
                          onSaveNotes={(patch) => void saveNotes(finding, patch)}
                          onSaveReadings={(measurements) => void saveReadings(finding, measurements)}
                        />
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </Panel>
          )
        })}
      </div>

      {mayInspect ? (
        <Button
          size="lg"
          className="w-full max-w-[400px] self-end"
          onClick={() => void submit()}
          disabled={stageBusy(stage)}
        >
          <Icon name="CheckCircle" size={18} />
          {t(stageLabel(stage, 'Submit Inspection'))}
        </Button>
      ) : null}
    </div>
  )
}

/** Pass is blue, fail is orange, N/A is slate — the palette has no red or
 *  green, so "fail" reads as the warning colour (README §7). */
const TONES: Record<'pass' | 'fail' | 'na', string> = {
  pass: 'bg-salis-blue/[.15] text-salis-blue',
  fail: 'bg-salis-orange/[.15] text-salis-orange-ink',
  na: 'bg-tint-neutral text-muted',
}

/* Brand permits blue and orange only (`check-tokens.mjs`) — severity escalates
 * through weight, not hue, same palette `DeclinedJobs.tsx` uses for its
 * identical ladder. */
const SEVERITY_TONE: Record<string, string> = {
  monitor: 'bg-tint-blue text-salis-blue',
  attention: 'bg-[rgba(249,115,22,.13)] text-salis-orange-ink',
  urgent: 'bg-[rgba(249,115,22,.22)] text-salis-orange-hover',
  unsafe: 'bg-[var(--warning)] text-[var(--warning-fg)]',
}

function VerdictButton({
  label,
  selected,
  tone,
  disabled,
  onSelect,
}: {
  label: string
  selected: boolean
  tone: 'pass' | 'fail' | 'na'
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'min-h-11 min-w-11 cursor-pointer whitespace-nowrap rounded-[4px] border-none px-2 font-action text-[11px] tablet:min-h-16 tablet:min-w-16 tablet:text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-60',
        selected ? TONES[tone] : 'bg-inset text-muted focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2'
      )}
    >
      {label}
    </button>
  )
}

/** Internal/customer notes and photo evidence for one finding — collapsed
 *  behind the chevron so the checklist reads as a checklist first. Notes save
 *  on blur, one field at a time, so a technician typing a long note is never
 *  fighting a request that fires on every keystroke. */
function FindingDetails({
  finding,
  media,
  readingKeys,
  disabled,
  onSaveNotes,
  onSaveReadings,
}: {
  finding: Finding
  media: readonly MediaRow[]
  readingKeys: readonly InspectionReadingKey[]
  disabled: boolean
  onSaveNotes: (patch: { internalNote?: string; customerNote?: string }) => void
  onSaveReadings: (measurements: InspectionMeasurement[]) => void
}) {
  const { t } = usePreferences()
  const [internalNote, setInternalNote] = useState(finding.internalNote ?? '')
  const [customerNote, setCustomerNote] = useState(finding.customerNote ?? '')

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-lg bg-inset p-3">
      {readingKeys.length > 0 ? (
        <ReadingFields
          keys={readingKeys}
          measurements={finding.measurements ?? []}
          /* Released to the customer: the readings are fixed with the
           * severity they support (the server refuses the PATCH with 409). */
          disabled={disabled || RELEASED_REVIEW_STATUSES.has(finding.reviewStatus)}
          onSave={onSaveReadings}
        />
      ) : null}
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold text-muted">{t('Internal note (shop only)')}</span>
        <textarea
          value={internalNote}
          disabled={disabled}
          onChange={(e) => setInternalNote(e.target.value)}
          onBlur={() => {
            if (internalNote !== (finding.internalNote ?? '')) onSaveNotes({ internalNote })
          }}
          rows={2}
          className="rounded-md border border-border bg-card p-2 text-[12px] text-body disabled:opacity-60"
          placeholder={t('Not shown to the customer')}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold text-muted">{t('Customer note')}</span>
        <textarea
          value={customerNote}
          disabled={disabled}
          onChange={(e) => setCustomerNote(e.target.value)}
          onBlur={() => {
            if (customerNote !== (finding.customerNote ?? '')) onSaveNotes({ customerNote })
          }}
          rows={2}
          className="rounded-md border border-border bg-card p-2 text-[12px] text-body disabled:opacity-60"
          placeholder={t('Shown on the customer health-check report')}
        />
      </label>
      {finding._id ? (
        <InspectionEvidence findingId={finding._id} media={media} disabled={disabled} />
      ) : null}
    </div>
  )
}
