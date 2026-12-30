import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from './Icon'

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
    /* No `outline-none` / `outline-hidden` here: both set `--tw-outline-style: none`,
     * which the `focus-visible:outline` ring below reads, so the ring vanished. */
    'rounded font-action text-heading',
    'transition-colors duration-200 ease-salis motion-reduce:transition-none',
    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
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
          /* A number or a phone keeps its own LTR inside the Arabic page, so its
             start is the page's end: pad the side the adornment is really on. */
          props.dir === 'ltr' && icon && 'rtl:pe-10 rtl:ps-3.5',
          props.dir === 'ltr' && trailing && 'rtl:ps-12',
          props.dir === 'ltr' && trailing && !icon && 'rtl:pe-3.5',
          FIELD_HEIGHTS[size ?? inputSize ?? 'md'],
          className
        )}
        {...props}
      />
      {trailing ? <span className="absolute end-3 flex">{trailing}</span> : null}
    </span>
  )
})
