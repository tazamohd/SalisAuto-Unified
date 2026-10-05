import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]'

/** A container that scrolls sideways, reachable from the keyboard.
 *
 *  A wide table on a narrow screen scrolls inside its card, and a scroller
 *  with nothing focusable inside it — a read-only table is exactly that — can
 *  only be moved with a mouse or a finger. axe reports it as
 *  `scrollable-region-focusable` (WCAG 2.1.1, serious).
 *
 *  So the region takes a tab stop exactly when it needs one: when its content
 *  is wider than it is, and nothing inside can take focus and carry the scroll
 *  with it. A table whose rows open on Enter is already reachable row by row,
 *  and one that fits its card has nothing to scroll; an extra stop in either
 *  would be one more Tab for nothing. Re-measured on resize, since rotating a
 *  tablet is what turns a table that fits into one that does not.
 *
 *  The region role and label are what a screen reader announces when focus
 *  lands there — a bare focusable `div` would be announced as nothing at all.
 *  `label` is an English key, translated here like every shared component's. */
export function ScrollRegion({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  const ref = useRef<HTMLDivElement>(null)
  const [needsStop, setNeedsStop] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    /* Any overflow at all, on either axis — `overflow-x: auto` computes the
     * other axis to `auto` too, so a calendar whose last chip hangs a few
     * pixels below the grid scrolls vertically. axe counts a region scrollable
     * from its first pixel, and a small scroll is still one the keyboard
     * cannot make. */
    const measure = () =>
      setNeedsStop(
        (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) &&
          !el.querySelector(FOCUSABLE),
      )
    measure()
    if (typeof ResizeObserver === 'undefined') return
    /* The region and what it holds: a calendar filling in after its data
     * loads changes the content's width and not the region's. */
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  })

  return (
    <div
      ref={ref}
      role="region"
      aria-label={t(label)}
      tabIndex={needsStop ? 0 : undefined}
      className={cn(
        'overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-salis-blue',
        className,
      )}
    >
      {children}
    </div>
  )
}
