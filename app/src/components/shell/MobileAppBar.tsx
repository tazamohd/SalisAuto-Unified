import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What a screen tells the mobile chrome about itself. */
export interface MobileAppBarState {
  /** Shown in the app bar instead of the nav label. Already translated. */
  title?: string
  /** Under the title — the workshop screens' «2 من 6 · 2 of 6». */
  caption?: string
}

interface MobileChrome {
  bar: MobileAppBarState | null
  setBar: (state: MobileAppBarState | null) => void
  /** How many `BottomActionBar`s are mounted. Non-zero hides the tab bar: a
   *  detail screen's action bar takes the bottom edge (MASTER §10). */
  actionBars: number
  setActionBars: (update: (n: number) => number) => void
}

const MobileChromeContext = createContext<MobileChrome | null>(null)

/** Held by `AppShell`, which draws the bars these values describe. */
export function MobileChromeProvider({ children }: { children: ReactNode }) {
  const [bar, setBar] = useState<MobileAppBarState | null>(null)
  const [actionBars, setActionBars] = useState(0)
  const value = useMemo(() => ({ bar, setBar, actionBars, setActionBars }), [bar, actionBars])
  return <MobileChromeContext.Provider value={value}>{children}</MobileChromeContext.Provider>
}

export function useMobileChrome(): MobileChrome | null {
  return useContext(MobileChromeContext)
}

/** Set the app bar's title and caption for as long as the calling screen is
 *  mounted. Outside `AppShell` (a portal, a print view) it does nothing. */
export function useMobileAppBar({ title, caption }: MobileAppBarState): void {
  const setBar = useContext(MobileChromeContext)?.setBar
  useEffect(() => {
    if (!setBar) return
    setBar({ title, caption })
    return () => setBar(null)
  }, [setBar, title, caption])
}

const NAVY_BUTTON = cn(
  'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white',
  'transition-colors duration-200 hover:bg-white/10 motion-reduce:transition-none',
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'
)

/** Navy mobile app bar (Dashboard.Mobile.dc.html, MASTER §10): 56px plus the
 *  status-bar inset, back · title + caption · actions · overflow.
 *
 *  With no `title` it shows the wordmark, as the mobile dashboard does. The
 *  back arrow points the way back in the reading direction — right in RTL. */
export function MobileAppBar({
  title,
  caption,
  onBack,
  actions,
  onOverflow,
  overflowLabel,
  overflowIcon = 'Menu',
  overflowExpanded,
  overflowControls,
}: MobileAppBarState & {
  onBack?: () => void
  /** Icon buttons between the title and the overflow (search, notifications). */
  actions?: ReactNode
  onOverflow?: () => void
  /** Required with `onOverflow`: the button is icon-only. Already translated. */
  overflowLabel?: string
  overflowIcon?: string
  overflowExpanded?: boolean
  overflowControls?: string
}) {
  const { t, rtl } = usePreferences()
  return (
    <header
      className={cn(
        'relative z-[5] flex h-topbar-safe flex-shrink-0 items-center gap-2 bg-salis-navy pt-safe-top text-white',
        'ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]'
      )}
    >
      {onBack ? (
        <button type="button" onClick={onBack} aria-label={t('Back')} className={NAVY_BUTTON}>
          <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={20} />
        </button>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        {title ? (
          /* Not an <h1>: the screen's own page header is the page's heading, and a
             second one here would give every mobile page two. */
          <span className="truncate font-display text-base font-bold leading-6">{title}</span>
        ) : (
          <span dir="ltr" lang="en" className="self-start font-display text-lg font-bold leading-6 tracking-[0.04em]">
            SALIS <span className="text-salis-bright">AUTO</span>
          </span>
        )}
        {caption ? <span className="truncate text-xs leading-4 text-white/70">{caption}</span> : null}
      </div>
      {actions}
      {onOverflow && overflowLabel ? (
        <button
          type="button"
          onClick={onOverflow}
          aria-label={overflowLabel}
          aria-expanded={overflowExpanded}
          aria-controls={overflowControls}
          className={NAVY_BUTTON}
        >
          <Icon name={overflowIcon} size={20} />
        </button>
      ) : null}
    </header>
  )
}

/** A 44px icon button styled for the navy bar, for `actions`. */
export function MobileAppBarButton({
  label,
  icon,
  onClick,
}: {
  /** Already translated. */
  label: string
  icon: string
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={NAVY_BUTTON}>
      <Icon name={icon} size={20} />
    </button>
  )
}
