import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BiLabel, useBiLabel } from './BiLabel'
import { Icon } from './Icon'

export const QC_ITEMS = [
  { key: 'road_test', label: 'Road test' },
  { key: 'no_warning_lights', label: 'No warning lights' },
  { key: 'fluid_levels', label: 'Fluid levels correct' },
  { key: 'wheel_nut_torque', label: 'Wheel nuts torqued to spec' },
  { key: 'no_leaks', label: 'No leaks' },
  { key: 'clean_no_new_damage', label: 'Clean, no new damage' },
] as const

export type QcKey = (typeof QC_ITEMS)[number]['key']
export type QcAnswer = { result: 'pass' | 'fail'; reason: string }
export type QcAnswers = Partial<Record<QcKey, QcAnswer>>

export interface QcResult {
  answers: QcAnswers
  passed: number
  total: number
  /** Every failed item has a reason written. */
  reasonsComplete: boolean
  /** Six of six passed: the only state in which the car may be released. */
  canRelease: boolean
}

/** The QC rule in one place: six items, all must pass, and a fail without a
 *  reason is not a recorded answer. */
export function evaluateQc(answers: QcAnswers): QcResult {
  const passed = QC_ITEMS.filter((i) => answers[i.key]?.result === 'pass').length
  const reasonsComplete = QC_ITEMS.every((i) => {
    const a = answers[i.key]
    return a?.result !== 'fail' || a.reason.trim() !== ''
  })
  return { answers, passed, total: QC_ITEMS.length, reasonsComplete, canRelease: passed === QC_ITEMS.length }
}

const FOCUS =
  'peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-salis-blue'

/** The six-point quality check before delivery.
 *
 *  Each item is pass or fail; a fail asks for its reason. The result is emitted
 *  on every change. There is no release control until all six pass: below 6/6
 *  the component says what is outstanding and renders nothing to press. */
export function QcChecklist({
  defaultValue,
  onResult,
  onRelease,
  readOnly,
  className,
}: {
  defaultValue?: QcAnswers
  onResult?: (result: QcResult) => void
  /** Shown only at 6/6. */
  onRelease?: () => void
  readOnly?: boolean
  className?: string
}) {
  const { t } = usePreferences()
  const [answers, setAnswers] = useState<QcAnswers>(defaultValue ?? {})
  const result = useMemo(() => evaluateQc(answers), [answers])
  useEffect(() => {
    onResult?.(result)
    // `onResult` is the screen's callback; re-emit on a new answer set only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  const set = (key: QcKey, answer: QcAnswer) => setAnswers((prev) => ({ ...prev, [key]: answer }))
  return (
    <section aria-label={t('Quality check')} className={cn('flex flex-col gap-3 rounded-lg border border-border bg-card p-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <BiLabel label="Quality check" size="md" />
        <p role="status" className="m-0 inline-flex h-7 items-center rounded-full bg-chip px-3 text-xs font-semibold text-body">
          <span dir="ltr" className="font-mono">{result.passed}/{result.total}</span>
        </p>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {QC_ITEMS.map((item) => (
          <QcRow key={item.key} item={item} answer={answers[item.key]} disabled={!!readOnly} onChange={(a) => set(item.key, a)} />
        ))}
      </ul>
      {result.canRelease ? (
        onRelease && !readOnly ? (
          <button
            type="button"
            onClick={onRelease}
            className="h-11 w-fit rounded bg-salis-orange px-5 text-sm font-semibold text-on-orange focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
          >
            {t('Release for delivery')}
          </button>
        ) : null
      ) : (
        <p className="m-0 flex items-center gap-2 text-sm text-orange-ink">
          <Icon name="Lock" size={16} />
          <span>{t('All six checks must pass before the car can be released.')}</span>
        </p>
      )}
    </section>
  )
}

function QcRow({
  item,
  answer,
  disabled,
  onChange,
}: {
  item: (typeof QC_ITEMS)[number]
  answer: QcAnswer | undefined
  disabled: boolean
  onChange: (a: QcAnswer) => void
}) {
  const { t } = usePreferences()
  const name = useBiLabel(item.label)
  const failed = answer?.result === 'fail'
  const reasonMissing = failed && answer.reason.trim() === ''
  const option = (result: 'pass' | 'fail') => {
    const on = answer?.result === result
    return (
      <label className="relative">
        <input
          type="radio"
          name={`qc-${item.key}`}
          value={result}
          checked={on}
          disabled={disabled}
          onChange={() => onChange({ result, reason: answer?.reason ?? '' })}
          className="peer sr-only"
        />
        <span
          className={cn(
            'inline-flex h-11 min-w-20 cursor-pointer items-center justify-center gap-1.5 rounded border px-4 text-sm font-semibold',
            FOCUS,
            on && result === 'pass' && 'border-salis-blue bg-salis-blue text-white',
            on && result === 'fail' && 'border-salis-orange bg-salis-orange text-on-orange',
            !on && 'border-border-strong bg-card text-body',
            disabled && 'cursor-not-allowed opacity-70'
          )}
        >
          <Icon name={result === 'pass' ? 'Check' : 'X'} size={16} strokeWidth={3} />
          {t(result === 'pass' ? 'Pass' : 'Fail')}
        </span>
      </label>
    )
  }
  return (
    <li className="flex flex-col gap-2 border-b border-border py-2.5 last:border-b-0">
      <div role="radiogroup" aria-label={name.both} className="flex flex-wrap items-center justify-between gap-3">
        <BiLabel label={item.label} size="md" />
        <div className="flex gap-2">
          {option('pass')}
          {option('fail')}
        </div>
      </div>
      {failed ? (
        <div className="flex flex-col gap-1">
          <input
            type="text"
            aria-label={`${t('Reason')} · ${name.primary}`}
            aria-invalid={reasonMissing}
            value={answer.reason}
            disabled={disabled}
            onChange={(e) => onChange({ result: 'fail', reason: e.target.value })}
            className={cn(
              'h-11 w-full rounded border bg-card px-3 text-sm text-body focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
              reasonMissing ? 'border-salis-orange' : 'border-border-strong'
            )}
          />
          {reasonMissing ? <p className="m-0 text-xs text-orange-ink">{t('A reason is required')}</p> : null}
        </div>
      ) : null}
    </li>
  )
}
