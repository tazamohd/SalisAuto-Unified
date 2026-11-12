import { cn } from '@/lib/cn'

/** Selectable pill used for single-choice rows (fuel level) and multi-select
 *  sets (personal belongings).
 *
 *  Renders as a real `radio`/`checkbox` to assistive tech — the prototypes used
 *  bare `<button>`s, so a screen reader announced no group and no selected
 *  state. */
export function Chip({
  label,
  selected,
  onToggle,
  multi,
  className,
}: {
  label: string
  selected: boolean
  onToggle: () => void
  /** `true` for checkbox semantics, `false`/omitted for radio. */
  multi?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onToggle}
      className={cn(
        // Filter chip (MASTER §5): raised surface with a line border, 36px,
        // one line. Selected is the blue fill with white text — on dark too,
        // where a navy selection would vanish into the surface.
        'inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-3.5',
        'font-ui text-[14px] font-semibold leading-5',
        'transition-[color,background-color,border-color] duration-200',
        // A chip is a real radio/checkbox reached by keyboard; without this the
        // selection fill is the only cue and it never moves as you Tab through.
        'focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        'dark:focus-visible:outline-salis-bright',
        selected
          ? 'border-salis-blue bg-salis-blue text-white'
          : 'border-border bg-card text-body hover:border-salis-blue',
        className
      )}
    >
      {label}
    </button>
  )
}

/** Groups chips and announces them as one control. */
export function ChipGroup({
  label,
  multi,
  children,
  className,
}: {
  label: string
  multi?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      role={multi ? 'group' : 'radiogroup'}
      aria-label={label}
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      {children}
    </div>
  )
}
