import { useId } from 'react'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'
import { Button } from './Button'

export interface FilterGroup {
  id: string
  label: string
  icon?: string
  options: readonly string[]
  /** The English source an option is shown as, when the stored value is a code
   *  («tire_service» reads «tire service»). Defaults to the value. */
  optionLabel?: (value: string) => string
}

export interface ActiveFilter {
  groupId: string
  value: string
}

export interface AdvancedFiltersProps {
  groups: readonly FilterGroup[]
  active: readonly ActiveFilter[]
  onSelect: (groupId: string, value: string) => void
  onRemove: (groupId: string, value: string) => void
  onClear: () => void
  className?: string
}

/** Filter groups as rows of toggle pills inside a lined card, with the active
 *  filters repeated underneath as removable chips and a Clear All.
 *
 *  Each group is a labelled `group` (its heading is not a form `<label>` —
 *  there is no single control for it to name). Pills are 44px, blue-tint when
 *  on; no shadows, no gradients. */
export function AdvancedFilters({
  groups,
  active,
  onSelect,
  onRemove,
  onClear,
  className,
}: AdvancedFiltersProps) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const baseId = useId()

  const isActive = (groupId: string, value: string) =>
    active.some((a) => a.groupId === groupId && a.value === value)

  return (
    <div className={cn('flex flex-col gap-4 rounded-lg border border-border bg-card p-4', className)}>
      <div className={cn('flex gap-4', isMobile ? 'flex-col' : '')}>
        {groups.map((group) => {
          const headingId = `${baseId}-${group.id}`
          return (
            <div key={group.id} role="group" aria-labelledby={headingId} className="min-w-0 flex-1">
              <p id={headingId} className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-heading">
                {group.icon ? <Icon name={group.icon} size={14} className="text-muted" /> : null}
                {t(group.label)}
              </p>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => {
                  const selected = isActive(group.id, opt)
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => (selected ? onRemove(group.id, opt) : onSelect(group.id, opt))}
                      className={cn(
                        'min-h-11 cursor-pointer whitespace-nowrap rounded-pill border px-4 text-sm font-semibold transition-colors duration-200',
                        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                        selected
                          ? 'border-blue-tint-border bg-blue-tint text-blue-ink'
                          : 'border-border bg-card text-heading hover:bg-row-hover'
                      )}
                    >
                      {t(group.optionLabel?.(opt) ?? opt)}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {active.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {active.map((a) => {
            const group = groups.find((g) => g.id === a.groupId)
            return (
              <span
                key={`${a.groupId}-${a.value}`}
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-pill border border-blue-tint-border bg-blue-tint ps-3 pe-1 text-xs font-semibold text-blue-ink"
              >
                {group ? `${t(group.label)}: ` : ''}
                {t(group?.optionLabel?.(a.value) ?? a.value)}
                <button
                  type="button"
                  onClick={() => onRemove(a.groupId, a.value)}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-pill border-none bg-transparent p-0 text-inherit hover:bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-salis-blue"
                  aria-label={t('Remove filter')}
                >
                  <Icon name="X" size={12} />
                </button>
              </span>
            )
          })}
          <Button variant="ghost" size="sm" onClick={onClear}>
            {t('Clear All')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
