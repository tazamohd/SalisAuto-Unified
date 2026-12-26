import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useMobileChrome } from './MobileAppBar'

/** Fixed bottom action bar for mobile workshop screens (MASTER §10): raised
 *  surface, line on top, an optional secondary icon button and the screen's
 *  one orange primary action, both 52px.
 *
 *  `children` is the primary action — pass `<Button variant="primary"
 *  size="lg" className="flex-1">`, so its label, loading and disabled states
 *  are the Button's own. While one is mounted inside `AppShell` the tab bar
 *  steps aside and the page pads for this bar instead. In a portal the tabs
 *  stay, so the bar stands on them (`--portal-tabs-h`, which `PortalShell`
 *  measures; 0 with no tabs) and the shell pads the page for both.
 *
 *  At desktop width the same actions sit in the page as a right-aligned row
 *  (end-aligned in RTL), not pinned to the viewport. */
export function BottomActionBar({
  secondary,
  children,
  note,
  className,
}: {
  secondary?: {
    /** Already translated: the button is icon-only. */
    label: string
    icon: string
    onClick: () => void
    disabled?: boolean
  }
  children: ReactNode
  /** Already translated: one line saying what the action waits for or what it
   *  will do: above it on a phone, before it on a desk. */
  note?: ReactNode
  className?: string
}) {
  const isMobile = useIsMobile()
  const setActionBars = useMobileChrome()?.setActionBars
  const hasNote = Boolean(note)
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isMobile || !setActionBars) return
    // Inside `AppShell`, which then pads the page and sets `--bottom-bar-h`
    // for whichever bottom bar is showing.
    setActionBars((n) => n + 1)
    return () => setActionBars((n) => n - 1)
  }, [setActionBars, isMobile])
  useLayoutEffect(() => {
    // Outside it (a portal screen) nothing else owns the variable.
    if (!isMobile || setActionBars) return
    return publishPortalBarHeight(bar.current, hasNote ? NOTED_ACTION_BAR_HEIGHT : ACTION_BAR_HEIGHT)
  }, [setActionBars, isMobile, hasNote])

  return (
    <div
      ref={bar}
      className={cn(
        isMobile
          ? 'fixed inset-x-0 bottom-[var(--portal-tabs-h,0px)] z-30 border-t border-border bg-card pt-3 pb-[calc(0.75rem+max(0px,var(--safe-bottom)_-_var(--portal-tabs-h,0px)))] ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]'
          : 'flex flex-wrap items-center justify-end gap-x-3 gap-y-2',
        className
      )}
    >
      {note ? <div className={isMobile ? 'pb-2 text-center text-xs leading-4' : 'text-[13px]'}>{note}</div> : null}
      <div className={cn('flex items-center gap-3', isMobile ? 'w-full' : '')}>
        {secondary ? (
          <button
            type="button"
            onClick={secondary.onClick}
            disabled={secondary.disabled}
            aria-label={secondary.label}
            className={cn(
              'inline-flex h-13 w-13 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-body',
              'transition-colors duration-200 hover:bg-row-hover motion-reduce:transition-none disabled:cursor-not-allowed disabled:text-muted',
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
            )}
          >
            <Icon name={secondary.icon} size={22} />
          </button>
        ) : null}
        {children}
      </div>
    </div>
  )
}

/** The bar's own height: 52px control, 12px above and below, and the line —
 *  without the home-indicator inset. */
export const ACTION_BAR_HEIGHT = 'calc(4.75rem + 1px)'

/** The same bar with its one-line `note`: 16px of text and 8px under it. */
export const NOTED_ACTION_BAR_HEIGHT = 'calc(6.25rem + 1px)'

/** Room the bar takes at the bottom of the page, inset included. */
export const ACTION_BAR_CLEARANCE = `calc(${ACTION_BAR_HEIGHT} + var(--safe-bottom))`

/** Publish the height of the fixed bar on the bottom edge as
 *  `--bottom-bar-h` on the root element, so fixed layers above it — the
 *  Toast — lift clear of it. The value excludes the safe-area inset, which
 *  those layers add themselves. Returns the cleanup that removes it. */
export function publishBottomBarHeight(height: string): () => void {
  const root = document.documentElement
  root.style.setProperty('--bottom-bar-h', height)
  return () => root.style.removeProperty('--bottom-bar-h')
}

/** The portal's half of the above: the room this bar and the tabs under it take
 *  together, less the inset. The bar is measured, because its note may run to
 *  more than one line; `fallback` stands where nothing can be measured. */
function publishPortalBarHeight(bar: HTMLElement | null, fallback: string): () => void {
  const publish = () => {
    const height = bar?.offsetHeight ? `${bar.offsetHeight}px` : `${fallback} + var(--safe-bottom)`
    publishBottomBarHeight(`calc(${height} + var(--portal-tabs-h, 0px) - var(--safe-bottom))`)
  }
  publish()
  const observer = typeof ResizeObserver === 'undefined' || !bar ? null : new ResizeObserver(publish)
  if (bar) observer?.observe(bar, { box: 'border-box' })
  return () => {
    observer?.disconnect()
    document.documentElement.style.removeProperty('--bottom-bar-h')
  }
}
