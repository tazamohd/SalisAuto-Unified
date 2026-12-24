import { useState } from 'react'
import { INSPECTION_RESULT_LABELS, TriStateControl, type InspectionResult } from '@/components/ui/TriStateControl'
import { BiLabel } from '@/components/ui/BiLabel'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading } from '@/components/ui/States'
import { cn } from '@/lib/cn'
import type { RowOf } from '@/data/useCollection'
import type { InspectionMeasurement } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { EvidenceAnnotator, EvidenceThumb, InspectionEvidence } from './InspectionEvidence'
import { ReadingFields, ReadingSummary, useFormatReading } from './InspectionReadings'
import {
  INSPECTION_CATEGORIES,
  INSPECTION_READINGS,
  READINGS_FOR_ITEM,
  RELEASED_REVIEW_STATUSES,
  type InspectionReadingKey,
} from './inspection-points'
import type { InspectionSeverity, InspectionVerdict } from './inspection-api'

/** The pieces of the inspection board (`Inspection{,.Mobile,.Tablet}.dc.html`):
 *  the checklist cards, the result and evidence panels. The screen holds the
 *  data and the writes; nothing here talks to the server except the evidence
 *  strip, which uploads into one finding. */

export type Finding = RowOf<'inspectionFindings'>
export type MediaRow = RowOf<'inspectionMedia'>
export type OutcomeCounts = Record<InspectionResult, number>

/** What is saved about one point of the checklist and how to change it. */
export interface ChecklistModel {
  findingByKey: ReadonlyMap<string, Finding>
  mediaByFinding: ReadonlyMap<string, MediaRow[]>
  pendingKeys: ReadonlySet<string>
  /** Holds the grant that records findings: without it no control is drawn. */
  mayInspect: boolean
  /** Nothing can be saved now: no card, still loading, or past this stage. */
  locked: boolean
  onVerdict: (category: string, item: string, result: InspectionResult, severity?: InspectionSeverity) => void
  onNotApplicable: (category: string, item: string) => void
  onSaveNotes: (finding: Finding, patch: { internalNote?: string; customerNote?: string }) => void
  onSaveReadings: (finding: Finding, measurements: InspectionMeasurement[]) => void
}

export function keyOf(category: string, item: string): string {
  return `${category}-${item}`
}

/** The board asks for one of three results; the record holds five severities.
 *  `attention`, `urgent` and `unsafe` are all "needs repair", told apart by the
 *  chips that open under the row. A check that does not apply has none. */
export function outcomeOf(severity: InspectionVerdict): InspectionResult | null {
  if (severity === 'na') return null
  if (severity === 'ok') return 'ok'
  return severity === 'monitor' ? 'monitor' : 'repair'
}

const REPAIR_SEVERITIES: readonly { value: InspectionSeverity; label: string }[] = [
  { value: 'attention', label: 'Attention' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'unsafe', label: 'Unsafe' },
]

const OUTCOMES: readonly { key: InspectionResult; tint: string; dot: string }[] = [
  { key: 'ok', tint: 'bg-blue-tint text-blue-ink', dot: 'bg-salis-blue' },
  { key: 'monitor', tint: 'bg-chip text-heading', dot: 'border border-border-strong bg-chip' },
  { key: 'repair', tint: 'bg-chip-orange text-chip-orange-ink', dot: 'bg-salis-orange' },
]

/** Worst first: a system with one pad to replace and two things to watch is
 *  reported as the repair. */
const WORST_FIRST = [...OUTCOMES].reverse()

const tintOf = (outcome: InspectionResult) => OUTCOMES.find((entry) => entry.key === outcome)!.tint

/** The board's key to the icon-only controls: a disc in each result's colour
 *  and the result in words. */
export function InspectionLegend() {
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-2 p-0">
      {OUTCOMES.map((outcome) => (
        <li key={outcome.key} className="flex items-center gap-1.5 text-xs text-body">
          <span aria-hidden="true" className={cn('h-3 w-3 rounded-full', outcome.dot)} />
          <Bilingual {...INSPECTION_RESULT_LABELS[outcome.key]} inline size="sm" />
        </li>
      ))}
    </ul>
  )
}

