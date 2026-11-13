import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Bilingual } from './Bilingual'

export interface BulkAction {
  /** English source string, translated here. */
  label: string
  onClick: () => void
  disabled?: boolean
}

const ON_NAVY_FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'

/** The navy bar that replaces a table's toolbar while rows are selected
 *  (master §5: "bulk select = checkbox column + navy action bar").
 *
 *  «n محددة · selected», the actions, and Clear. Actions are data, not a node
 *  slot, so every bulk bar draws the same on-navy buttons; the focus ring is
 *  blue-bright, the master's ring colour on navy (§7). It is a labelled
 *  `region` so a screen reader can find it after ticking a row. */
export function BulkActionBar({
  count,
  actions,
  onClear,
  className,
}: {
  count: number
  actions: readonly BulkAction[]
  onClear: () => void
  className?: string
}) {
  const { t } = usePreferences()
  if (count <= 0) return null
  return (
    <div
      role="region"
      aria-label={t('Bulk actions')}
      className={cn(
        'flex flex-wrap items-center gap-3 bg-salis-navy px-6 py-3 text-white',
        className,
      )}
    >
      <span className="flex items-baseline gap-1.5 text-sm font-semibold" aria-live="polite">
        <span dir="ltr" className="font-mono">
          {count}
        </span>
        <Bilingual en="selected" ar="محددة" inline subClassName="text-white/80" />
      </span>
      <span className="flex-1" />
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          className={cn(
            'h-11 rounded border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white',
            'transition-colors duration-200 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60',
            ON_NAVY_FOCUS,
          )}
        >
          {t(action.label)}
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className={cn(
          'h-11 rounded border-0 bg-transparent px-3 text-sm text-white/80 transition-colors duration-200 hover:text-white',
          ON_NAVY_FOCUS,
        )}
      >
        {t('Clear')}
      </button>
    </div>
  )
}
