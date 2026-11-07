import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { StatusChip } from '@/components/ui/StatusChip'
import { TriStateControl, type InspectionResult } from '@/components/ui/TriStateControl'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy } from './StageNotice'
import { ItemsLeftBadge, StageActions, StageHeader, useIsWorkshopTablet } from './StageFrame'
import { useJobStage } from './useJobStage'
import { transitionFailureMessage } from './api'
import { createInspectionFinding, type InspectionSeverity } from './inspection-api'
import { InspectionEvidence } from './InspectionEvidence'

type Verdict = 'pass' | 'fail' | 'na'
type Finding = RowOf<'inspectionFindings'>
type MediaRow = RowOf<'inspectionMedia'>

/** Multi-point inspection checklist across six vehicle systems.
 *
 *  Findings feed the estimate, so this is where a repair's scope is decided. */
const CATEGORIES = [
  {
    icon: 'Cog',
    label: 'Engine & Transmission',
    items: ['Oil Level', 'Coolant', 'Transmission Fluid', 'Engine Noise'],
  },
  {
    icon: 'Disc',
    label: 'Brakes & Suspension',
    items: ['Brake Pads', 'Brake Discs', 'Brake Fluid', 'Shock Absorbers'],
  },
  { icon: 'CircleDot', label: 'Tires & Wheels', items: ['Tire Tread', 'Tire Pressure', 'Wheel Alignment'] },
  {
    icon: 'Zap',
    label: 'Electrical & Lighting',
    items: ['Battery', 'Headlights', 'Tail Lights', 'Indicators'],
  },
  { icon: 'Droplets', label: 'Fluids & Filters', items: ['Coolant', 'Power Steering', 'Air Filter'] },
  {
    icon: 'Car',
    label: 'Body & Interior',
    items: ['Windshield', 'Paint Condition', 'Interior Trim', 'Seats'],
  },
] as const

/** How bad a "needs repair" is. Monitor is not on this ladder any more: it is
 *  the result control's own middle option, persisted as the same `monitor`
 *  severity it always was. */
