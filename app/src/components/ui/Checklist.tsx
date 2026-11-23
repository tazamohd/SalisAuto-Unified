import { cn } from '@/lib/cn'
import { Icon } from './Icon'
import { biLabelBoth } from './BiLabel'
import { usePreferences } from '@/providers/PreferencesProvider'

export interface ChecklistItem {
  /** English source label. */
  label: string
  /** What `checked` and `onToggle` key the row by. Defaults to the label; a
   *  screen whose labels change with the language (the QC checklist shows the
   *  garage's own Arabic wording) passes a stable id so a tick survives a
   *  language switch and two rows sharing a label stay two answers. */
  id?: string
  /** Optional lucide icon shown before the label. */
  icon?: string
}

/** Tick-list used by the QC and delivery gates.
 *
 *  Renders real checkboxes — the prototypes used `<button>` with a styled
 *  `<span>`, which announced nothing to a screen reader on a screen whose whole
 *  purpose is recording that someone verified each line. */
export function Checklist({
  items,
  checked,
  onToggle,
  dual,
  statusLabels,
  disabled,
}: {
  items: readonly ChecklistItem[]
  checked: Readonly<Record<string, boolean>>
  onToggle: (id: string) => void
  /** Draw each label the way the Workshop Flow canvas does — both languages,
   *  the session's first, joined by a middle dot on the one line a checklist
   *  row has. Off by default; a screen opts in when its board is ported. */
  dual?: boolean
  /** The status chip the QC board draws beside every row: `on` when the row
   *  is ticked, `off` when it is not. The chip states what the checkbox
   *  already says, so it renders outside the `<label>` — a screen reader is
   *  told a row is checked once, not twice. */
  statusLabels?: { on: string; off: string }
  /** Set for a stage or role that cannot record an answer. The checkboxes stay
   *  visible — the checklist is what the gate is judging — but they refuse
   *  input rather than pretending a tick means anything. */
  disabled?: boolean
}) {
  const { t, rtl, ar } = usePreferences()

  return (
    <div className="flex flex-col">
      {items.map((item) => {
        const id = item.id ?? item.label
        const on = !!checked[id]
        return (
          <div
            key={id}
            className="flex items-center gap-2.5 border-b border-border py-2.5 last:border-b-0"
          >
            <label className={cn('flex min-w-0 flex-1 items-center gap-2.5', disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer')}>
              <input
                type="checkbox"
                checked={on}
                disabled={disabled}
                onChange={() => onToggle(id)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[4px] transition-all duration-150',
                  // The real checkbox is visually hidden, so the tick box has to
                  // wear the focus ring for a keyboard user to see where they are.
                  'peer-focus-visible:ring-2 peer-focus-visible:ring-salis-blue peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card',
                  on
                    ? 'border-none bg-salis-gradient text-white'
                    : 'border-[1.5px] border-border-strong bg-inset text-transparent'
                )}
              >
                <Icon name="Check" size={12} strokeWidth={3} />
              </span>
              {item.icon ? <Icon name={item.icon} size={14} className="text-muted" /> : null}
              <span className={cn('min-w-0 text-[13px]', on ? 'text-heading' : 'text-body')}>
                {dual ? biLabelBoth(item.label, rtl, ar) : t(item.label)}
              </span>
            </label>
            {statusLabels ? (
              <span
                className={cn(
                  'inline-flex flex-shrink-0 items-center rounded-full px-2 py-0.5 font-action text-[10px] font-semibold',
                  on ? 'bg-tint-blue text-salis-blue' : 'bg-inset text-muted'
                )}
              >
                {biLabelBoth(on ? statusLabels.on : statusLabels.off, rtl, ar)}
              </span>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

/** `checked` map → how many of `items` are ticked. */
export function countChecked(
  items: readonly ChecklistItem[],
  checked: Readonly<Record<string, boolean>>
): number {
  return items.filter((item) => checked[item.id ?? item.label]).length
}
