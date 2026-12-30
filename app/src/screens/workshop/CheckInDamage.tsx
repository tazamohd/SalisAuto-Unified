import { useEffect, useRef } from 'react'
import { BiLabel } from '@/components/ui/BiLabel'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { DAMAGE, DAMAGE_LABEL, ZONES, ZONE_LABEL } from '../workshop-ops/damage'

/** One mark as `POST /vehicle-walkarounds` takes it (`damageMark`). */
export interface DamageDraft {
  zone: string
  kind: string
  note?: string
}

/** The mark being entered: open, and not yet on the list. */
export interface DamageEntry {
  zone: string
  kind: string
  note: string
}

/** The entry's first field, for the validation summary to link to. */
export const DAMAGE_ENTRY_ID = 'damage-zone'

/** Where each zone sits on the top-view drawing, in its own coordinates. The
 *  record names a zone and not a point, so a pin marks the zone; the note says
 *  exactly where. Left and right are the car's own, seen from above with its
 *  front at the top, so the drawing does not mirror in Arabic. */
const PIN: Readonly<Record<string, readonly [number, number]>> = {
  front: [100, 24],
  bonnet: [100, 58],
  windscreen: [100, 92],
  roof: [100, 136],
  interior: [76, 136],
  left: [44, 136],
  right: [156, 136],
  wheels: [44, 74],
  boot: [100, 196],
  rear: [100, 232],
}

/** The check-in board's visible-damage panel.
 *
 *  Marks already on the card come from its check-in walkarounds
 *  (`vehicleWalkarounds`), the record the Digital Vehicle Walkaround register
 *  keeps. New ones stay in the check-in draft and are stored when check-in is
 *  completed, as one walkaround: a stored walkaround cannot be edited, so a
 *  mark can be taken back only until then. */
