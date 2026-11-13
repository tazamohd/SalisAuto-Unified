import { useRef, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Bilingual, type BilingualText } from './Bilingual'

/** One inspection item's result (master §5, "Inspection result control"). */
export type InspectionResult = 'ok' | 'monitor' | 'repair'

interface Option {
  value: InspectionResult
  label: BilingualText
  /** SVG path data, drawn as a 24-unit stroke icon. */
  icon: string
  selected: string
  sub: string
}

/* The Arabic is the design's wording, passed explicitly: the dictionary's
 * generic "OK" is «حسناً» (an acknowledgement), not «سليم» (sound, no fault),
 * and an inspection result must say the second. */
const OPTIONS: readonly Option[] = [
  {
    value: 'ok',
    label: { en: 'OK', ar: 'سليم' },
    icon: 'M20 6L9 17l-5-5',
    selected: 'border-salis-blue bg-salis-blue text-white',
    sub: 'text-white',
  },
  {
    value: 'monitor',
    label: { en: 'Monitor', ar: 'مراقبة' },
    icon: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    selected: 'border-border-strong bg-chip text-heading',
    sub: 'text-heading',
  },
  {
    value: 'repair',
    label: { en: 'Needs repair', ar: 'يحتاج إصلاح' },
    icon: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
    selected: 'border-salis-orange bg-salis-orange text-on-orange',
    sub: 'text-on-orange',
  },
]

/** The three-way OK / Monitor / Needs repair control on every inspection and
 *  QC item.
 *
 *  A real radio group: `role="radiogroup"` over three `role="radio"` buttons
 *  with `aria-checked`, one tab stop (roving tabindex), arrow keys move and
 *  select. Arrows follow the screen, not the DOM — in RTL the next option is
 *  to the *left*, so ArrowLeft moves forward, as a sighted keyboard user
 *  expects. Each option carries an icon and its words, so the result never
 *  rests on colour alone (OK is blue fill, Monitor is chip + strong border,
 *  Needs repair is orange with on-orange text — never white on orange).
 *
 *  `size="lg"` is the tablet, gloves-on variant: 64px targets (master §11). */
export function TriStateControl({
  value,
  onChange,
  label,
  size = 'md',
  disabled,
  className,
}: {
  value: InspectionResult | null
  onChange: (next: InspectionResult) => void
  /** Names the group — the inspection item. Translated here (item names that
   *  are record data pass through unchanged). */
  label: string
  size?: 'md' | 'lg'
  disabled?: boolean
  className?: string
}) {
  const { t, rtl } = usePreferences()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const checkedIndex = OPTIONS.findIndex((option) => option.value === value)
  const tabStop = checkedIndex >= 0 ? checkedIndex : 0

  function select(index: number) {
    refs.current[index]?.focus()
    onChange(OPTIONS[index].value)
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft'
    const last = OPTIONS.length - 1
    let next: number | null = null
    if (event.key === forward || event.key === 'ArrowDown') next = index === last ? 0 : index + 1
    else if (event.key === backward || event.key === 'ArrowUp') next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    select(next)
  }

  return (
    <div
      role="radiogroup"
      aria-label={t(label)}
      aria-disabled={disabled || undefined}
      className={cn('flex flex-wrap gap-2', className)}
    >
      {OPTIONS.map((option, index) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === tabStop ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded border-2 font-semibold',
              'transition-colors duration-200 motion-reduce:transition-none',
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
              'disabled:cursor-not-allowed disabled:opacity-60',
              size === 'lg' ? 'min-h-16 px-5 text-base' : 'min-h-11 px-4 text-sm',
              checked ? option.selected : 'border-border bg-card text-heading hover:bg-row-hover',
            )}
          >
            <svg
              width={size === 'lg' ? 22 : 18}
              height={size === 'lg' ? 22 : 18}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-shrink-0"
            >
              <path d={option.icon} />
            </svg>
            <Bilingual en={option.label.en} ar={option.label.ar} inline subClassName={checked ? option.sub : undefined} />
          </button>
        )
      })}
    </div>
  )
}