/** The three counts, from the findings themselves. They do not add up to the
 *  number of checks until the checklist is finished, and an N/A adds to none. */
export function ResultCounts({ counts, compact }: { counts: OutcomeCounts; compact?: boolean }) {
  const { rtl } = usePreferences()
  return (
    <div className={cn('grid grid-cols-3 text-center', compact ? 'gap-1.5' : 'gap-2')}>
      {OUTCOMES.map((outcome) => {
        const label = INSPECTION_RESULT_LABELS[outcome.key]
        return (
          <div key={outcome.key} className={cn('rounded-md', compact ? 'px-1 py-1.5' : 'px-1 py-3', outcome.tint)}>
            <span dir="ltr" className={cn('block font-mono font-semibold', compact ? 'text-base' : 'text-2xl')}>
              {counts[outcome.key]}
            </span>
            {compact ? (
              <span className="text-xs font-semibold">{rtl ? label.ar : label.en}</span>
            ) : (
              <Bilingual {...label} size="sm" className="items-center" subClassName="text-current" />
            )}
          </div>
        )
      })}
    </div>
  )
}

/** "7/21 checks recorded". */
export function ChecksRecorded({ checked, total }: { checked: number; total: number }) {
  const { t } = usePreferences()
  return (
    <span className="font-mono text-[13px] text-muted">
      {checked}/{total} {t('checks recorded')}
    </span>
  )
}

/** The aside's result: the counts, and under them every figure the checklist
 *  takes. A figure is one a technician typed; a point without one says "Not
 *  measured". Orange marks the reading behind a repair.
 *
 *  The board also draws "OBD codes: None". A scan is recorded against a
 *  scanner, not a job card, so this page cannot know that and does not say it. */