export function CheckInDamage({
  jobRef,
  marks,
  onChange,
  entry,
  onEntryChange,
  disabled,
  failure,
}: {
  jobRef: string
  marks: readonly DamageDraft[]
  onChange: (marks: readonly DamageDraft[]) => void
  /** Held by the form, so completing check-in can see a mark left half-entered. */
  entry: DamageEntry | null
  onEntryChange: (entry: DamageEntry | null) => void
  disabled: boolean
  failure: string | null
}) {
  const { t } = usePreferences()
  /* The pressed button leaves the page each time, and focus would leave with
   * it: opening moves to the first field, closing or removing to Add Mark. */
  const trigger = useRef<HTMLButtonElement>(null)
  const focusNext = useRef<'zone' | 'trigger' | null>(null)
  useEffect(() => {
    if (focusNext.current === 'zone') document.getElementById(DAMAGE_ENTRY_ID)?.focus()
    if (focusNext.current === 'trigger') trigger.current?.focus()
    focusNext.current = null
  }, [entry, marks])
  const walkarounds = useCollection(
    'vehicleWalkarounds',
    { filter: { jobCardId: jobRef, kind: 'checkin' } },
    { enabled: Boolean(jobRef) },
  )

  if (walkarounds.isLoading) return <Loading inline label="Loading damage marks..." />
  if (walkarounds.isError) {
    return <ErrorState description={walkarounds.error?.message} onRetry={() => void walkarounds.refetch()} />
  }

  const stored = ((walkarounds.data ?? []) as readonly RowOf<'vehicleWalkarounds'>[])
    .filter((row) => row.jobCardId === jobRef && row.kind === 'checkin')
    .flatMap((row) => row.damage)
  const all: readonly DamageDraft[] = [...stored, ...marks]
  const describe = (mark: DamageDraft) =>
    `${t(DAMAGE_LABEL[mark.kind] ?? mark.kind)} — ${t(ZONE_LABEL[mark.zone] ?? mark.zone)}`

  function setEntry(next: DamageEntry | null) {
    focusNext.current = next ? 'zone' : 'trigger'
    onEntryChange(next)
  }

  function add({ zone, kind, note }: DamageEntry) {
    onChange([...marks, { zone, kind, ...(note.trim() ? { note: note.trim() } : {}) }])
    setEntry(null)
  }

  return (
    <div className="flex flex-col gap-3" data-testid="visible-damage">
      <div className="flex justify-center rounded-lg bg-inset p-3">
        <svg viewBox="0 0 200 256" className="h-60 text-muted" role="img" aria-label={t('Car seen from above')}>
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="44" y="18" width="112" height="220" rx="40" />
            <path d="M58 82 Q100 64 142 82 L136 116 Q100 108 64 116 Z" />
            <path d="M64 172 Q100 180 136 172 L142 196 Q100 210 58 196 Z" />
            <path d="M60 120 V168 M140 120 V168" />
          </g>
          {all.map((mark, index) => {
            const [x, y] = PIN[mark.zone] ?? [100, 136]
            const before = all.slice(0, index).filter((other) => other.zone === mark.zone).length
            /* Later marks in a zone fan out, but never past the drawing's edge. */
            const pinX = Math.min(x + before * 10, 186)
            const pinY = Math.min(y + before * 6, 242)
            return (
              <g key={index} transform={`translate(${pinX} ${pinY})`} aria-hidden="true">
                <circle r="13" className="fill-salis-orange" />
                <text textAnchor="middle" dominantBaseline="central" className="fill-on-orange font-mono text-[13px] font-semibold">
                  {index + 1}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {all.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No damage marked')}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm text-heading">
          {all.map((mark, index) => {
            const draftIndex = index - stored.length
            return (
              <li key={index} className="flex min-h-11 items-center gap-2">
                <span dir="ltr" className="font-mono text-xs font-semibold text-orange-ink">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  {describe(mark)}
                  {mark.note ? <span dir="auto" className="block text-xs text-muted">{mark.note}</span> : null}
                </span>
                {draftIndex >= 0 && !disabled ? (
                  <button
                    type="button"
                    aria-label={`${t('Remove')}: ${describe(mark)}`}
                    onClick={() => {
                      focusNext.current = 'trigger'
                      onChange(marks.filter((_, at) => at !== draftIndex))
                    }}
                    className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
                  >
                    <Icon name="X" size={16} />
                  </button>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}

      {marks.length > 0 ? (
        <p className="m-0 text-xs text-muted">{t('New marks are saved to the job card when check-in is completed.')}</p>
      ) : null}
      {failure ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
          <Icon name="CloudOff" size={14} className="flex-shrink-0" />
          {failure}
        </p>
      ) : null}

      {entry && !disabled ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-inset p-4">
          <label htmlFor={DAMAGE_ENTRY_ID} className="flex flex-col gap-1.5 text-heading">
            <BiLabel label="Area" inline />
            <Select
              id={DAMAGE_ENTRY_ID}
              size="md"
              value={entry.zone}
              onChange={(event) => onEntryChange({ ...entry, zone: event.target.value })}
            >
              {ZONES.map((key) => <option key={key} value={key}>{t(ZONE_LABEL[key] ?? key)}</option>)}
            </Select>
          </label>
          <label htmlFor="damage-kind" className="flex flex-col gap-1.5 text-heading">
            <BiLabel label="Damage" inline />
            <Select
              id="damage-kind"
              size="md"
              value={entry.kind}
              onChange={(event) => onEntryChange({ ...entry, kind: event.target.value })}
            >
              {DAMAGE.map((key) => <option key={key} value={key}>{t(DAMAGE_LABEL[key] ?? key)}</option>)}
            </Select>
          </label>
          <label htmlFor="damage-note" className="flex flex-col gap-1.5 text-heading">
            <BiLabel label="Note" inline />
            <Input
              id="damage-note"
              value={entry.note}
              maxLength={300}
              onChange={(event) => onEntryChange({ ...entry, note: event.target.value })}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => add(entry)}>{t('Add Mark')}</Button>
            <Button size="sm" variant="outline" onClick={() => setEntry(null)}>{t('Cancel')}</Button>
          </div>
        </div>
      ) : !disabled && all.length < 60 ? (
        <button
          ref={trigger}
          type="button"
          aria-label={t('Add Mark')}
          onClick={() => setEntry({ zone: ZONES[0], kind: DAMAGE[0], note: '' })}
          className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-salis-blue bg-card px-3 text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          <Icon name="Plus" size={16} />
          <BiLabel label="Add Mark" inline />
        </button>
      ) : null}
    </div>
  )
}
