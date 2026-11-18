/** The panels and rows either `Inspection` composition renders.
 *
 *  Split out of `WorkshopInspection.tsx` for the same reason
 *  `job-card-detail-parts.tsx` was split out of its screen:
 *  `check-ux-ratchet` holds `sourceFilesOver1000Loc` at zero, and a screen
 *  carrying two full compositions plus its panels reaches it. The screen keeps
 *  the data resolution and the two layouts; everything either layout draws
 *  lives here.
 *
 *  Boards: `Inspection{,.Dark}.dc.html`, `Inspection.Mobile{,.Dark}.dc.html`
 *  and `Inspection.Tablet{,.Dark}.dc.html` in `project/workshop-flow/` — not
 *  `project/`, which holds the previous bundle under the same names.
 */
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Card } from '@/components/ui/Card'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { RowOf } from '@/data/useCollection'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import type { InspectionSeverity } from './inspection-api'
import { InspectionEvidence } from './InspectionEvidence'

export type Finding = RowOf<'inspectionFindings'>
export type MediaRow = RowOf<'inspectionMedia'>

/** The three choices every board draws for a checklist point.
 *
 *  The stored ladder has five rungs (ok, monitor, attention, urgent, unsafe).
 *  The boards draw three buttons, so `repair` stands for the top three rungs
 *  and the row opens the escalation chips once it is chosen — which keeps
 *  `urgent` and `unsafe` recordable instead of dropping two rungs to match a
 *  button count. */
export type Verdict = 'ok' | 'monitor' | 'repair'

/** The rungs behind the third button. `attention` is the default a plain
 *  "needs repair" records, and the technician raises it from there. */
export const REPAIR_RUNGS: readonly { value: InspectionSeverity; label: string }[] = [
  { value: 'attention', label: 'Attention' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'unsafe', label: 'Unsafe' },
]

export function keyOf(category: string, item: string): string {
  return `${category}-${item}`
}

/** Where a stored severity sits among the board's three buttons. */
export function verdictOf(severity: InspectionSeverity): Verdict {
  if (severity === 'ok') return 'ok'
  if (severity === 'monitor') return 'monitor'
  return 'repair'
}

export interface CategoryDef {
  readonly icon: string
  readonly label: string
  readonly items: readonly string[]
}

export interface Parts {
  categories: readonly CategoryDef[]
  findingByKey: ReadonlyMap<string, Finding>
  mediaByFinding: ReadonlyMap<string, MediaRow[]>
  media: readonly MediaRow[]
  counts: { ok: number; monitor: number; repair: number }
  checked: number
  total: number
  mayInspect: boolean
  busyKeys: ReadonlySet<string>
  rowDisabled: boolean
  setVerdict: (category: string, item: string, verdict: Verdict, severity?: InspectionSeverity) => void
  saveNotes: (finding: Finding, patch: { internalNote?: string; customerNote?: string }) => void
}

/* The three tones, in the two hues the brand has. Blue carries the good
 * reading and orange the one that needs work; the middle rung is the neutral
 * chip, which is what all six boards draw. */
const SOLID: Record<Verdict, string> = {
  ok: 'border-salis-blue bg-salis-blue text-white',
  monitor: 'border-border-strong bg-chip text-body',
  repair: 'border-salis-orange bg-salis-orange text-on-orange',
}

const TINT: Record<Verdict, string> = {
  ok: 'bg-blue-tint text-salis-blue-ink',
  monitor: 'bg-chip text-body',
  repair: 'bg-orange-tint text-salis-orange-ink',
}

const VERDICT_ICON: Record<Verdict, string> = {
  ok: 'Check',
  monitor: 'Eye',
  repair: 'TriangleAlert',
}

const VERDICT_LABEL: Record<Verdict, string> = {
  ok: 'OK',
  monitor: 'Monitor',
  repair: 'Needs repair',
}

/** One of the board's four category cards: the heading in both scripts, the
 *  summary chip, then a row per checklist point. */
