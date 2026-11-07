import { useEffect, type ReactNode } from 'react'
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
 *  steps aside and the page pads for this bar instead.
 *
 *  At desktop width the same actions sit in the page as a right-aligned row
 *  (end-aligned in RTL), not pinned to the viewport. */
export function BottomActionBar({
  secondary,
  children,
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
  className?: string
}) {
  const isMobile = useIsMobile()
  const setActionBars = useMobileChrome()?.setActionBars
  useEffect(() => {
    if (!setActionBars || !isMobile) return
    setActionBars((n) => n + 1)
    return () => setActionBars((n) => n - 1)
  }, [setActionBars, isMobile])

  return (
    <div
      className={cn(
        isMobile
          ? 'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pt-3 pb-[calc(0.75rem+var(--safe-bottom))] ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]'
          : 'flex justify-end',
        className
      )}
    >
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

/** Room the bar takes at the bottom of the page: 52px control, 12px above and
 *  below, the line, and the home-indicator inset. */
export const ACTION_BAR_CLEARANCE = 'calc(4.75rem + 1px + var(--safe-bottom))'
