import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { localeFor } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'

/** Types whose value the browser renders itself, in a locale of its choosing.
 *  Text inputs show the characters typed; these show a formatted picker. */
const PICKER_TYPES: ReadonlySet<string> = new Set(['date', 'time', 'datetime-local', 'month', 'week'])

export type FieldSize = 'sm' | 'md' | 'lg'

/** Control heights: 44 px by default, 48 px for `lg` (mobile and the
 *  workshop floor, MASTER §5 "Forms"). `sm` is the compact toolbar control,
 *  kept for filter bars that sit beside 36 px buttons. */
export const FIELD_HEIGHTS: Record<FieldSize, string> = {
  sm: 'h-9 text-[13px]',
  md: 'h-11 text-sm',
  lg: 'h-12 text-sm',
}

/** The surface every text-like control shares, so an invalid select and an
 *  invalid input cannot drift apart.
 *
 *  - invalid    2 px Action Orange border (never red — the palette has none)
 *  - autoFilled blue-tint fill with a 1 px brand border: the value came from
 *               a lookup (a VIN decode, a returning customer), not the user
 *  - focus      3 px blue outline, 2 px offset (MASTER §7); no glow shadows
 *
 *  Width is the caller's: a form field fills its column, a toolbar select
 *  sizes to its options. Only colours transition, and reduced motion turns that off too. */
export function fieldSurface({ invalid, autoFilled }: { invalid?: boolean; autoFilled?: boolean }): string {
  return cn(
    'rounded font-action text-heading outline-none',
    'transition-colors duration-200 ease-salis motion-reduce:transition-none',
    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
    'disabled:cursor-not-allowed disabled:opacity-60',
    invalid
      ? 'border-2 border-salis-orange bg-card'
      : autoFilled
        ? 'border border-salis-blue bg-blue-tint'
        : 'border border-border bg-inset focus:border-salis-blue focus:bg-card'
  )
}

/** Text input matching the design's field treatment.
 *
 *  `icon` renders a leading glyph and reserves room for it — positioned with
 *  `inset-inline-start` so it flips under RTL without a second rule. A string
 *  is a lucide icon name: nine screens passed `icon="Search"` and got the word
 *  "Search" printed in the field, in English on an Arabic page too. */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  icon?: ReactNode
  /** Trailing control, e.g. a password visibility toggle. */
  trailing?: ReactNode
  /** Marks the field invalid: `aria-invalid` and the orange border. */
  invalid?: boolean
  /** The value was filled in for the user (blue tint). */
  autoFilled?: boolean
  size?: FieldSize
  /** Older name for `size`; `size` wins when both are given. */
  inputSize?: FieldSize
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { icon, trailing, invalid, autoFilled, size, inputSize, className, ...props },
  ref
) {
  /* A native date/time control is formatted by the browser, which follows the
   * element's `lang` (not the page's in every engine) — audited with the
   * browser in Arabic, an English session's date inputs rendered Arabic-Indic
   * digits (live-audit L4). Pinning the control to the session's own
   * formatting locale keeps it in step with `formatDate`: Latin digits and
   * Gregorian in both languages. An explicit `lang` from the caller wins. */
  const { language } = usePreferences()
  const pickerLang =
    props.lang ?? (props.type && PICKER_TYPES.has(props.type) ? localeFor(language) : undefined)
  return (
    <span className="relative flex items-center">
      {icon ? (
        <span className="pointer-events-none absolute start-3 z-[1] flex text-muted">
          {typeof icon === 'string' ? <Icon name={icon} size={16} /> : icon}
        </span>
      ) : null}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          fieldSurface({ invalid, autoFilled }),
          'w-full px-3.5',
          icon && 'ps-10',
          trailing && 'pe-11',
          FIELD_HEIGHTS[size ?? inputSize ?? 'md'],
          className
        )}
        {...props}
        lang={pickerLang}
      />
      {trailing ? <span className="absolute end-3 flex">{trailing}</span> : null}
    </span>
  )
})
