import { lazy, Suspense, useEffect, useMemo, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { PermissionDenied } from '@/components/ui/States'
import { BrandWordmark } from '@/components/shell/BrandLogo'
import { DemoBadge } from '@/components/shell/DemoBadge'
import { MobileAppBar, MobileAppBarButton } from '@/components/shell/MobileAppBar'
import { publishBottomBarHeight } from '@/components/shell/BottomActionBar'
import { TAB_BAR_HEIGHT, TAB_BAR_ITEM } from '@/components/shell/BottomTabBar'
import { FOCUS_ON_NAVY, SidebarFooter } from '@/components/shell/Sidebar'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  CONTROL_ROOM_ROUTED,
  CR_DESTINATIONS,
  CR_GROUPS,
  CR_TABS,
  crActiveKey,
  crDestination,
  crDestinationFor,
  crHref,
  type CrDestination,
  type CrKey,
} from './nav'

/* The header's live status (incident chip, on-call, open requests) reads the
 * Control Room's data module. Loaded with the area's chunk rather than
 * imported here: this shell is referenced from the route table, which is in
 * the entry chunk every first paint downloads. */
const TopbarStatus = lazy(() => import('./TopbarStatus').then((m) => ({ default: m.TopbarStatus })))

/** Below this the sidebar folds to the 80 px rail (CRHome.Tab, 1180 px). */
const RAIL_QUERY = '(max-width: 1279px)'

/** The Control Room's chrome (SALIS AUTO — Control Room, every CR* board).
 *
 *  A surface of its own, like `PortalShell` and `CustomerAppShell`: it serves
 *  one audience — the platform team — over its own twenty destinations
 *  (`./nav.ts`), so it does not take the workshop sidebar. It reuses that
 *  sidebar's footer, focus ring and wordmark, the mobile app bar, and the tab
 *  bar's item style, so the two navy shells read as one product.
 *
 *  - ≥1280 px: navy 264 px sidebar in the design's five groups, and the raised
 *    header bar (search, the live incident, who is on call, open requests).
 *  - 861–1279 px: the same nav as an 80 px icon rail with short labels.
 *  - ≤860 px: the navy app bar, the page, and the five-tab bar
 *    الغرفة · الطلبات · التذاكر · الصحة · المزيد.
 *
 *  **Who.** The route guard admits the `superadmin` module, which the design
 *  matrix also grants to `owner` and `test`. The server's `/platform/*` routes
 *  answer only the platform operator (`requirePlatformOperator`: scope
 *  `platform`), so this shell refuses any other scope before a screen renders
 *  — once, here, for all twenty screens, the same rule `SuperAdmin` applies. */
