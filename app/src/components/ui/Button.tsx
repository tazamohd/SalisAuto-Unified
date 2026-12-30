import { forwardRef, type ButtonHTMLAttributes, type MouseEvent } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from './Icon'

/** Button treatments of the Workshop Flow design (MASTER §5, §7).
 *
 *  - `primary`     — orange fill, on-orange text. One per view.
 *  - `secondary`   — raised surface, line border, ink text.
 *  - `ghost`       — text-only, link blue. Tertiary action.
 *  - `destructive` — orange-ink fill and white text (light), orange fill and
 *                    on-orange text (dark). Only inside a confirm dialog.
 *
 *  `outline` and `subtle` are the previous names of the secondary treatment
 *  and render it, so the existing call sites keep compiling and move to the
 *  design without an edit.
 *
 *  Flat: no gradient, no shadow, no lift. Hover and press change brightness
 *  only; transitions touch colour, background, border and filter, never
 *  layout. */
export type ButtonVariant = 'primary' | 'blue' | 'secondary' | 'outline' | 'subtle' | 'ghost' | 'destructive'
export type ButtonSize = 'sm' | 'md' | 'lg'

/** Brightness on hover/press: darker on light surfaces, lighter on dark. */
const FILLED_FEEDBACK =
  'hover:brightness-[.96] active:brightness-[.92] dark:hover:brightness-[1.12] dark:active:brightness-[.92]'

const SECONDARY =
  'border border-border bg-card text-body hover:border-salis-blue hover:bg-page ' +
  'disabled:border-dashed disabled:bg-chip'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `border-none bg-salis-orange text-on-orange ${FILLED_FEEDBACK} disabled:bg-chip`,
  /** Solid brand blue, for an action that sits beside the view's one
   *  orange (a card's confirm under a Book bar). */
  blue: `border-none bg-salis-blue text-white ${FILLED_FEEDBACK} disabled:bg-chip`,
  secondary: SECONDARY,
  outline: SECONDARY,
  subtle: SECONDARY,
  ghost: 'border-none bg-transparent text-link hover:bg-blue-tint active:brightness-[.92] disabled:bg-transparent',
  destructive:
    'border-none bg-orange-ink text-white dark:bg-salis-orange dark:text-on-orange ' +
    `${FILLED_FEEDBACK} disabled:bg-chip dark:disabled:bg-chip dark:disabled:text-muted`,
}

/** Spinner ring colour per variant. The ring is drawn in `currentColor`, so
 *  on a filled button it is the label colour (on-orange on orange, as on the
 *  States board) and the light treatments set brand blue. */
const SPINNER: Record<ButtonVariant, string> = {
  primary: '',
  blue: '',
  secondary: 'text-salis-blue',
  outline: 'text-salis-blue',
  subtle: 'text-salis-blue',
  ghost: '',
  destructive: '',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-11 px-5 text-[14px]',
  lg: 'h-13 px-6 text-[15px]',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Busy: shows a spinner over the label and ignores clicks, keeping the
   *  button's width so nothing beside it shifts. The label stays in the
   *  accessibility tree, so the button keeps its name while `aria-busy`. */
  loading?: boolean
  /** Leading glyph (a lucide icon name), shown while the button is idle. */
  icon?: string
  /** English source string shown in place of the label while `loading`;
   *  without it the label stays, hidden, so the width holds. */
  loadingLabel?: string
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', className, type = 'button', icon, loading = false, loadingLabel, onClick, children, ...props },
  ref
) {
  const { t } = usePreferences()
  /* Not `disabled`: a disabled button drops focus and paints the disabled
   * treatment, and a busy button is neither. The click is swallowed instead —
   * including the form submission a `type="submit"` click would start. */
  const handleClick = loading
    ? (event: MouseEvent<HTMLButtonElement>) => event.preventDefault()
    : onClick
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      aria-busy={loading || props['aria-busy'] || undefined}
      aria-disabled={loading ? true : props['aria-disabled']}
      onClick={handleClick}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-ui font-semibold',
        'cursor-pointer transition-[color,background-color,border-color,filter] duration-200 ease-salis',
        'focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
        'dark:focus-visible:outline-salis-bright',
        // Disabled is a colour change, not a fade: the label must stay legible
        // so the reason shown beside it can be read against it.
        'disabled:pointer-events-none disabled:text-muted disabled:filter-none',
        VARIANTS[variant],
        SIZES[size],
        loading && 'cursor-progress',
        className
      )}
    >
      {loading && loadingLabel ? (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none',
              SPINNER[variant]
            )}
          />
          {t(loadingLabel)}
        </>
      ) : loading ? (
        <>
          <span className="inline-flex items-center justify-center gap-2 opacity-0">{children}</span>
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
            <span
              className={cn(
                'size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none',
                SPINNER[variant]
              )}
            />
          </span>
        </>
      ) : (
        <>
          {icon ? <Icon name={icon} size={16} /> : null}
          {children}
        </>
      )}
    </button>
  )
})
