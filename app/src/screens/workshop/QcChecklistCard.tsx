import type { QcChecklistItem } from '@contract'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { biLabelBoth } from '@/components/ui/BiLabel'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
import { StagePanel } from './StageFrame'

/** The board's checklist: the count, the bar that follows it, and one tick box
 *  per point. A tick is what the record holds, so the card shows exactly what
 *  will be saved: ticked is passed, and anything else is not. */
export function QcChecklistCard({
  items,
  checked,
  disabled,
  onToggle,
}: {
  items: readonly QcChecklistItem[]
  checked: Readonly<Record<string, boolean>>
  disabled: boolean
  onToggle: (key: string) => void
}) {
  const { t, rtl, ar } = usePreferences()
  const isMobile = useIsMobile()
  const done = items.filter((item) => checked[item.key]).length

  return (
    <StagePanel
      icon="ClipboardCheck"
      title="Checklist"
      dual
      action={
        <span dir="ltr" className="font-mono text-sm font-semibold text-salis-blue-ink">
          {done} / {items.length}
        </span>
      }
    >
      {isMobile ? null : (
        <div
          role="progressbar"
          aria-label={t('QC progress')}
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
          className="h-2 overflow-hidden rounded-full bg-chip"
        >
          <div
            className="h-full rounded-full bg-salis-blue transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${(done / items.length) * 100}%` }}
          />
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((item) => {
          const on = Boolean(checked[item.key])
          /* The garage's own Arabic wording where it gave one, else the
           * dictionary's; a point with neither shows its one line once. */
          const arabic = item.labelAr || ar(item.label)
          const primary = rtl ? arabic : item.label
          const secondary = rtl ? item.label : arabic
          return (
            <li key={item.key}>
              <label
                className={cn(
                  'flex items-center gap-4 rounded-lg border border-solid px-4 py-2 transition-colors duration-200 motion-reduce:transition-none',
                  isMobile ? 'min-h-15' : 'min-h-14',
                  on ? 'border-blue-tint-border bg-blue-tint' : 'border-border bg-card',
                  disabled ? 'cursor-not-allowed' : 'cursor-pointer',
                )}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={disabled}
                  onChange={() => onToggle(item.key)}
                  className={cn(
                    'm-0 flex-shrink-0 accent-salis-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    isMobile ? 'h-6 w-6' : 'h-[22px] w-[22px]',
                  )}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold text-heading">{primary}</span>
                  {secondary === primary ? null : (
                    <span aria-hidden="true" lang={rtl ? 'en' : 'ar'} className="text-xs text-muted">
                      {secondary}
                    </span>
                  )}
                </span>
                {isMobile ? null : (
                  /* The box already says it; the chip is for the eye. */
                  <span aria-hidden="true" className="flex-shrink-0">
                    <StatusChip tone={on ? 'done' : 'neutral'}>{biLabelBoth(on ? 'Done' : 'Pending', rtl, ar)}</StatusChip>
                  </span>
                )}
              </label>
            </li>
          )
        })}
      </ul>
    </StagePanel>
  )
}
