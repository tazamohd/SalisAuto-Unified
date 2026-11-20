import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { pushBackHandler } from '@/lib/back-stack'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { CHECK_IN_ROUTE, designNavItemFor, designNavTabFor, isDesignNavRoot } from '@/data/design-nav'
import { usePreferences } from '@/providers/PreferencesProvider'
import { Icon } from '@/components/ui/Icon'
import { ACTION_BAR_CLEARANCE, ACTION_BAR_HEIGHT, publishBottomBarHeight } from './BottomActionBar'
import { BottomTabBar, TAB_BAR_CLEARANCE, TAB_BAR_HEIGHT } from './BottomTabBar'
import { MobileChromeProvider, useMobileChrome } from './MobileAppBar'
import { Sidebar, useDesignNav } from './Sidebar'
import { Topbar } from './Topbar'
import { MobileHeader } from './MobileShell'
import { OfflineBanner } from '@/components/ui/OfflineBanner'

const DRAWER_ID = 'app-nav-drawer'

/** The one shell for every operational screen (MASTER §4).
 *
 *  In the design this markup was copy-pasted into all 191 desktop files; the
 *  handoff explicitly asks for a single `AppShell` to replace them (README §5).
 *
 *  Desktop: the navy 264px sidebar on the start side, the raised header bar,
 *  and the page in a 1240px column padded 32 × 40 × 48. Below 860px: the navy
 *  app bar, the page with 16px gutters, and the bottom tab bar — or, while a
 *  screen mounts a `BottomActionBar`, that bar in its place. The sidebar
 *  becomes a drawer that «المزيد» and the app bar's menu button both open. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MobileChromeProvider>
      <AppShellFrame>{children}</AppShellFrame>
    </MobileChromeProvider>
  )
}

function AppShellFrame({ children }: { children: ReactNode }) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const chrome = useMobileChrome()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // A drawer left open across a navigation would cover the screen you just
  // asked for.
  useEffect(() => setDrawerOpen(false), [pathname])

  /* The app bar's title: what the screen set, else the nav label for the
   * route. The dashboard keeps the wordmark, as the mobile design does. A
   * route that is not itself a nav or tab destination is a level down, so it
   * gets a back button. */
  const navItem = designNavItemFor(pathname)
  const atRoot = isDesignNavRoot(pathname)
  const rootTitle =
    pathname === CHECK_IN_ROUTE
      ? t('New check-in')
      : navItem && pathname !== '/dashboard'
        ? rtl ? navItem.ar : navItem.en
        : undefined
  const goBack = useCallback(() => {
    /* React Router numbers its history entries; at the first one there is no
     * in-app page to return to, so back means the section's list. */
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(navItem?.route ?? '/dashboard')
  }, [navigate, navItem?.route])

  const actionBar = (chrome?.actionBars ?? 0) > 0
  const bottomClearance = actionBar ? ACTION_BAR_CLEARANCE : TAB_BAR_CLEARANCE

  /* One owner for `--bottom-bar-h`: the shell knows which bar holds the
   * bottom edge — the tab bar, or a screen's action bar in its place — so the
   * Toast stacks above whichever it is. Desktop has neither. */
  useEffect(() => {
    if (!isMobile) return
    return publishBottomBarHeight(actionBar ? ACTION_BAR_HEIGHT : TAB_BAR_HEIGHT)
  }, [isMobile, actionBar])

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
    <div data-shell="app" className="flex h-viewport overflow-hidden bg-page font-ui text-body">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-md bg-salis-blue px-5 py-2.5 text-sm font-semibold text-white focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-salis-bright"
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
              className="fixed inset-0 z-40 cursor-default border-none bg-salis-navy/60"
            />
          ) : null}
          <div
            ref={drawerRef}
            id={DRAWER_ID}
            className={cn(
              /* The drawer spans the full height and sits against the start
                 edge, so it is the element the notch and the home indicator
                 land on. Padding it — rather than the <aside> inside — keeps
                 the sidebar's own scroll region intact. A transform, not a
                 layout property, so it is not a layout animation. */
              'fixed inset-y-0 z-50 bg-sidebar pb-safe-bottom ps-safe-start pt-safe-top transition-transform duration-200 ease-salis motion-reduce:transition-none start-0',
              drawerOpen ? 'translate-x-0' : 'invisible ltr:-translate-x-full rtl:translate-x-full'
            )}
          >
            <Sidebar inDrawer onNavigate={() => setDrawerOpen(false)} />
          </div>
        </>
      ) : (
        <Sidebar />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {isMobile ? (
          <MobileHeader
            onOpenNav={() => setDrawerOpen(true)}
            navOpen={drawerOpen}
            navControls={DRAWER_ID}
            title={chrome?.bar?.title ?? rootTitle}
            caption={chrome?.bar?.caption}
            onBack={atRoot ? undefined : goBack}
          />
        ) : (
          <Topbar />
        )}
        {/* Focusable so the skip link's target takes focus in every browser,
         * and in the tab order (0, not -1) because it is the page's scroll
         * container: on a screen with nothing focusable inside it — a read-only
         * report, a mobile layout of cards — `-1` left the keyboard no way to
         * scroll it at all, which axe reports as scrollable-region-focusable. */}
        <main
          id="main-content"
          tabIndex={0}
          className="relative flex-1 overflow-auto focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-3 focus-visible:outline-salis-blue"
        >
          <OfflineBanner className="mx-4 mt-3" />
          <div
            className={cn(
              'flex w-full flex-col',
              isMobile
                ? 'gap-3 pt-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]'
                : 'max-w-[1240px] gap-6 px-10 pt-8 pb-12'
            )}
            /* The last row of a scrolled page would otherwise end under the
               fixed bottom bar and the home indicator. */
            style={isMobile ? { paddingBottom: `calc(${bottomClearance} + 1rem)` } : undefined}
          >
            <SectionTabs pathname={pathname} />
            {children}
          </div>
        </main>
      </div>
      {isMobile && !actionBar ? (
        <BottomTabBar
          onOpenMore={() => setDrawerOpen(true)}
          moreExpanded={drawerOpen}
          moreControls={DRAWER_ID}
        />
      ) : null}
    </div>
  )
}

