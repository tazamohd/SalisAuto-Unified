import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PARTS_STAGES, WORKSHOP_STAGES } from './WorkflowStepper'

/** The mobile stage indicator (MASTER §5, §10): a row of segments under the
 *  navy app bar — done blue, current orange, the rest chip — standing in for
 *  the desktop `WorkflowStepper`, which needs more width than a 390 px phone
 *  has. Six segments for the job flow, four for the parts flow.
 *
 *  It is a `progressbar` rather than a list because on a phone it carries one
 *  fact, "step n of 6"; the steps themselves are reached through the screens.
 *  `current` is 1-based, matching the "n of 6" the app bar title prints. A
 *  value outside 1..total renders every segment as not-yet-done and reports
 *  no current value, instead of pretending the job is at step one.
 *
 *  The stage names themselves are kept for assistive technology as a
 *  visually hidden list, so a phone user still hears "Quality Check" and not
 *  only "4 of 6"; `labels` defaults to the job or parts flow by `total`. */
export function StageProgressBar({
  current,
  total = 6,
  labels,
  className,
}: {
  current: number
  total?: number
  labels?: readonly string[]
  className?: string
}) {
  const { t, rtl } = usePreferences()
  const names = labels ?? (total === PARTS_STAGES.length ? PARTS_STAGES : WORKSHOP_STAGES)
  const inRange = Number.isInteger(current) && current >= 1 && current <= total
  // The numerals stay Western Arabic in both languages, as every count in the
  // product does; only the connective is translated.
  const label = inRange ? `${current} ${t('of')} ${total}` : t('Stage not started')

  return (
    <div
      role="progressbar"
      aria-label={t('Job stage')}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={inRange ? current : undefined}
      aria-valuetext={label}
      dir={rtl ? 'rtl' : 'ltr'}
      className={cn('flex w-full gap-1 px-4 py-2', className)}
    >
      {Array.from({ length: total }, (_, index) => {
        const n = index + 1
        const done = inRange && n < current
        const now = inRange && n === current
        return (
          <span
            key={n}
            aria-hidden="true"
            data-state={done ? 'done' : now ? 'current' : 'future'}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors duration-200 motion-reduce:transition-none',
              done ? 'bg-salis-blue' : now ? 'bg-salis-orange' : 'bg-chip'
            )}
          />
        )
      })}
      <ol className="sr-only">
        {names.slice(0, total).map((name, index) => (
          <li key={name} aria-current={inRange && index + 1 === current ? 'step' : undefined}>
            {t(name)}
          </li>
        ))}
      </ol>
    </div>
  )
}