export function ControlRoomShell({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const { roleMeta } = useSession()
  const isMobile = useIsMobile()
  const rail = useMediaQuery(RAIL_QUERY)

  useEffect(() => {
    if (!isMobile) return
    return publishBottomBarHeight(TAB_BAR_HEIGHT)
  }, [isMobile])

  const body =
    roleMeta.scope === 'platform' ? (
      children
    ) : (
      <PermissionDenied
        title={t('The Control Room is for the platform team')}
        description={t('Platform administration is limited to the platform operator.')}
      />
    )

  const skip = (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-md bg-salis-blue px-5 py-2.5 text-sm font-semibold text-white focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-salis-bright"
    >
      {t('Skip to main content')}
    </a>
  )

  if (isMobile) {
    return (
      <div data-shell="control-room" className="flex h-viewport flex-col overflow-hidden bg-page font-ui text-body">
        {skip}
        <CrMobileBar />
        <main
          id="main-content"
          tabIndex={0}
          className="relative flex-1 overflow-y-auto focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-3 focus-visible:outline-salis-blue"
        >
          <OfflineBanner className="mx-4 mt-3" />
          <div className="flex w-full flex-col gap-3 pt-3 pb-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
            {body}
          </div>
        </main>
        <CrTabBar />
      </div>
    )
  }

  return (
    <div data-shell="control-room" className="flex h-viewport overflow-hidden bg-page font-ui text-body">
      {skip}
      {rail ? <CrRail /> : <CrSidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <CrTopbar />
        <main
          id="main-content"
          tabIndex={0}
          className="relative flex-1 overflow-auto focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-3 focus-visible:outline-salis-blue"
        >
          <OfflineBanner className="mx-4 mt-3" />
          <div className={cn('flex w-full max-w-[1280px] flex-col gap-5 pt-6 pb-10', rail ? 'px-5' : 'px-8')}>{body}</div>
        </main>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ nav */

/** The destinations this session may open: built, routed, and allowed. */
function useCrNav(): CrDestination[] {
  const { canScreen } = useSession()
  return useMemo(
    () => CR_DESTINATIONS.filter((d) => !d.detail && CONTROL_ROOM_ROUTED.has(d.key) && canScreen(d.screen)),
    [canScreen],
  )
}

function useActiveKey(): CrKey | undefined {
  return crActiveKey(useLocation().pathname)
}

/** The design's 14/600 navy link: blue fill when current. */
function navItemClass(active: boolean): string {
  return cn(
    'no-underline transition-colors duration-200 motion-reduce:transition-none',
    FOCUS_ON_NAVY,
    active ? 'bg-salis-blue text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white',
  )
}

function CrSidebar() {
  const { t } = usePreferences()
  const items = useCrNav()
  const active = useActiveKey()

  return (
    <aside data-shell-nav="sidebar" className="flex h-full w-sidebar flex-shrink-0 flex-col bg-sidebar font-ui text-white">
      <nav aria-label={t('Main navigation')} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-6">
        <Link to={crDestination('home').route} className={cn('flex flex-col gap-1 rounded-md px-2 text-white no-underline', FOCUS_ON_NAVY)}>
          <BrandWordmark />
          <Bilingual
            inline
            en="Control room · Platform team"
            ar="غرفة التحكم · فريق المنصة"
            className="text-xs text-white/70"
            subClassName="text-white/70"
          />
        </Link>
        {CR_GROUPS.map((group) => {
          const links = items.filter((d) => d.group === group.key)
          if (!links.length) return null
          return (
            <div key={group.key} className="flex flex-col gap-1">
              <Bilingual
                inline
                en={group.en}
                ar={group.ar}
                className="px-3 pb-1 text-xs font-semibold text-white/70"
                subClassName="font-semibold text-white/70"
              />
              {links.map((d) => (
                <Link
                  key={d.key}
                  to={d.route}
                  aria-current={active === d.key ? 'page' : undefined}
                  className={cn('flex min-h-11 items-center gap-3 rounded-md px-3 py-1.5', navItemClass(active === d.key))}
                >
                  <Icon name={d.icon} size={18} className="flex-shrink-0" />
                  <Bilingual
                    en={d.en}
                    ar={d.ar}
                    className="flex-1"
                    subClassName={active === d.key ? 'text-white/85' : 'text-white/70'}
                  />
                </Link>
              ))}
            </div>
          )
        })}
      </nav>
      <SidebarFooter withThemeToggle={false} />
    </aside>
  )
}

/** The tablet rail: icon over a short label, the full name as the link's
 *  accessible name. Language and sign-out sit at its foot as icon buttons. */
function CrRail() {
  const { t, rtl, toggleLanguage } = usePreferences()
  const items = useCrNav()
  const active = useActiveKey()
  const iconButton = cn(
    'flex h-11 w-full items-center justify-center rounded-md border-none bg-transparent text-white/85 no-underline',
    'cursor-pointer hover:bg-sidebar-hover hover:text-white',
    FOCUS_ON_NAVY,
  )

  return (
    <aside data-shell-nav="rail" className="flex h-full w-20 flex-shrink-0 flex-col bg-sidebar font-ui text-white">
      <nav aria-label={t('Main navigation')} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 py-4">
        <Link
          to={crDestination('home').route}
          aria-label="SALIS AUTO"
          dir="ltr"
          className={cn('flex justify-center rounded-md pb-2 pt-1 font-display text-[15px] font-bold text-white no-underline', FOCUS_ON_NAVY)}
        >
          S<span className="text-salis-bright">A</span>
        </Link>
        {items.map((d) => (
          <Link
            key={d.key}
            to={d.route}
            aria-label={rtl ? d.ar : d.en}
            aria-current={active === d.key ? 'page' : undefined}
            className={cn(
              'flex min-h-12 flex-col items-center gap-1 rounded-lg px-0.5 py-1.5 text-center text-xs font-semibold leading-4',
              navItemClass(active === d.key),
            )}
          >
            <Icon name={d.icon} size={20} />
            <span aria-hidden="true" lang={rtl ? 'ar' : 'en'}>
              {rtl ? d.railAr : d.railEn}
            </span>
          </Link>
        ))}
      </nav>
      <div className="flex flex-col gap-1 border-t border-white/15 p-2">
        <button type="button" onClick={toggleLanguage} lang={rtl ? 'en' : 'ar'} aria-label={rtl ? 'English' : 'عربي'} className={iconButton}>
          <Icon name="Globe" size={18} />
        </button>
        <Link to="/logout-confirmation" aria-label={t('Logout')} className={iconButton}>
          <Icon name="LogOut" size={18} />
        </Link>
      </div>
    </aside>
  )
}

/* -------------------------------------------------------------- headers */

/** The search field the design puts at the head of every page. It looks a
 *  record up in the tenant directory, so it exists only once that screen is
 *  routed — a field that searched nothing would be a dead control. */
function CrSearch({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const target = crHref('tenants')
  if (!target) return null
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
    navigate(q ? `${target}?q=${encodeURIComponent(q)}` : target)
  }
  return (
    <form role="search" onSubmit={submit} className={cn('flex min-w-0', compact ? 'w-full' : 'max-w-[520px] flex-[1_1_320px]')}>
      <label className="flex h-11 w-full items-center gap-2 rounded-md border border-border bg-inset px-3 text-muted focus-within:border-salis-blue">
        <Icon name="Search" size={18} className="flex-shrink-0" />
        <span className="sr-only">{t('Search')}</span>
        <input
          name="q"
          type="search"
          placeholder={t('Search a tenant, ticket, invoice or CR number')}
          className="min-w-0 flex-1 border-none bg-transparent text-sm text-body outline-none placeholder:text-muted"
        />
      </label>
    </form>
  )
}

function CrTopbar() {
  const { t, theme, toggleTheme } = usePreferences()
  const { userName } = useSession()
  return (
    <header className="relative z-[5] flex flex-shrink-0 flex-wrap items-center gap-3 border-b border-border bg-card px-5 py-3 desktop:px-8">
      <CrSearch />
      <div className="flex-1" />
      <DemoBadge />
      <Suspense fallback={null}>
        <TopbarStatus />
      </Suspense>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t('Toggle theme')}
        className="inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-body hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
      >
        <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={20} />
      </button>
      <span
        aria-hidden="true"
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-sm font-semibold text-white"
      >
        {initials(userName)}
      </span>
    </header>
  )
}

function CrMobileBar() {
  const { t, rtl, theme, toggleTheme } = usePreferences()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const here = crDestinationFor(pathname)
  const parent = here?.detail ? crHref(here.detail.parent) : null
  const atHome = !here || here.key === 'home'

  return (
    <>
      <MobileAppBar
        title={atHome ? undefined : rtl ? here.ar : here.en}
        caption={atHome ? t('Control room') : undefined}
        onBack={parent ? () => navigate(parent) : undefined}
        actions={
          <>
            <DemoBadge compact />
            <MobileAppBarButton label={t('Toggle theme')} icon={theme === 'dark' ? 'Sun' : 'Moon'} onClick={toggleTheme} />
          </>
        }
      />
      {crHref('tenants') ? (
        <div className="flex-shrink-0 border-b border-border bg-page px-4 py-2">
          <CrSearch compact />
        </div>
      ) : null}
    </>
  )
}

/** COLUMNS by tab count — complete class names, so Tailwind sees them. */
const COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5' }

function CrTabBar() {
  const { t, rtl } = usePreferences()
  const { canScreen } = useSession()
  const active = useActiveKey()
  const tabs = CR_TABS.filter((tab) => CONTROL_ROOM_ROUTED.has(tab.key) && canScreen(crDestination(tab.key).screen))
  const tabKeys = new Set<CrKey>(tabs.map((tab) => tab.key))
  /* «المزيد» is the hub for everything without a tab of its own. */
  const isActive = (key: CrKey) => active === key || (key === 'more' && active !== undefined && !tabKeys.has(active))

  return (
    <nav
      aria-label={t('Bottom navigation')}
      data-shell-nav="tabs"
      data-hide-on-keyboard
      className="flex-shrink-0 border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end"
    >
      <div className={cn('grid h-14 items-center px-1', COLUMNS[tabs.length])}>
        {tabs.map((tab) => {
          const d = crDestination(tab.key)
          const on = isActive(tab.key)
          return (
            <Link
              key={tab.key}
              to={d.route}
              aria-current={on ? 'page' : undefined}
              className={cn(TAB_BAR_ITEM, on ? 'text-link' : 'text-muted hover:text-body')}
            >
              <Icon name={d.icon} size={22} />
              <span lang={rtl ? 'ar' : 'en'}>{rtl ? tab.ar : tab.en}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

/** First letters of the first two words: «ريم الشهري» → «را». */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}
