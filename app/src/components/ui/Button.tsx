import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

/** The button treatments the design system draws, and their states.
 *
 *  - `primary`     — the orange call to action. One per view: it is the thing
 *                    the screen exists to let you do. Carries `on-orange` ink,
 *                    never white — white on the brand orange is 2.8:1.
 *  - `secondary`   — card-coloured, hairline border. Cancel, Back, Keep it.
 *  - `outline`     — blue rule and blue label. Retry, and the recovery action
 *                    in an error state, where orange would compete with the
 *                    orange error mark beside it.
 *  - `ghost`       — label only until hovered. Inline/tertiary.
 *  - `subtle`      — toolbar chip: bordered, fills with the blue tint on hover.
 *  - `destructive` — deepened orange fill. Cancel a job, delete a record.
 *
 *  Focus is a 3px outline offset 2px rather than a ring, because these sit on
 *  the navy sidebar and on orange fills as well as on cards, and an outline
 *  that ignores the background is the only one visible on all three.
 *
 *  Disabled states are the chip fill with muted ink, and they are not
 *  self-explanatory: say why nearby ("Add the dash photo to continue"). */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'subtle'
  | 'destructive'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'border border-salis-orange bg-salis-orange text-on-orange ' +
    'hover:border-salis-orange-hover hover:bg-salis-orange-hover ' +
    'disabled:border-border disabled:bg-chip disabled:text-muted',
  secondary:
    'border border-border bg-card text-body ' +
    'hover:border-salis-blue hover:bg-page ' +
    'disabled:border-dashed disabled:bg-page disabled:text-muted',
  outline:
    'border border-salis-blue bg-card text-salis-blue ' +
    'hover:bg-blue-tint ' +
    'disabled:border-border disabled:bg-chip disabled:text-muted',
  ghost:
    'border border-transparent bg-transparent text-salis-blue ' +
    'hover:bg-blue-tint disabled:text-muted',
  subtle:
    'border border-border bg-card text-body ' +
    'hover:border-salis-blue hover:bg-blue-tint hover:text-salis-blue-ink ' +
    'disabled:bg-chip disabled:text-muted',
  destructive:
    'border border-salis-orange-ink bg-salis-orange-ink text-white ' +
    'hover:bg-salis-orange-hover hover:border-salis-orange-hover hover:text-on-orange ' +
    'disabled:border-border disabled:bg-chip disabled:text-muted',
}

/** Heights are the design system's control sizes, and the smallest is still a
 *  40px target — `touch-min` territory. There is no 32px button. */
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-btn-sm px-3.5 text-label',
  md: 'h-btn px-5 text-label',
  lg: 'h-btn-lg px-6 text-copy font-semibold',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded font-action font-semibold',
        'cursor-pointer transition-colors duration-200 ease-salis',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:pointer-events-none',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  )
})
