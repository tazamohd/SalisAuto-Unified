import { useId, useState } from 'react'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { InspectionMeasurement } from '@/data/repository'
import { INSPECTION_READINGS, type InspectionReadingKey } from './inspection-points'

/** FIX-008 · the figures a technician measured at an inspection point — pad
 *  thickness and tread depth in millimetres, the battery's voltage and state
 *  of charge — and the fields that record them.
 *
 *  A reading is only ever what was typed. A point with a verdict but no figure
 *  says "Not measured" rather than drawing a zero or a dash a reader could take
 *  for one: a pad thickness on a customer's brakes is the one number on this
 *  page no static gate can check. */

/** `250` → `2.5`, grouped and with Latin digits like every other figure in
 *  the app, at most two decimals because values are stored in hundredths. */
function figure(hundredths: number): string {
  return (hundredths / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })
}

/** The unit as the reader's language writes it. `%` is a symbol, not a word. */
function useUnit() {
  const { t } = usePreferences()
  return (unit: string) => (unit === '%' ? '%' : t(unit))
}

/** `2.5 mm`, `82%`. */
export function useFormatReading() {
  const unitOf = useUnit()
  return (key: InspectionReadingKey, hundredths: number) => {
    const unit = INSPECTION_READINGS[key].unit
    return unit === '%' ? `${figure(hundredths)}%` : `${figure(hundredths)} ${unitOf(unit)}`
  }
}

/** Arabic-Indic digits and the Arabic decimal separator, so a reading typed
 *  on an Arabic keyboard is read as the number it is. */
function normalizeDigits(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.')
}

type Parsed = { ok: true; hundredths: number | null } | { ok: false; error: string }

/** What the field holds, as hundredths of the unit: `null` for an empty field
 *  (no reading), or the reason it cannot be saved. */
export function parseReading(key: InspectionReadingKey, raw: string): Parsed {
  return parseHundredths(raw, INSPECTION_READINGS[key].maxHundredths)
}

export function parseHundredths(raw: string, maxHundredths: number): Parsed {
  const text = normalizeDigits(raw)
  if (text === '') return { ok: true, hundredths: null }
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) {
    return { ok: false, error: 'Enter a number with at most two decimals.' }
  }
  const hundredths = Math.round(Number(text) * 100)
  if (hundredths > maxHundredths) {
    return { ok: false, error: 'That reading is higher than this check allows.' }
  }
  return { ok: true, hundredths }
}

/** The readings in a point's row, under its name: the figures, or "Not
 *  measured" once a verdict exists without one. */
export function ReadingSummary({
  keys,
  measurements,
}: {
  keys: readonly InspectionReadingKey[]
  measurements: readonly InspectionMeasurement[]
}) {
  const { t } = usePreferences()
  const format = useFormatReading()
  const given = keys
    .map((key) => measurements.find((entry) => entry.key === key))
    .filter((entry): entry is InspectionMeasurement => Boolean(entry))
  if (given.length === 0) {
    return <span className="text-[11px] text-muted">{t('Not measured')}</span>
  }
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-body">
      {given.map((entry) => (
        <span key={entry.key}>
          {t(INSPECTION_READINGS[entry.key].label)}:{' '}
          <span dir="ltr" className="font-mono font-semibold text-heading">
            {format(entry.key, entry.hundredths)}
          </span>
        </span>
      ))}
    </span>
  )
}

/** One field per reading the point takes. Each saves on blur, like the notes
 *  beside it, and sends the point's whole list so a cleared field removes its
 *  reading. A value the server would refuse is held back with the reason,
 *  never sent. */
export function ReadingFields({
  keys,
  measurements,
  disabled,
  onSave,
}: {
  keys: readonly InspectionReadingKey[]
  measurements: readonly InspectionMeasurement[]
  disabled: boolean
  onSave: (next: InspectionMeasurement[]) => void
}) {
  const { t } = usePreferences()
  const unitOf = useUnit()
  const baseId = useId()
  const stored = (key: InspectionReadingKey) => measurements.find((entry) => entry.key === key)
  const [text, setText] = useState<Record<string, string>>(() =>
    Object.fromEntries(keys.map((key) => [key, stored(key) ? figure(stored(key)!.hundredths) : '']))
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  function commit() {
    const next: InspectionMeasurement[] = []
    const nextErrors: Record<string, string> = {}
    for (const key of keys) {
      const parsed = parseReading(key, text[key] ?? '')
      if (!parsed.ok) nextErrors[key] = parsed.error
      else if (parsed.hundredths !== null) next.push({ key, hundredths: parsed.hundredths })
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    /* Readings this point does not take are kept as they are. */
    const others = measurements.filter((entry) => !keys.includes(entry.key))
    const merged = [...others, ...next]
    const same =
      merged.length === measurements.length &&
      merged.every((entry) => measurements.some((had) => had.key === entry.key && had.hundredths === entry.hundredths))
    if (!same) onSave(merged)
  }

  return (
    <fieldset className="m-0 flex flex-wrap gap-3 border-0 p-0">
      <legend className="mb-1 p-0 text-[11px] font-semibold text-muted">{t('Readings')}</legend>
      {keys.map((key) => {
        const reading = INSPECTION_READINGS[key]
        const id = `${baseId}-${key}`
        const errorId = `${id}-error`
        return (
          <div key={key} className="flex min-w-[140px] flex-1 flex-col gap-1">
            <label htmlFor={id} className="text-[11px] text-body">
              {t(reading.label)} ({unitOf(reading.unit)})
            </label>
            <Input
              id={id}
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              value={text[key] ?? ''}
              disabled={disabled}
              invalid={Boolean(errors[key])}
              aria-describedby={errors[key] ? errorId : undefined}
              onChange={(event) => setText((prev) => ({ ...prev, [key]: event.target.value }))}
              onBlur={commit}
            />
            {errors[key] ? (
              <span id={errorId} role="alert" className="text-[11px] text-salis-orange-ink">
                {t(errors[key])}
              </span>
            ) : null}
          </div>
        )
      })}
    </fieldset>
  )
}
