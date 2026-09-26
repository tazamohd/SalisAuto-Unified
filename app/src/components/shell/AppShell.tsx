import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { cycleFocus, focusFirst } from '@/lib/focusTrap'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader as UnifiedPageHeader, type PageHeaderProps } from '@/components/ui/PageHeader'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { MobileHeader } from './MobileShell'
import { ShellContext } from './ShellContext'

const APP_SHELL = { kind: 'app' } as const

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

  // A drawer left open across a navigation would cover the screen you just
  // asked for.
  useEffect(() => setDrawerOpen(false), [pathname])

  const drawerRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  const handleDrawerKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDrawerOpen(false); return }
      const el = drawerRef.current
      if (el) cycleFocus(el, e)
    },
    [],
  )

  useEffect(() => {
    if (!drawerOpen) return
    previousFocus.current = document.activeElement as HTMLElement
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleDrawerKey)
    requestAnimationFrame(() => focusFirst(drawerRef.current))
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleDrawerKey)
      previousFocus.current?.focus()
    }
  }, [drawerOpen, handleDrawerKey])

  return (
    <ShellContext.Provider value={APP_SHELL}>
    <div className="flex h-screen overflow-hidden bg-page font-ui">
      <a
        href="#main-content"
        data-testid="skip-link"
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
              'fixed inset-y-0 z-50 transition-transform duration-300 ease-salis start-0',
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
            narrowed Topbar — no search box, user chip instead. */}
        {isMobile ? <MobileHeader onOpenNav={() => setDrawerOpen(true)} /> : <Topbar />}
        {/* `tabIndex={0}`: the skip link's target takes focus, and the scroll
         * container is in the Tab order, so a screen with no focusable
         * content of its own can still be scrolled from the keyboard. `-1`
         * only allowed programmatic focus (axe: scrollable-region-focusable). */}
        <main id="main-content" tabIndex={0} className="relative flex-1 overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-salis-blue">
          <PageBackdrop />
          <div
            className={cn(
              'relative z-[1] flex animate-fade-up motion-reduce:animate-none flex-col',
              isMobile ? 'gap-5 p-4' : 'gap-8 p-6'
            )}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
    </ShellContext.Provider>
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

/** The dashboards' page title: gradient icon tile with a halo and a gradient-
 *  filled 48px heading.
 *  @deprecated Import `PageHeader` from `@/components/ui/PageHeader` with
 *  `variant="hero"`; this wrapper exists so the two dashboards need not move. */
export function PageHeader(props: Omit<PageHeaderProps, 'variant'>) {
  return <UnifiedPageHeader {...props} variant="hero" />
}
