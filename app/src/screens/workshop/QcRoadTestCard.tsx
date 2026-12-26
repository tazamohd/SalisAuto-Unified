import type { ReactNode } from 'react'
import { BiLabel } from '@/components/ui/BiLabel'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { formatKm } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { StagePanel } from './StageFrame'
import type { RoadTestDraft, RoadTestReading } from './qc-road-test'

/** The board's road-test card: how far the car was driven, what its odometer
 *  read afterwards, and the notes. The two figures are optional. The notes go
 *  with whichever decision is made, and a return cannot go without them. */
export function QcRoadTestCard({
  draft,
  reading,
  checkInKm,
  notes,
  showFigures,
  disabled,
  onDraft,
  onNotes,
}: {
  draft: RoadTestDraft
  reading: RoadTestReading
  checkInKm: number | null
  notes: string
  /** False once a pass is on file: its figures are recorded, and what is left
   *  to write here is why the car goes back after all. */
  showFigures: boolean
  disabled: boolean
  onDraft: (next: RoadTestDraft) => void
  onNotes: (next: string) => void
}) {
  const { t } = usePreferences()
  const odometerProblem = reading.odometerInvalid
    ? t('Enter a whole number of kilometres.')
    : reading.odometerBelowCheckIn
      ? t('Below the reading at check-in.')
      : null

  return (
    <StagePanel icon="Gauge" title="Road test" dual>
      {showFigures ? (
        <div className="grid grid-cols-2 items-start gap-3">
          <Figure
            id="qc-distance"
            label="Distance"
            value={draft.distanceKm}
            inputMode="decimal"
            disabled={disabled}
            problem={reading.distanceInvalid ? t('Enter kilometres, for example 6.4.') : null}
            hint={t('Optional')}
            onChange={(distanceKm) => onDraft({ ...draft, distanceKm })}
          />
          <Figure
            id="qc-odometer-after"
            label="Odometer after"
            value={draft.odometerKm}
            inputMode="numeric"
            disabled={disabled}
            problem={odometerProblem}
            hint={
              checkInKm === null ? (
                t('Optional')
              ) : (
                <>
                  {t('At Check-In')}: <span dir="ltr" className="whitespace-nowrap font-mono">{formatKm(checkInKm)}</span>
                </>
              )
            }
            onChange={(odometerKm) => onDraft({ ...draft, odometerKm })}
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="qc-notes" className="text-heading">
          <BiLabel label="Notes" size="md" inline />
        </label>
        <Textarea
          id="qc-notes"
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          maxLength={2000}
          rows={3}
          disabled={disabled}
          aria-describedby="qc-notes-help"
        />
        <span id="qc-notes-help" className="text-xs text-muted">
          {t('Required to return the car to repair.')}
        </span>
      </div>
    </StagePanel>
  )
}

/** One of the board's two tiles, with the figure typed into it. */
function Figure({
  id,
  label,
  value,
  inputMode,
  disabled,
  problem,
  hint,
  onChange,
}: {
  id: string
  /** English source string. */
  label: string
  value: string
  inputMode: 'decimal' | 'numeric'
  disabled: boolean
  /** Already translated: what is wrong with what was typed. */
  problem: string | null
  hint: ReactNode
  onChange: (next: string) => void
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-heading">
        <BiLabel label={label} size="sm" />
      </label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        dir="ltr"
        inputMode={inputMode}
        disabled={disabled}
        invalid={problem !== null}
        aria-describedby={`${id}-help`}
        className="font-mono"
        trailing={<span dir="ltr" translate="no" className="font-mono text-xs font-semibold text-muted">km</span>}
      />
      {problem ? (
        <span id={`${id}-help`} className="flex items-start gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={14} className="mt-px flex-shrink-0" />
          {problem}
        </span>
      ) : (
        <span id={`${id}-help`} className="text-xs text-muted">{hint}</span>
      )}
    </div>
  )
}