const REPAIR_SEVERITIES: readonly { value: InspectionSeverity; label: string }[] = [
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

/** The three-way result the floor sees (MASTER §5): OK is `ok`, Monitor is
 *  `monitor`, and Needs repair is any rung from `attention` up. The persisted
 *  ladder is unchanged — this is only how it is drawn. */
function resultOf(severity: InspectionSeverity): InspectionResult {
  return severity === 'ok' ? 'ok' : severity === 'monitor' ? 'monitor' : 'repair'
}

function sectionId(index: number): string {
  return `inspection-section-${index}`
}

export function WorkshopInspection() {
  const { t } = usePreferences()
  /* Action-level RBAC (S3-3): recording a finding, editing its severity and
   * notes, and attaching media are all `jobcards:e` on the server
   * (`routes/inspection.ts` — creation included; there is no `jobcards:c`
   * route here). Verdict and submit controls are hidden, not disabled, from a
   * role without the grant; `stage.mayAdvance` still carries the live-API
   * half of the check for roles that hold it. */
  const { can } = useSession()
  const mayInspect = can('jobcards', 'e')
  const isMobile = useIsMobile()
  const isTablet = useIsWorkshopTablet()
  const toast = useToast()
  const client = useQueryClient()
  const stage = useJobStage()
  const jobRef = stage.job?._id ?? stage.job?.id ?? ''

  const findingsQuery = useCollection('inspectionFindings', { filter: { jobCardId: jobRef } })
  const findings = (findingsQuery.data ?? []) as readonly Finding[]
  const mediaQuery = useCollection('inspectionMedia', { filter: { jobCardId: jobRef } })
  const media = (mediaQuery.data ?? []) as readonly MediaRow[]
  const updateFinding = useUpdate('inspectionFindings')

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
    const all = CATEGORIES.flatMap((category) => category.items.map((item) => keyOf(category.label, item)))
    const done = all.filter((key) => findingByKey.has(key) || naKeys.has(key)).length
    return { checked: done, total: all.length }
  }, [findingByKey, naKeys])

  const failures = useMemo(
    () => findings.filter((f) => verdictOf(f.severity) === 'fail').length,
    [findings]
  )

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
        await updateFinding.mutateAsync({ id: existing._id, patch: { severity: resolvedSeverity } })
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

  async function saveNotes(finding: Finding, patch: { internalNote?: string; customerNote?: string }) {
    if (!finding._id) return
    try {
      await updateFinding.mutateAsync({ id: finding._id, patch })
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
  const saving = pendingKeys.size > 0 || updateFinding.isPending
  const control = isTablet ? 'lg' : 'md'
  const tally = { ok: 0, monitor: 0, repair: 0 }
  for (const finding of findings) tally[resultOf(finding.severity)] += 1

  function choose(category: string, item: string, finding: Finding | undefined, next: InspectionResult) {
    if (next === 'ok') {
      void setVerdict(category, item, 'pass')
    } else if (next === 'monitor') {
      void setVerdict(category, item, 'fail', 'monitor')
    } else {
      // Needs repair keeps a rung already chosen; a fresh one starts at attention.
      const rung = finding && resultOf(finding.severity) === 'repair' ? finding.severity : 'attention'
      void setVerdict(category, item, 'fail', rung)
    }
  }

  const sections = CATEGORIES.map((category) => {
    const left = category.items.filter((item) => {
      const key = keyOf(category.label, item)
      return !findingByKey.has(key) && !naKeys.has(key)
    }).length
    return { category, left }
  })

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Inspection"
        title="Vehicle Inspection"
        titleEn="Vehicle Inspection"
        job={stage.job}
        meta={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
              {checked}/{total} {t('checks recorded')}
            </span>
            {/* The result tally the design carries beside the title: sound,
              * to watch, to repair — each chip says its word. */}
            <StatusChip tone="done">
              <span dir="ltr" className="font-mono">{tally.ok}</span> <Bilingual en="OK" ar="سليم" inline subClassName="text-white" />
            </StatusChip>
            <StatusChip tone="progress">
              <span dir="ltr" className="font-mono">{tally.monitor}</span> <Bilingual en="Monitor" ar="متابعة" inline />
            </StatusChip>
            <StatusChip tone="attention">
              <span dir="ltr" className="font-mono">{tally.repair}</span> <Bilingual en="Needs repair" ar="يحتاج إصلاح" inline />
            </StatusChip>
            {/* Every result saves the moment it is chosen; this says so, and
              * says when a save is still in flight. */}
            <span role="status" className="flex items-center gap-1.5 text-xs text-muted">
              <Icon name={saving ? 'RefreshCw' : 'Check'} size={14} className="flex-shrink-0 text-link" />
              {saving ? t('Saving...') : t('Saved automatically as you choose')}
            </span>
          </span>
        }
      />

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
          description="Mark each check below. A result is saved as soon as you choose it."
        />
      ) : null}

      <div className="flex flex-wrap items-start gap-6">
        {/* The section rail (MASTER §11): on the start side, each section with
          * how many of its items are still to check. Jump links, so every
          * section stays on the page for a reader scrolling through. */}
        <nav
          aria-label={t('Inspection sections')}
          className={cn(
            'min-w-0 rounded-xl border border-border bg-card p-2',
            isMobile ? 'w-full overflow-x-auto' : 'sticky top-4 flex-[1_1_260px] desktop:max-w-[300px]'
          )}
        >
          <ul className={cn('m-0 flex list-none gap-1 p-0', isMobile ? 'flex-row' : 'flex-col')}>
            {sections.map(({ category, left }, index) => (
              <li key={category.label} className={isMobile ? 'flex-shrink-0' : undefined}>
                <a
                  href={`#${sectionId(index)}`}
                  onClick={(event) => {
                    const target = document.getElementById(sectionId(index))
                    if (!target) return
                    event.preventDefault()
                    target.scrollIntoView?.({ block: 'start' })
                    target.focus()
                  }}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-lg px-3 text-heading no-underline hover:bg-row-hover',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    isTablet ? 'min-h-16' : 'min-h-12'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon name={category.icon} size={18} className="flex-shrink-0 text-link" />
                    <Bilingual en={category.label} size="sm" />
                  </span>
                  <ItemsLeftBadge left={left} />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {sections.map(({ category, left }, sectionIndex) => (
            <section
              key={category.label}
              id={sectionId(sectionIndex)}
              tabIndex={-1}
              aria-labelledby={`${sectionId(sectionIndex)}-title`}
              className="flex min-w-0 flex-col rounded-xl border border-border bg-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue"
            >
              <div className="flex items-center justify-between gap-3 border-0 border-b border-solid border-border px-5 py-4">
                <h2
                  id={`${sectionId(sectionIndex)}-title`}
                  className="m-0 flex min-w-0 items-center gap-2 font-display text-base text-heading desktop:text-lg"
                >
                  <Icon name={category.icon} size={18} className="flex-shrink-0 text-link" />
                  {t(category.label)}
                </h2>
                <span className="flex items-center gap-2">
                  <span dir="ltr" className="font-mono text-xs font-semibold text-muted">
                    {category.items.length - left}/{category.items.length}
                  </span>
                  <ItemsLeftBadge left={left} />
                </span>
              </div>
              <ul className="m-0 flex list-none flex-col p-0">
                {category.items.map((item) => {
                  const key = keyOf(category.label, item)
                  const finding = findingByKey.get(key)
                  const isNa = !finding && naKeys.has(key)
                  const result = finding ? resultOf(finding.severity) : null
                  const busy = pendingKeys.has(key) || !stage.mayAdvance
                  const expanded = expandedKeys.has(key)
                  const evidenceMedia = finding?._id ? (mediaByFinding.get(finding._id) ?? []) : []
                  const groupLabel = `${t(item)} — ${t(category.label)}`

                  return (
                    <li key={item} className="flex flex-col gap-3 border-0 border-b border-solid border-border px-5 py-4 last:border-b-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="min-w-[140px] flex-1 text-[15px] font-semibold text-heading">{t(item)}</span>
                        {mayInspect ? (
                          <>
                            <TriStateControl
                              label={groupLabel}
                              value={result}
                              size={control}
                              disabled={busy}
                              onChange={(next) => choose(category.label, item, finding, next)}
                              className={isMobile ? 'w-full' : 'min-w-0 flex-[1_1_420px]'}
                            />
                            <Button
                              variant="ghost"
                              size={isTablet ? 'lg' : 'md'}
                              aria-pressed={isNa}
                              disabled={busy}
                              onClick={() => void setVerdict(category.label, item, 'na')}
                              className={isTablet ? 'min-h-16' : undefined}
                            >
                              {t('N/A')}
                            </Button>
                          </>
                        ) : result ? (
                          <span className="text-sm text-body">{t(result === 'ok' ? 'OK' : result === 'monitor' ? 'Monitor' : 'Needs repair')}</span>
                        ) : null}
                        {/* The photo button on every item (MASTER §11). Evidence
                          * attaches to a recorded finding, so before a result
                          * is chosen the button says why it waits. */}
                        <Button
                          variant="secondary"
                          size={isTablet ? 'lg' : 'md'}
                          onClick={() => toggleExpanded(key)}
                          aria-expanded={finding ? expanded : undefined}
                          aria-label={t('Notes and evidence')}
                          title={finding ? undefined : t('Choose a result first, then add photos.')}
                          disabled={!finding}
                          className={cn('flex-shrink-0', isTablet ? 'min-h-16 min-w-16' : 'min-w-11 px-3')}
                        >
                          <Icon name="Camera" size={isTablet ? 22 : 18} />
                          {evidenceMedia.length ? (
                            <span dir="ltr" className="font-mono text-xs">{evidenceMedia.length}</span>
                          ) : null}
                        </Button>
                      </div>

                      {result === 'repair' && mayInspect && finding ? (
                        <div role="group" aria-label={`${t('Severity')} — ${t(item)}`} className="flex flex-wrap gap-2">
                          {REPAIR_SEVERITIES.map((s) => {
                            const on = finding.severity === s.value
                            return (
                              <button
                                key={s.value}
                                type="button"
                                aria-pressed={on}
                                disabled={busy}
                                onClick={() => void setVerdict(category.label, item, 'fail', s.value)}
                                className={cn(
                                  'inline-flex cursor-pointer items-center whitespace-nowrap rounded-full px-3 text-xs font-semibold',
                                  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                                  'disabled:cursor-not-allowed disabled:opacity-60',
                                  isTablet ? 'min-h-12' : 'min-h-9',
                                  on ? SEVERITY_TONE[s.value] : 'border border-border bg-card text-body'
                                )}
                              >
                                {t(s.label)}
                              </button>
                            )
                          })}
                        </div>
                      ) : null}

                      {expanded && finding ? (
                        <FindingDetails
                          finding={finding}
                          media={evidenceMedia}
                          disabled={!stage.mayAdvance || !mayInspect}
                          onSaveNotes={(patch) => void saveNotes(finding, patch)}
                        />
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {mayInspect ? (
        <StageActions
          note={
            checked < total ? (
              <span className="flex items-center justify-end gap-1.5">
                <Icon name="Info" size={14} className="flex-shrink-0 text-link" />
                {t('Every item needs a result before the inspection can be submitted.')}
              </span>
            ) : null
          }
          primary={
            <Button
              size="lg"
              className={cn(isMobile ? 'flex-1' : 'min-w-[260px]', isTablet && 'min-h-16')}
              onClick={() => void submit()}
              loading={stage.status === 'saving'}
              disabled={stageBusy(stage) && stage.status !== 'saving'}
            >
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Submit Inspection" ar="إنشاء عرض السعر" inline />
            </Button>
          }
        />
      ) : null}
    </div>
  )
}

/* Brand permits blue and orange only (`check-tokens.mjs`) — severity escalates
 * through weight, not hue: tint, then tint with a strong border, then the
 * solid orange with on-orange text. Each also says its name. */
const SEVERITY_TONE: Record<string, string> = {
  attention: 'border border-orange-tint-border bg-orange-tint text-orange-ink',
  urgent: 'border-2 border-salis-orange bg-orange-tint text-orange-ink',
  unsafe: 'border-2 border-salis-orange bg-salis-orange text-on-orange',
}

/** Internal/customer notes and photo evidence for one finding — collapsed
 *  behind the chevron so the checklist reads as a checklist first. Notes save
 *  on blur, one field at a time, so a technician typing a long note is never
 *  fighting a request that fires on every keystroke. */
function FindingDetails({
  finding,
  media,
  disabled,
  onSaveNotes,
}: {
  finding: Finding
  media: readonly MediaRow[]
  disabled: boolean
  onSaveNotes: (patch: { internalNote?: string; customerNote?: string }) => void
}) {
  const { t } = usePreferences()
  const [internalNote, setInternalNote] = useState(finding.internalNote ?? '')
  const [customerNote, setCustomerNote] = useState(finding.customerNote ?? '')

  return (
    <div className="mt-2 flex flex-col gap-2.5 rounded-lg bg-inset p-3">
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
