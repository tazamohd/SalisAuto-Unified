import { cn } from '@/lib/cn'
import { Icon } from './Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

export interface TimelineStep {
  /** lucide icon name. */
  icon: string
  /** English source label — translated at render. */
  label: string
  /** Timestamp for completed steps; omit for pending ones. */
  time?: string
  done: boolean
}

/** Vertical progress rail. Completed steps carry a gradient dot; pending ones
 *  an outlined dot and a "Pending" label. A reached step with no timestamp
 *  says what it is instead: the last reached step is "In progress" while the
 *  work is still open, every one before it "Done". `finished` says the work is
 *  over, so no step is still in progress.
 *
 *  Used by JobDetail and the workshop stage screens. */
export function Timeline({ steps, finished = false }: { steps: readonly TimelineStep[]; finished?: boolean }) {
  const { t } = usePreferences()

  return (
    <ol aria-label={t('Progress')} className="flex list-none flex-col p-0">
      {steps.map((step, index) => {
        const isCurrent = !finished && step.done && (index === steps.length - 1 || !steps[index + 1].done)
        return (
        <li key={step.label} aria-current={isCurrent ? 'step' : undefined} className="flex gap-3.5">
          <div className="flex flex-col items-center">
            <span
              className={cn(
                'flex h-[26px] w-[26px] flex-shrink-0 items-center justify-center rounded-full',
                step.done
                  ? 'bg-salis-gradient text-white'
                  : 'border-[1.5px] border-border-strong bg-inset text-muted'
              )}
            >
              <Icon name={step.icon} size={14} />
            </span>
            {/* The connector stops at the last step so the rail doesn't
                dangle past the final dot. */}
            {index < steps.length - 1 ? (
              <span className="min-h-[24px] w-0.5 flex-1 bg-border" />
            ) : null}
          </div>
          <div className="pb-5">
            <p className="text-sm font-semibold text-heading">{t(step.label)}</p>
            <p className="mt-0.5 text-xs text-muted">{step.time ? t(step.time) : !step.done ? t('Pending') : isCurrent ? t('In progress') : t('Done')}</p>
          </div>
        </li>
        )
      })}
    </ol>
  )
}