export function CategoryPanel({
  category,
  parts,
  className,
}: {
  category: CategoryDef
  parts: Parts
  className?: string
}) {
  const { t, tPair, rtl } = usePreferences()
  const { findingByKey } = parts
  const heading = tPair(category.label)

  const repair = category.items.filter((item) => {
    const finding = findingByKey.get(keyOf(category.label, item))
    return finding ? verdictOf(finding.severity) === 'repair' : false
  }).length
  const monitor = category.items.filter((item) => {
    const finding = findingByKey.get(keyOf(category.label, item))
    return finding ? verdictOf(finding.severity) === 'monitor' : false
  }).length
  const answered = category.items.filter((item) =>
    findingByKey.has(keyOf(category.label, item))
  ).length

  /* The board's chip states the worst reading in the category, falling back to
   * how much of it is still unanswered — which is what its tablet board's
   * per-section badge counts. */
  const summary = repair
    ? `${repair} ${t('Repair')}`
    : monitor
      ? `${monitor} ${t('Monitor')}`
      : answered === category.items.length
        ? t('OK')
        : `${answered}/${category.items.length}`
  const summaryTone = repair ? TINT.repair : monitor ? TINT.monitor : TINT.ok

  return (
    <Card className={cn('flex flex-col gap-1 p-5', className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="m-0 flex min-w-0 flex-col text-copy font-bold text-heading">
          <span className="flex items-center gap-2">
            <Icon name={category.icon} size={16} />
            {heading.primary}
          </span>
          {heading.secondary ? (
            <span lang={rtl ? 'en' : 'ar'} className="font-normal text-label text-muted">{heading.secondary}</span>
          ) : null}
        </h2>
        <span
          className={cn(
            'inline-flex h-7 flex-shrink-0 items-center whitespace-nowrap rounded-full px-2.5 font-action text-label font-semibold',
            summaryTone
          )}
        >
          {summary}
        </span>
      </div>
      {category.items.map((item) => (
        <ChecklistRow key={item} category={category.label} item={item} parts={parts} />
      ))}
    </Card>
  )
}

/** One checklist point: the name in both scripts, the three-way choice, and
 *  the notes-and-evidence disclosure once there is a finding to hang them on. */
export function ChecklistRow({
  category,
  item,
  parts,
}: {
  category: string
  item: string
  parts: Parts
}) {
  const { t, tPair, rtl } = usePreferences()
  const { findingByKey, mediaByFinding, mayInspect, busyKeys, rowDisabled, setVerdict, saveNotes } =
    parts
  const [expanded, setExpanded] = useState(false)

  const key = keyOf(category, item)
  const finding = findingByKey.get(key)
  const verdict = finding ? verdictOf(finding.severity) : undefined
  const busy = busyKeys.has(key) || rowDisabled
  const name = tPair(item)
  const evidence = finding?._id ? (mediaByFinding.get(finding._id) ?? []) : []

  return (
    <div className="border-t border-border py-2 first:border-t-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="text-label font-semibold text-body tablet:text-copy">{name.primary}</span>
          {name.secondary ? (
            <span lang={rtl ? 'en' : 'ar'} className="text-caption text-muted tablet:text-label">{name.secondary}</span>
          ) : null}
        </span>
        <span className="flex flex-shrink-0 items-center gap-1">
          {mayInspect ? (
            <span role="radiogroup" aria-label={name.primary} className="flex gap-1 tablet:gap-2">
              {(['ok', 'monitor', 'repair'] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  role="radio"
                  aria-checked={verdict === choice}
                  aria-label={t(VERDICT_LABEL[choice])}
                  disabled={busy}
                  onClick={() => setVerdict(category, item, choice)}
                  /* The board's targets are 44px, and the tablet board grows
                     them to 64 because a thumb at a bay needs more than a
                     mouse does. That is the whole reason the variant exists. */
                  className={cn(
                    'flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 tablet:h-16 tablet:w-16 tablet:rounded-xl',
                    verdict === choice ? SOLID[choice] : 'border-border bg-card text-muted'
                  )}
                >
                  <Icon name={VERDICT_ICON[choice]} size={16} />
                </button>
              ))}
            </span>
          ) : null}
          {finding ? (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              aria-label={t('Notes and evidence')}
              /* The tablet board draws a dedicated photo target on every row.
                 This is it: evidence attaches to a finding, so the control
                 opens the panel that can actually take one. */
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border border-dashed border-border bg-card text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus tablet:h-16 tablet:w-16 tablet:rounded-xl"
            >
              <Icon name={expanded ? 'ChevronUp' : 'Camera'} size={16} />
            </button>
          ) : null}
        </span>
      </div>

      {verdict === 'repair' && mayInspect && finding ? (
        <span role="radiogroup" aria-label={t('Severity')} className="flex flex-wrap gap-1 pt-1.5">
          {REPAIR_RUNGS.map((rung) => (
            <button
              key={rung.value}
              type="button"
              role="radio"
              aria-checked={finding.severity === rung.value}
              disabled={busy}
              onClick={() => setVerdict(category, item, 'repair', rung.value)}
              className={cn(
                'h-6 cursor-pointer whitespace-nowrap rounded border-none px-2 font-action text-caption font-semibold disabled:cursor-not-allowed disabled:opacity-60 tablet:h-10 tablet:text-label',
                finding.severity === rung.value ? TINT.repair : 'bg-inset text-muted'
              )}
            >
              {t(rung.label)}
            </button>
          ))}
        </span>
      ) : null}

      {expanded && finding ? (
        <FindingDetails
          finding={finding}
          media={evidence}
          disabled={rowDisabled || !mayInspect}
          onSaveNotes={(patch) => saveNotes(finding, patch)}
        />
      ) : null}
    </div>
  )
}

/** The board's Result panel. The three counters are the findings actually
 *  recorded on this card.
 *
 *  The measurement list under them is deliberately absent — front pads at
 *  2 mm, tyre tread at 5.5 mm, a battery voltage and a fault-code line are
 *  all readings `inspectionFindingRow` has no column for, and a figure on a
 *  workshop's own record of a customer's brakes is not something to make up.
 *  Recorded as owed in WAVE-0. */
export function ResultPanel({ counts, checked, total }: Parts) {
  const { t } = usePreferences()
  const cells: readonly { verdict: Verdict; value: number }[] = [
    { verdict: 'ok', value: counts.ok },
    { verdict: 'monitor', value: counts.monitor },
    { verdict: 'repair', value: counts.repair },
  ]

  return (
    <Card className="flex flex-col gap-4 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Result')}</h2>
      <div className="grid grid-cols-3 gap-2 text-center">
        {cells.map((cell) => (
          <div key={cell.verdict} className={cn('rounded-lg px-1 py-3', TINT[cell.verdict])}>
            <span dir="ltr" className="block font-mono text-[24px] font-semibold leading-8">
              {cell.value}
            </span>
            <span className="text-label">{t(VERDICT_LABEL[cell.verdict])}</span>
          </div>
        ))}
      </div>
      <p className="m-0 text-label text-muted">
        <span dir="ltr" className="font-mono">
          {checked}
        </span>
        /
        <span dir="ltr" className="font-mono">
          {total}
        </span>{' '}
        {t('checks recorded')}
      </p>
    </Card>
  )
}

/** The board's Evidence panel: the photos attached to this card's findings,
 *  three to a row.
 *
 *  The board's add-photo tile is absent here on purpose. A photo is uploaded
 *  against a finding (`POST /inspection-findings/:id/media`), so a card-level
 *  tile would have nothing to attach to; the per-row control above opens the
 *  panel that does. */
export function EvidencePanel({ media }: Parts) {
  const { t } = usePreferences()
  const photos = media.filter((row) => row.kind === 'photo')

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Evidence')}</h2>
      {photos.length === 0 ? (
        <p className="m-0 text-label text-muted">{t('No photos yet')}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <EvidenceThumb key={photo._id ?? photo.url} photo={photo} />
          ))}
        </div>
      )}
      <span className="text-label text-muted">
        {t('Photos are shared with the customer in the estimate')}
      </span>
    </Card>
  )
}