/** The tab strip over a page whose link folds several pages together
 *  (Sidebar Redesign, option B): the pages that used to be separate sidebar
 *  links, as tabs. Each tab is a real route, filtered to what the role may
 *  open; with fewer than two left there is no strip. Only on a tab's own
 *  route — a record a level below keeps its page to itself. */
function SectionTabs({ pathname }: { pathname: string }) {
  const { t, rtl } = usePreferences()
  const { search } = useLocation()
  const groups = useDesignNav()
  const item = designNavItemFor(pathname, groups)
  const tabs = item?.tabs ?? []
  const current = item ? designNavTabFor(item, pathname) : undefined
  if (tabs.length < 2 || !current || current.route !== pathname) return null
  const here = new URLSearchParams(search)
  const kept = new URLSearchParams()
  for (const name of item?.carries ?? []) {
    const value = here.get(name)
    if (value) kept.set(name, value)
  }
  const query = kept.toString()
  const suffix = query ? `?${query}` : ''
  return (
    <nav aria-label={t('Page sections')} className="-mb-2 flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => {
        const selected = tab.route === current.route
        return (
          <Link
            key={tab.route}
            to={tab.route + suffix}
            aria-current={selected ? 'page' : undefined}
            lang={rtl ? 'ar' : 'en'}
            className={cn(
              'flex min-h-11 flex-shrink-0 items-center whitespace-nowrap border-b-[3px] px-4 text-sm no-underline',
              'transition-colors duration-200 motion-reduce:transition-none',
              'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-3 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
              selected
                ? 'border-salis-blue font-semibold text-blue-ink'
                : 'border-transparent text-muted hover:text-body'
            )}
          >
            {rtl ? tab.ar : tab.en}
          </Link>
        )
      })}
    </nav>
  )
}

/** Page title block: an icon tile, the 34/40 title (24/32 on mobile), a
 *  subtitle and the actions on the end side (MASTER §3, §4). Flat: blue-tint
 *  tile, heading ink — no gradient, glow or shadow. Shared by the dashboards
 *  and list screens. */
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
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex flex-shrink-0 rounded-lg bg-blue-tint p-3 text-blue-ink">
          <Icon name={icon} size={28} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-2xl font-bold leading-8 text-heading desktop:text-[34px] desktop:leading-10">
            {t(title)}
          </h1>
          {subtitle ? <p className="text-[15px] text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  )
}
