import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { pushBackHandler } from '@/lib/back-stack'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '@/components/ui/Icon'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { MobileHeader } from './MobileShell'
import { MobileNavProvider, ownsMobileChrome } from './mobile-chrome'

/** The one shell for every operational screen.
 *
 *  In the design this markup was copy-pasted into all 191 desktop files; the
 *  handoff explicitly asks for a single `AppShell` to replace them (README §5).
 *  Below 860px the sidebar becomes an overlay drawer, which is what the
 *  `.Mobile.dc.html` variants did. */
export function AppShell({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { pathname } = useLocation()

  /** A ported workshop-flow screen draws its own navy header, tab bar and
   *  action bar, which have to sit outside the scrolling body. See
   *  `mobile-chrome.tsx` for why this is keyed to the route rather than set by
   *  the screen, and why it leaves the tablet gate's contract intact. */
  const screenOwnsChrome = isMobile && ownsMobileChrome(pathname)

  // A drawer left open across a navigation would cover the screen you just
  // asked for.
  useEffect(() => setDrawerOpen(false), [pathname])

  const drawerRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  const handleDrawerKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDrawerOpen(false); return }
      if (e.key !== 'Tab') return
      const el = drawerRef.current
      if (!el) return
      const focusable = el.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus() }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    },
    [],
  )

  /* Android back closes the nav drawer rather than navigating out from under
   * it — the same answer Escape gets in `handleDrawerKey` above. */
  useEffect(
    () => (drawerOpen ? pushBackHandler(() => setDrawerOpen(false)) : undefined),
    [drawerOpen]
  )

  useEffect(() => {
    if (!drawerOpen) return
    previousFocus.current = document.activeElement as HTMLElement
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleDrawerKey)
    requestAnimationFrame(() => {
      const first = drawerRef.current?.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      first?.focus()
    })
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleDrawerKey)
      previousFocus.current?.focus()
    }
  }, [drawerOpen, handleDrawerKey])

  return (
    <div data-shell="app" className="flex h-viewport overflow-hidden bg-page font-ui">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-lg bg-salis-blue px-5 py-2.5 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-salis-blue focus:ring-offset-2"
      >
        {t('Skip to main content')}
      </a>
      {isMobile ? (
        <>
          {drawerOpen ? (
            <button
              type="button"
              aria-label={t('Close navigation')}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 cursor-default border-none bg-black/50"
            />
          ) : null}
          <div
            ref={drawerRef}
            className={cn(
              /* The drawer spans the full height and sits against the start
                 edge, so it is the element the notch and the home indicator
                 land on. Padding it — rather than the <aside> inside — keeps
                 the sidebar's own scroll region intact. */
              'fixed inset-y-0 z-50 bg-sidebar pb-safe-bottom ps-safe-start pt-safe-top transition-transform duration-300 ease-salis start-0',
              drawerOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full'
            )}
          >
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </div>
        </>
      ) : (
        <Sidebar />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* The mobile designs use their own 56px header composition, not a
            narrowed Topbar — no search box, user chip instead. A ported
            workshop-flow screen supplies its own navy header instead of this
            one, so neither bar is rendered for it. */}
        {screenOwnsChrome ? null : isMobile ? (
          <MobileHeader onOpenNav={() => setDrawerOpen(true)} />
        ) : (
          <Topbar />
        )}
        {/* Focusable so the skip link's target takes focus in every browser,
         * and in the tab order (0, not -1) because it is the page's scroll
         * container: on a screen with nothing focusable inside it — a read-only
         * report, a mobile layout of cards — `-1` left the keyboard no way to
         * scroll it at all, which axe reports as scrollable-region-focusable.
         *
         * A screen that owns its chrome is the exception: it scrolls its own
         * body, so `main` must not be a scroller too — nesting them leaves the
         * page scrollable behind a fixed header and loses the bottom bar. It
         * drops the tab stop with the scrolling, since there is nothing here
         * to scroll, and the screen's own body carries both. */}
        <main
          id="main-content"
          tabIndex={screenOwnsChrome ? undefined : 0}
          className={cn(
            'relative flex-1',
            screenOwnsChrome
              ? 'flex min-h-0 flex-col overflow-hidden'
              : 'overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-salis-blue'
          )}
        >
          {screenOwnsChrome ? (
            // No backdrop and no padding: the artboard's navy header runs to
            // the edges, and the orbs would sit behind an opaque bar.
            <MobileNavProvider openNav={() => setDrawerOpen(true)}>{children}</MobileNavProvider>
          ) : (
            <>
              <PageBackdrop />
              <div
                className={cn(
                  'relative z-[1] flex animate-fade-up motion-reduce:animate-none flex-col',
                  /* The last row of a scrolled page would otherwise end
                     underneath the home indicator, and in landscape underneath
                     the notch. */
                  isMobile
                    ? 'gap-5 pt-4 pb-[calc(1rem+var(--safe-bottom))] ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]'
                    : 'gap-8 p-6'
                )}
              >
                {children}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

/** The two faint brand orbs behind every page body. */
function PageBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <div className="absolute end-0 top-0 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,rgba(10,94,215,.05),transparent_70%)] blur-[64px]" />
      <div className="absolute bottom-0 start-0 h-[400px] w-[400px] rounded-full bg-[radial-gradient(circle,rgba(11,179,255,.05),transparent_70%)] blur-[64px]" />
    </div>
  )
}

/** Page title block: gradient icon tile, gradient-filled heading, subtitle and
 *  right-aligned actions. Shared by the dashboards and list screens. */
export function PageHeader({
  icon,
  title,
  subtitle,
  actions,
}: {
  icon: string
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-wrap items-center justify-between gap-6">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="absolute inset-0 rounded-xl bg-salis-blue opacity-30 blur-lg" aria-hidden />
          <div className="relative flex rounded-xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
            <Icon name={icon} size={32} />
          </div>
        </div>
        <div>
          <h1 className="bg-salis-gradient-r bg-clip-text font-display text-5xl font-black leading-[1.1] text-transparent">
            {t(title)}
          </h1>
          {subtitle ? <p className="font-light text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  )
}