/** One evidence thumbnail.
 *
 *  The row's `url` is a server endpoint rather than a public file, so it is
 *  fetched with the session's bearer token the same way `InspectionEvidence`
 *  fetches its own strip — a bare `src` would render a broken image. The image
 *  itself is decorative and the figure names what it shows, because a photo of
 *  a brake pad has no alternative text a screen reader can use. */
function EvidenceThumb({ photo }: { photo: MediaRow }) {
  const { t } = usePreferences()
  const { src } = useAuthenticatedMediaUrl(photo.url)
  const stage = t(photo.stage === 'before' ? 'Before' : 'After')

  return (
    <figure
      className="m-0 flex aspect-square w-full items-end overflow-hidden rounded-lg bg-inset"
      aria-label={`${t('Photo')} — ${stage}`}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : null}
      <figcaption className="sr-only">{stage}</figcaption>
    </figure>
  )
}

/** Internal and customer notes plus photo evidence for one finding. Notes save
 *  on blur, one field at a time, so a long note is not fighting a request per
 *  keystroke. */
export function FindingDetails({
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
        <span className="text-caption font-semibold text-muted">
          {t('Internal note (shop only)')}
        </span>
        <textarea
          value={internalNote}
          disabled={disabled}
          onChange={(event) => setInternalNote(event.target.value)}
          onBlur={() => {
            if (internalNote !== (finding.internalNote ?? '')) onSaveNotes({ internalNote })
          }}
          rows={2}
          className="rounded-md border border-border bg-card p-2 text-label text-body disabled:opacity-60"
          placeholder={t('Not shown to the customer')}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-caption font-semibold text-muted">{t('Customer note')}</span>
        <textarea
          value={customerNote}
          disabled={disabled}
          onChange={(event) => setCustomerNote(event.target.value)}
          onBlur={() => {
            if (customerNote !== (finding.customerNote ?? '')) onSaveNotes({ customerNote })
          }}
          rows={2}
          className="rounded-md border border-border bg-card p-2 text-label text-body disabled:opacity-60"
          placeholder={t('Shown on the customer health-check report')}
        />
      </label>
      {finding._id ? (
        <InspectionEvidence findingId={finding._id} media={media} disabled={disabled} />
      ) : null}
    </div>
  )
}
