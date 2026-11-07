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
  // Hover deepens the ink in light and lightens it in dark, via the one token
  // that knows which theme it is in. It used to hover to --salis-orange-hover,
  // a *brighter* orange: in light that moved away from the deepened ink
  // instead of further into it, in dark it darkened a fill that should lift,
  // and it flipped the label from white to dark ink in the middle of a hover
  // on a destructive control. Same bug, and the same fix, as
  // Modal's DESTRUCTIVE_BUTTON — which is what the app actually uses today;
  // this variant has no call sites, and the two should not disagree if one
  // ever appears.
  destructive:
    'border border-salis-orange-ink bg-salis-orange-ink text-white ' +
    'hover:border-salis-orange-ink-hover hover:bg-salis-orange-ink-hover ' +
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
  /** In flight: shows the spinner, keeps the width, and refuses further
   *  clicks. See the note on `aria-disabled` below for why this is not the
   *  `disabled` attribute. */
  loading?: boolean
  /** Replaces the label while loading ("Saving…"). Omitted, the spinner sits
   *  alone over the button's own width. */
  loadingLabel?: string
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    className,
    type = 'button',
    loading,
    loadingLabel,
    children,
    onClick,
    disabled,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      // `aria-disabled`, not `disabled`. Two reasons, both from the artboard:
      // the loading button keeps its orange fill, where `disabled` would swap
      // it for the chip fill and muted ink and read as "you cannot do this"
      // rather than "this is happening"; and a `disabled` button drops out of
      // the tab order, so a keyboard user who pressed Enter on it loses their
      // place mid-submit and a screen reader goes quiet. This keeps focus and
      // announces busy, and the click guard below is what actually prevents
      // the second submit.
      aria-disabled={loading || disabled || undefined}
      aria-busy={loading || undefined}
      disabled={disabled}
      // Dropping `onClick` is not enough on its own: this is usually
      // `type="submit"`, and a click on a submit button that is not natively
      // `disabled` still submits its form, handler or no handler. Preventing
      // the default on the click is what actually stops the second save — a
      // test caught this firing `onSubmit` twice.
      onClick={
        loading
          ? (event) => {
              event.preventDefault()
              event.stopPropagation()
            }
          : onClick
      }
      className={cn(
        'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded font-action font-semibold',
        'cursor-pointer transition-colors duration-200 ease-salis',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:pointer-events-none',
        loading && 'cursor-progress',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <>
          {/* The label stays in the layout, invisible, so the button keeps the
              width it had — "Loading keeps the button width fixed so nothing
              shifts" (States.dc.html §5). Measuring and pinning a pixel width
              would do the same thing and go stale on a font swap. */}
          <span aria-hidden className="invisible inline-flex items-center gap-2">
            {children}
          </span>
          <span className="absolute inset-0 inline-flex items-center justify-center gap-2">
            <span
              aria-hidden
              className="h-3.5 w-3.5 flex-shrink-0 animate-spinner rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
            />
            {loadingLabel}
          </span>
        </>
      ) : (
        children
      )}
    </button>
  )
})