export function ResultPanel({
  counts,
  checked,
  total,
  findingByKey,
}: {
  counts: OutcomeCounts
  checked: number
  total: number
  findingByKey: ReadonlyMap<string, Finding>
}) {
  const { t } = usePreferences()
  const format = useFormatReading()
  const readings = INSPECTION_CATEGORIES.flatMap((category) =>
    category.items.flatMap((item) => {
      const finding = findingByKey.get(keyOf(category.label, item))
      return (READINGS_FOR_ITEM[item] ?? []).map((key) => ({
        key,
        entry: finding?.measurements?.find((measured) => measured.key === key),
        repair: finding ? outcomeOf(finding.severity) === 'repair' : false,
        na: finding?.severity === 'na',
      }))
    }),
  )

  return (
    <Card role="group" aria-label={t('Result')} className="flex flex-col gap-4 p-5 desktop:p-6">
      <h2 className="m-0">
        <BiLabel label="Result" inline size="lg" />
      </h2>
      <ResultCounts counts={counts} />
      <ChecksRecorded checked={checked} total={total} />
      <dl className="m-0 flex flex-col gap-2.5 text-sm">
        {readings.map(({ key, entry, repair, na }) => (
          <div key={key} className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0 text-body">
              <BiLabel label={INSPECTION_READINGS[key].label} />
            </dt>
            <dd className="m-0 flex-shrink-0">
              {entry ? (
                <span
                  dir="ltr"
                  className={cn('font-mono font-semibold', repair ? 'text-salis-orange-ink' : 'text-heading')}
                >
                  {format(key, entry.hundredths)}
                </span>
              ) : (
                <span className="text-muted">{t(na ? 'N/A' : 'Not measured')}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

/** How many thumbnails the panel loads: each is fetched in full, and every
 *  photo is still under its own check. */
const EVIDENCE_SHOWN = 9

/** Every photo and video on the card, whichever check it was taken for.
 *
 *  There is no "add" tile here, unlike the board: a file is stored against one
 *  finding, so it is added from that check's row, where it is known what the
 *  picture is of. */
export function EvidencePanel({
  media,
  findings,
  loading,
  error,
  onRetry,
}: {
  media: readonly MediaRow[]
  findings: readonly Finding[]
  loading: boolean
  error: Error | null
  onRetry: () => void
}) {
  const { t, rtl } = usePreferences()
  const [openId, setOpenId] = useState<string | null>(null)
  const open = media.find((row) => row._id === openId)
  const shown = media.slice(0, EVIDENCE_SHOWN)
  const nameOf = (row: MediaRow) => {
    const finding = findings.find((entry) => entry._id === row.findingId)
    return finding ? itemName(finding, rtl, t) : undefined
  }

  return (
    <Card className="flex flex-col gap-3 p-5 desktop:p-6">
      <h2 className="m-0">
        <BiLabel label="Evidence" inline size="lg" />
      </h2>
      {error ? (
        <ErrorState title={t("Couldn't load the photos.")} description={error.message} onRetry={onRetry} />
      ) : loading ? (
        <Loading inline />
      ) : media.length === 0 ? (
        <p className="m-0 text-sm text-body">
          {t('No photos yet')}. {t('Record a check, then add photos from its notes and evidence button.')}
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {shown.map((row) => (
            <EvidenceThumb
              key={row._id ?? row.url}
              item={row}
              of={nameOf(row)}
              onClick={() => setOpenId(row._id ?? null)}
              className="aspect-square h-auto w-full"
            />
          ))}
        </div>
      )}
      {!error && media.length > shown.length ? (
        <p className="m-0 text-xs text-muted">
          {t('Showing {shown} of {total}. The rest are under each check.')
            .replace('{shown}', String(shown.length))
            .replace('{total}', String(media.length))}
        </p>
      ) : null}
      <p className="m-0 text-xs text-muted">
        {t('The customer sees a photo only after its finding is released to them.')}
      </p>
      {open ? <EvidenceAnnotator media={open} onClose={() => setOpenId(null)} /> : null}
    </Card>
  )
}

/** A result in words, for a reader who may not change it and for the findings
 *  this page only lists. The severity is added when it says more. */
function OutcomeChip({ severity }: { severity: InspectionVerdict }) {
  const { t, rtl } = usePreferences()
  const outcome = outcomeOf(severity)
  if (!outcome) {
    return (
      <span className="inline-flex flex-shrink-0 items-center whitespace-nowrap rounded-full bg-chip px-2.5 py-1 text-xs font-semibold text-heading">
        {t('N/A')}
      </span>
    )
  }
  const label = INSPECTION_RESULT_LABELS[outcome]
  const raised = severity === 'urgent' || severity === 'unsafe'
  return (
    <span
      className={cn(
        'inline-flex flex-shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold',
        tintOf(outcome),
      )}
    >
      {rtl ? label.ar : label.en}
      {raised ? ` · ${t(severity === 'urgent' ? 'Urgent' : 'Unsafe')}` : null}
    </span>
  )
}

/** One system's card: its name, what was found in it, and its points. */
export function CategoryCard({
  category,
  model,
}: {
  category: (typeof INSPECTION_CATEGORIES)[number]
  model: ChecklistModel
}) {
  const { rtl } = usePreferences()
  const { findingByKey } = model
  const keys = category.items.map((item) => keyOf(category.label, item))
  const done = keys.filter((key) => findingByKey.has(key)).length
  const outcomes = keys.flatMap((key) => {
    const finding = findingByKey.get(key)
    return (finding && outcomeOf(finding.severity)) ?? []
  })
  const worst = WORST_FIRST.find((entry) => outcomes.includes(entry.key))

  return (
    <Card className="flex min-w-0 flex-col p-5 max-sm:px-3.5 max-sm:py-3">
      <div className="mb-2 flex items-start justify-between gap-2" data-testid="inspection-category">
        <h2 className="m-0 flex min-w-0 items-start gap-2 text-base text-heading">
          <Icon name={category.icon} size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <BiLabel label={category.label} />
        </h2>
        <span className="flex flex-shrink-0 items-center gap-2">
          {worst ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
                worst.tint,
              )}
            >
              <span dir="ltr" className="font-mono">
                {outcomes.filter((outcome) => outcome === worst.key).length}
              </span>
              <span>{INSPECTION_RESULT_LABELS[worst.key][rtl ? 'ar' : 'en']}</span>
            </span>
          ) : null}
          <span dir="ltr" className="font-mono text-xs font-semibold text-muted">
            {done}/{category.items.length}
          </span>
        </span>
      </div>
      {category.items.map((item) => (
        <ChecklistRow key={item} category={category.label} item={item} model={model} />
      ))}
    </Card>
  )
}

const SQUARE =
  'flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none tablet:h-16 tablet:w-16'

function ChecklistRow({ category, item, model }: { category: string; item: string; model: ChecklistModel }) {
  const { t } = usePreferences()
  const [expanded, setExpanded] = useState(false)
  const key = keyOf(category, item)
  const finding = model.findingByKey.get(key)
  const outcome = finding ? outcomeOf(finding.severity) : null
  const na = finding?.severity === 'na'
  const pending = model.pendingKeys.has(key)
  /* The server refuses a new severity once the customer can see the finding. */
  const released = finding ? RELEASED_REVIEW_STATUSES.has(finding.reviewStatus) : false
  const readingKeys = READINGS_FOR_ITEM[item] ?? []

  return (
    <div className="border-t border-border py-2" data-testid="inspection-row">
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-heading">
          <BiLabel label={item} />
          {finding && !na && readingKeys.length > 0 ? (
            <ReadingSummary keys={readingKeys} measurements={finding.measurements ?? []} />
          ) : null}
        </span>
        {model.mayInspect ? (
          <TriStateControl
            iconOnly
            value={outcome}
            label={`${t(item)} — ${t(category)}`}
            disabled={model.locked || released}
            pending={pending}
            onChange={(result) => model.onVerdict(category, item, result)}
          />
        ) : finding ? (
          <OutcomeChip severity={finding.severity} />
        ) : null}
        {finding && !na ? (
          <button
            type="button"
            onClick={() => setExpanded((was) => !was)}
            aria-expanded={expanded}
            aria-label={t('Notes and evidence')}
            title={t('Notes and evidence')}
            className={cn(SQUARE, 'border-dashed border-border bg-card text-muted hover:text-salis-blue')}
          >
            <Icon name={expanded ? 'ChevronUp' : 'Camera'} size={16} />
          </button>
        ) : model.mayInspect ? (
          /* An unanswered point can be marked as not applying to this car. Like
           * every result it is saved at once, and choosing a result replaces it. */
          <button
            type="button"
            aria-pressed={na}
            aria-label={`${t('N/A')} — ${t(item)}`}
            title={t('Not applicable to this vehicle')}
            disabled={model.locked}
            aria-disabled={pending || undefined}
            onClick={() => {
              if (!pending && !na) model.onNotApplicable(category, item)
            }}
            className={cn(
              SQUARE,
              'text-xs font-semibold',
              pending && 'cursor-progress opacity-60',
              na ? 'border-border-strong bg-chip text-heading' : 'border-border bg-card text-muted hover:bg-row-hover',
            )}
          >
            {t('N/A')}
          </button>
        ) : null}
      </div>

      {released ? (
        <p className="m-0 flex items-center gap-1.5 pt-1.5 text-xs text-muted">
          <Icon name="Lock" size={12} className="flex-shrink-0" />
          {t('Released to the customer, so the result can no longer change.')}
        </p>
      ) : null}

      {outcome === 'repair' && model.mayInspect && !released ? (
        <div role="group" aria-label={t('Severity')} className="flex flex-wrap gap-1.5 pt-2">
          {REPAIR_SEVERITIES.map((severity) => {
            const selected = finding?.severity === severity.value
            return (
              <button
                key={severity.value}
                type="button"
                aria-pressed={selected}
                disabled={model.locked}
                aria-disabled={pending || undefined}
                onClick={() => {
                  if (!pending && !selected) model.onVerdict(category, item, 'repair', severity.value)
                }}
                className={cn(
                  'min-h-11 cursor-pointer whitespace-nowrap rounded border px-3 text-xs font-semibold transition-colors motion-reduce:transition-none',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue disabled:cursor-not-allowed disabled:opacity-60 tablet:min-h-14 tablet:px-5 tablet:text-sm',
                  pending && 'cursor-progress opacity-60',
                  selected
                    ? 'border-salis-orange bg-salis-orange text-on-orange'
                    : 'border-border bg-card text-body hover:bg-row-hover',
                )}
              >
                {t(severity.label)}
              </button>
            )
          })}
        </div>
      ) : null}

      {expanded && finding && !na ? (
        <FindingDetails
          finding={finding}
          media={finding._id ? (model.mediaByFinding.get(finding._id) ?? []) : []}
          readingKeys={readingKeys}
          disabled={model.locked || !model.mayInspect}
          released={released}
          onSaveNotes={(patch) => model.onSaveNotes(finding, patch)}
          onSaveReadings={(measurements) => model.onSaveReadings(finding, measurements)}
        />
      ) : null}
    </div>
  )
}

/** The finding's own Arabic where it was recorded with one, else the
 *  dictionary's. */
function itemName(finding: Finding, rtl: boolean, t: (source: string) => string): string {
  return (rtl && finding.itemAr) || t(finding.item)
}

/** Findings on this card that are not one of the checklist's points, recorded
 *  on the job's own page. They count in the result, so they are listed here;
 *  they are changed where they were written. */
export function OtherFindings({ findings }: { findings: readonly Finding[] }) {
  const { t, rtl } = usePreferences()
  if (findings.length === 0) return null
  return (
    <Card className="flex min-w-0 flex-col p-5 max-sm:px-3.5 max-sm:py-3">
      <h2 className="m-0 mb-2 flex items-start gap-2 text-base text-heading">
        <Icon name="ClipboardList" size={16} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <BiLabel label="Other findings" />
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {findings.map((finding) => (
          <li
            key={finding._id ?? keyOf(finding.category, finding.item)}
            className="flex items-center justify-between gap-3 border-t border-border py-2.5"
          >
            <span className="flex min-w-0 flex-col">
              <span dir="auto" className="text-sm font-semibold text-heading">
                {itemName(finding, rtl, t)}
              </span>
              <span dir="auto" className="text-xs text-muted">
                {(rtl && finding.categoryAr) || t(finding.category)}
              </span>
            </span>
            <OutcomeChip severity={finding.severity} />
          </li>
        ))}
      </ul>
    </Card>
  )
}

const NOTE_FIELD = 'rounded-md border border-border bg-card p-2 text-sm font-normal text-body disabled:opacity-60'

/** Internal/customer notes and photo evidence for one finding — collapsed
 *  behind the row's button so the checklist reads as a checklist first. Notes
 *  save on blur, one field at a time, so a technician typing a long note is
 *  never fighting a request that fires on every keystroke. */
function FindingDetails({
  finding,
  media,
  readingKeys,
  disabled,
  released,
  onSaveNotes,
  onSaveReadings,
}: {
  finding: Finding
  media: readonly MediaRow[]
  readingKeys: readonly InspectionReadingKey[]
  disabled: boolean
  /** The customer can see it: its wording and readings are fixed. The shop's
   *  own note is not shown to them and stays open. */
  released: boolean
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
          disabled={disabled || released}
          onSave={onSaveReadings}
        />
      ) : null}
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-muted">{t('Internal note (shop only)')}</span>
        <textarea
          value={internalNote}
          dir={internalNote ? 'auto' : undefined}
          disabled={disabled}
          onChange={(e) => setInternalNote(e.target.value)}
          onBlur={() => {
            if (internalNote !== (finding.internalNote ?? '')) onSaveNotes({ internalNote })
          }}
          rows={2}
          className={NOTE_FIELD}
          placeholder={t('Not shown to the customer')}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-muted">{t('Customer note')}</span>
        <textarea
          value={customerNote}
          dir={customerNote ? 'auto' : undefined}
          disabled={disabled || released}
          onChange={(e) => setCustomerNote(e.target.value)}
          onBlur={() => {
            if (customerNote !== (finding.customerNote ?? '')) onSaveNotes({ customerNote })
          }}
          rows={2}
          className={NOTE_FIELD}
          placeholder={t('Shown on the customer health-check report')}
        />
      </label>
      {finding._id ? <InspectionEvidence findingId={finding._id} media={media} disabled={disabled} /> : null}
    </div>
  )
}
