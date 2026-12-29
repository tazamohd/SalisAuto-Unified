import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { Action } from '@/data/types'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { cn } from '@/lib/cn'
import { hapticSelection } from '@/lib/native'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { RoleId } from '@/data/types'
import { DemoBadge } from './DemoBadge'
import { GlobalSearchPalette, useGlobalSearch } from './GlobalSearch'
import { RunningTimerBannerMount } from './RunningTimerBannerMount'
import { SkipLink } from './SkipLink'

/** The chrome for a single-audience portal — technician, customer, and later
 *  supplier and procurement.
 *
 *  Deliberately not derived from `AppShell`: a portal serves one audience with
 *  a handful of destinations, so it gets a narrow nav rather than the 28-module
 *  sidebar. The portal designs (`TechnicianPortal.dc.html`,
 *  `CustomerPortal.dc.html`) draw a phone frame with a header and a bottom tab
 *  bar; this reproduces that on small viewports and swaps to a slim top bar
 *  with inline nav on wider ones, with the content column capped rather than
 *  stretched — the desktop reading of a mobile-first surface.
 *
 *  ### What a consuming domain supplies
 *
 *  `PortalShell` itself matches the `Shell` type in `screens/registry.ts` —
 *  it takes `{ children }` and nothing else, so a domain barrel can declare
 *  `shell: PortalShell` directly. The shell then resolves *which* portal it is
 *  dressing from the current route against the `SURFACES` table below. A domain
 *  whose portal is not in that table has two options:
 *
 *  - add its surface to `SURFACES` (one entry: route base, title, icon, nav) —
 *    an edit to this file, which is owned by agent 04 outside the W2 grant, so
 *    it goes through the owner or the orchestrator; or
 *  - bind its own config with `portalShellFor(config)` and declare the bound
 *    component in its barrel, touching nothing here.
 *
 *  Nav items may name the registry screen they lead to; items the signed-in
 *  role cannot open are removed, exactly like the operational sidebar. Every
 *  nav destination must be a built screen — this shell never links to a route
 *  that renders a placeholder, which is why the tables below carry fewer tabs
 *  than the design mock-ups until the remaining portal screens exist.
 *
 *  Session affordances: the signed-in identity (name + role), theme and
 *  language toggles, and sign-out via `/logout-confirmation` — the same
 *  confirmation route the operational shell uses, so no portal invents its own
 *  way out. RTL comes free: the document `dir` is set by `PreferencesProvider`
 *  and every rule here is logical (`ps`/`pe`/`border-e`/`text-start`).
 */

export interface PortalNavItem {
  /** Route the tab navigates to. Must render a real screen, not a pending one. */
  to: string
  /** lucide icon name. */
  icon: string
  /** English source string — translated at render. */
  label: string
  /** Registry screen name, for the role filter. Omit for an always-on item. */
  screen?: string
  /** React Router `end` matching, for the portal home tab. */
  end?: boolean
  /** Carried by the phone tab bar. A rail-sized nav has more destinations
   *  than a phone bar can hold at a hittable width, so it names the few that
   *  belong on the bar. When no item in a surface sets this, every item is a
   *  phone tab — which is what the short portals below rely on. */
  primary?: boolean
  /** A module action the role must hold on top of `screen`.
   *
   *  `screen` resolves through `canScreen`, which asks for the screen module's
   *  `v`. That is the right question for a screen whose whole content is a
   *  read, and the wrong one for a screen that exists to take a decision: the
   *  pause-approval queue is gated server-side on `timeclock:a`, which a
   *  technician's `vc` does not include, so filtering on `v` alone would put a
   *  tab in their nav that opens on "No approval access" — a dead end wearing
   *  chrome, which the note above says this shell does not ship. Naming the
   *  action keeps the nav and the route's own guard asking the same thing. */
  requires?: { module: string; action: Action }
}

export interface PortalConfig {
  /** Route prefix that identifies this surface, e.g. `/technician-portal`.
   *  Also the brand chip's link target, so it must be the surface's home. */
  base: string
  /** English portal name shown in the header — translated at render. */
  title: string
  /** lucide icon for the brand chip. */
  icon: string
  /** Further route prefixes this surface claims.
   *
   *  `base` alone assumes a surface's screens sit under it as path segments,
   *  the way `/customer-portal/vehicles` does. The technician screens are
   *  registered flat — `/technician-portal-my-jobs`, not
   *  `/technician-portal/my-jobs` — so `startsWith(`${base}/`)` missed every
   *  one of them and fifteen built screens fell through to `UNREGISTERED`:
   *  chrome titled "Portal" with no nav at all. Listing them here is a
   *  statement about routes that already exist, not a second base. */
  routes?: readonly string[]
  nav: readonly PortalNavItem[]
}

/** A nav longer than this gets a side rail on desktop instead of inline tabs.
 *  Five is what the header row can hold beside the brand chip, the demo badge,
 *  the language and theme toggles, the identity block and sign-out. */
const RAIL_THRESHOLD = 5

/** The portals this shell recognises by route.
 *
 *  Every nav destination is a built screen. The technician tabs were held back
 *  while the screens behind them were pending — "a tab that lands on a
 *  placeholder is a dead end wearing chrome" — and are listed now because
 *  `screens/portals/technician/` holds all fifteen as real components over
 *  real collections. Each label is the title its own screen renders, so the
 *  tab and the page it opens agree, and every one is already translated. */
const SURFACES: readonly PortalConfig[] = [
  {
    base: '/technician-portal',
    title: 'Technician Portal',
    icon: 'Wrench',
    routes: [
      '/technician-portal-dashboard',
      '/technician-portal-my-jobs',
      '/technician-portal-attendance',
      '/technician-portal-time-clock',
      '/technician-portal-job-timer',
      '/supervisor-job-timer-approvals',
      '/technician-portal-parts',
      '/technician-portal-guides',
      '/technician-portal-software',
      '/technician-portal-documentation',
      '/technician-portal-profile',
      /* The technician's two workshop screens (4.3.3 · RT5): claimed here so
       * the technician's chrome — this surface's title, tabs and rail — is the
       * chrome they get on them too, rather than the operational shell they
       * used to break out into. */
      '/technician-schedule',
      '/technician-kb',
    ],
    nav: [
      {
        to: '/technician-portal',
        icon: 'Home',
        label: 'Home',
        screen: 'TechnicianPortal',
        end: true,
        primary: true,
      },
      {
        to: '/technician-portal-my-jobs',
        icon: 'ClipboardList',
        label: 'My Jobs',
        screen: 'Technician-Portal-My-Jobs',
        primary: true,
      },
      {
        to: '/technician-portal-time-clock',
        icon: 'Clock',
        label: 'Time Clock',
        screen: 'Technician-Portal-Time-Clock',
        primary: true,
      },
      {
        to: '/technician-portal-job-timer',
        icon: 'Clock',
        label: 'Job Timer',
        screen: 'Technician-Portal-Job-Timer',
      },
      /* The approval queue sits in the technician surface because that is where
       * the pauses are raised; `requires` is what keeps it out of a
       * technician's nav. The screen maps to `timeclock`, which a technician
       * holds as `vc`, so the screen-module check alone would show them a tab
       * they cannot act on. */
      {
        to: '/supervisor-job-timer-approvals',
        icon: 'CheckCircle',
        label: 'Pause Approvals',
        screen: 'Supervisor-Job-Timer-Approvals',
        requires: { module: 'timeclock', action: 'a' },
      },
      {
        to: '/technician-portal-parts',
        icon: 'Package',
        label: 'Parts Requests',
        screen: 'Technician-Portal-Parts',
        primary: true,
      },
      {
        to: '/technician-portal-dashboard',
        icon: 'LayoutDashboard',
        label: 'Technician Dashboard',
        screen: 'Technician-Portal-Dashboard',
      },
      {
        to: '/technician-portal-attendance',
        icon: 'CalendarCheck',
        label: 'Attendance',
        screen: 'Technician-Portal-Attendance',
      },
      {
        to: '/my-training',
        icon: 'Award',
        label: 'My certificates and training',
        screen: 'My-Training',
      },
      {
        to: '/technician-portal-guides',
        icon: 'BookOpen',
        label: 'Repair Guides',
        screen: 'Technician-Portal-Guides',
      },
      /* The two screens the technician opens from the operational sidebar.
       * They are in the portal chrome now, so the portal nav has to be able
       * to reach them — otherwise the technician would have no way back to
       * the schedule from their own workspace.
       *
       * Both are flagged primary, which is what puts them on the phone bar.
       * The operational shell these two used to wear has a drawer on a
       * phone; the portal chrome has none, so without the flag they would
       * have been reachable on a desktop and lost on a phone — the same
       * screen reachable and unreachable depending on the width. The bar
       * carries seven destinations here, as the procurement portal's does. */
      {
        to: '/technician-schedule',
        icon: 'CalendarClock',
        label: 'Workshop schedule',
        screen: 'TechnicianSchedule',
        primary: true,
      },
      {
        to: '/technician-kb',
        icon: 'BookOpen',
        label: 'Knowledge base',
        screen: 'TechnicianKB',
        primary: true,
      },
      {
        to: '/technician-portal-software',
        icon: 'Monitor',
        label: 'Diagnostic Software',
        screen: 'Technician-Portal-Software',
      },
      {
        to: '/technician-portal-documentation',
        icon: 'FileText',
        label: 'Documentation',
        screen: 'Technician-Portal-Documentation',
      },
      {
        to: '/technician-portal-profile',
        icon: 'User',
        label: 'Profile',
        screen: 'Technician-Portal-Profile',
        primary: true,
      },
    ],
  },
  {
    /* The technician app's phone screens, as other roles see them: five
     *  destinations sized for a thumb, not a desk. A technician gets their one
     *  menu on these too (see `surfaceFor`). Its Jobs tab opens the
     *  technician's one job list, `/technician-portal-my-jobs`, which the
     *  portal surface above claims; `/technician-app-jobs` and
     *  `/technician-mobile` redirect there. */
    base: '/technician-app-home',
    title: 'Technician App',
    icon: 'Smartphone',
    routes: [
      '/technician-app-clock',
      '/technician-app-lookup',
      '/technician-app-profile',
    ],
    nav: [
      {
        to: '/technician-app-home',
        icon: 'Home',
        label: 'Home',
        screen: 'Technician-App-Home',
        end: true,
      },
      {
        to: '/technician-portal-my-jobs',
        icon: 'ClipboardList',
        label: 'Jobs',
        screen: 'Technician-Portal-My-Jobs',
      },
      {
        to: '/technician-app-clock',
        icon: 'Clock',
        label: 'Time Clock',
        screen: 'Technician-App-Clock',
      },
      {
        to: '/technician-app-lookup',
        icon: 'Search',
        label: 'Parts Lookup',
        screen: 'Technician-App-Lookup',
      },
      {
        to: '/technician-app-profile',
        icon: 'User',
        label: 'Profile',
        screen: 'Technician-App-Profile',
      },
    ],
  },
  {
    base: '/customer-portal',
    title: 'Customer Portal',
    icon: 'Car',
    nav: [
      { to: '/customer-portal', icon: 'Home', label: 'Home', screen: 'CustomerPortal', end: true },
      {
        to: '/customer-portal/vehicles',
        icon: 'Car',
        label: 'My Vehicles',
        screen: 'CustomerPortal.Vehicles',
      },
      {
        to: '/customer-portal/booking',
        icon: 'Calendar',
        label: 'Book',
        screen: 'CustomerPortal.Booking',
      },
    ],
  },
  {
    /* The client portal's screens are registered flat, like the technician's,
     *  so its home is the base and the rest are claimed by `routes`. Before
     *  this entry every one of them fell through to `UNREGISTERED`: chrome
     *  titled "Portal" with no nav. It carries the customer portal's title
     *  because it serves the same audience; the two differ in route family,
     *  not in who they are for. */
    base: '/client-portal-dashboard',
    title: 'Customer Portal',
    icon: 'UserCircle',
    routes: [
      '/client-portal-vehicles',
      '/client-portal-appointments',
      '/client-portal-invoices',
      '/client-portal-profile',
      '/client-portal-service-history',
      '/client-portal-live-tracking',
      '/client-portal-reminders',
      '/client-portal-review-chat',
      '/client-portal-approvals',
      '/client-portal-notification-preferences',
      '/client-portal-privacy-requests',
    ],
    nav: [
      {
        to: '/client-portal-dashboard',
        icon: 'Home',
        label: 'My Dashboard',
        screen: 'Client-Portal-Dashboard',
        end: true,
        primary: true,
      },
      {
        to: '/client-portal-vehicles',
        icon: 'Car',
        label: 'My Vehicles',
        screen: 'Client-Portal-Vehicles',
        primary: true,
      },
      {
        to: '/client-portal-appointments',
        icon: 'Calendar',
        label: 'Appointments',
        screen: 'Client-Portal-Appointments',
        primary: true,
      },
      {
        to: '/client-portal-invoices',
        icon: 'Receipt',
        label: 'Invoices',
        screen: 'Client-Portal-Invoices',
        primary: true,
      },
      {
        to: '/client-portal-approvals',
        icon: 'CheckCircle',
        label: 'Estimate approvals',
        screen: 'Client-Portal-Approvals',
      },
      {
        to: '/client-portal-live-tracking',
        icon: 'MapPin',
        label: 'Live Tracking',
        screen: 'Client-Portal-Live-Tracking',
      },
      {
        to: '/client-portal-service-history',
        icon: 'History',
        label: 'Service History',
        screen: 'Client-Portal-Service-History',
      },
      {
        to: '/client-portal-reminders',
        icon: 'Bell',
        label: 'Service Reminders',
        screen: 'Client-Portal-Reminders',
      },
      {
        to: '/client-portal-review-chat',
        icon: 'MessageSquare',
        label: 'Reviews & Chat',
        screen: 'Client-Portal-Review-Chat',
      },
      {
        to: '/client-portal-notification-preferences',
        icon: 'Settings',
        label: 'Notification Preferences',
        screen: 'Client-Portal-Notification-Preferences',
      },
      {
        to: '/client-portal-privacy-requests',
        icon: 'Shield',
        label: 'Privacy Requests',
        screen: 'Client-Portal-Privacy-Requests',
      },
      {
        to: '/client-portal-profile',
        icon: 'User',
        label: 'My Profile',
        screen: 'Client-Portal-Profile',
        primary: true,
      },
    ],
  },
  {
    base: '/supplier-portal',
    title: 'Supplier Portal',
    icon: 'Truck',
    /* The vendor's entry route is registered flat, not under the base as a
     * path segment — the same shape the technician screens use — so it is
     * claimed here rather than by `base` alone. Without it the supplier's
     * own landing screen rendered under the generic "Portal" chrome with no
     * navigation at all. */
    routes: ['/vendor-supplier-portal'],
    nav: [
      { to: '/supplier-portal', icon: 'Home', label: 'Home', screen: 'SupplierPortal', end: true },
      {
        to: '/supplier-portal/orders',
        icon: 'ClipboardList',
        label: 'Orders',
        screen: 'SupplierPortal.Orders',
      },
      {
        to: '/vendor-supplier-portal',
        icon: 'Store',
        label: 'Vendor Portal',
        screen: 'Vendor-Supplier-Portal',
      },
    ],
  },
  {
    /* The purchase agent's workspace, registered flat like the technician's
     *  and, until this entry, unclaimed for the same reason. Eleven
     *  destinations, so it rails on desktop; the five flagged primary are the
     *  phone bar. Each label is the title its screen renders. */
    base: '/purchase-agent-dashboard',
    title: 'Procurement Agent',
    icon: 'ShoppingCart',
    routes: [
      '/purchase-agent-tasks',
      '/purchase-agent-orders',
      '/purchase-agent-quotations',
      '/purchase-agent-price-compare',
      '/purchase-agent-suppliers',
      '/purchase-agent-payments',
      '/purchase-agent-delivery',
      '/purchase-agent-tracking',
      '/purchase-agent-inventory',
      '/purchase-agent-reports',
    ],
    nav: [
      {
        to: '/purchase-agent-dashboard',
        icon: 'LayoutDashboard',
        label: 'Purchase Dashboard',
        screen: 'Purchase-Agent-Dashboard',
        end: true,
        primary: true,
      },
      { to: '/purchase-agent-tasks', icon: 'ListChecks', label: 'Tasks', screen: 'Purchase-Agent-Tasks' },
      {
        to: '/purchase-agent-orders',
        icon: 'ClipboardList',
        label: 'Orders',
        screen: 'Purchase-Agent-Orders',
        primary: true,
      },
      {
        to: '/purchase-agent-quotations',
        icon: 'FileText',
        label: 'Quotations',
        screen: 'Purchase-Agent-Quotations',
        primary: true,
      },
      {
        to: '/purchase-agent-price-compare',
        icon: 'Scale',
        label: 'Price Compare',
        screen: 'Purchase-Agent-Price-Compare',
      },
      {
        to: '/purchase-agent-suppliers',
        icon: 'Users',
        label: 'Supplier Directory',
        screen: 'Purchase-Agent-Suppliers',
        primary: true,
      },
      { to: '/purchase-agent-payments', icon: 'Wallet', label: 'Payments', screen: 'Purchase-Agent-Payments' },
      { to: '/purchase-agent-delivery', icon: 'Truck', label: 'Delivery', screen: 'Purchase-Agent-Delivery' },
      { to: '/purchase-agent-tracking', icon: 'MapPin', label: 'Tracking', screen: 'Purchase-Agent-Tracking' },
      {
        to: '/purchase-agent-inventory',
        icon: 'Package',
        label: 'Inventory Overview',
        screen: 'Purchase-Agent-Inventory',
      },
      {
        to: '/purchase-agent-reports',
        icon: 'BarChart3',
        label: 'Procurement Reports',
        screen: 'Purchase-Agent-Reports',
        primary: true,
      },
    ],
  },
  {
    base: '/procurement-portal',
    title: 'Procurement Portal',
    icon: 'ShoppingCart',
    nav: [
      {
        to: '/procurement-portal',
        icon: 'Home',
        label: 'Home',
        screen: 'ProcurementPortal',
        end: true,
      },
      {
        to: '/procurement-portal/requisitions',
        icon: 'ClipboardList',
        label: 'Requisitions',
        screen: 'ProcurementPortal.Requisitions',
      },
      /* Audit RPR2: the procurement officer landed here with only the two
       * tabs above, and purchase orders, suppliers and stock opened only by
       * typing their address. These are the operational screens the sidebar
       * already uses, so each one opens in the main layout; the role filter
       * still drops any the signed-in role may not open. */
      {
        to: '/purchase-orders',
        icon: 'FileText',
        label: 'Purchase orders',
        screen: 'Purchase-Orders',
      },
      { to: '/suppliers', icon: 'Users', label: 'Suppliers', screen: 'Suppliers' },
      { to: '/inventory', icon: 'Package', label: 'Inventory', screen: 'Inventory' },
      { to: '/reports', icon: 'BarChart3', label: 'Reports', screen: 'Reports' },
    ],
  },
  /* The purchase agent's and the client portal's flat routes were claimed on
   * this branch while the same two surfaces were landing on main. Both bases
   * have an entry above now -- each with more destinations and the `primary`
   * flags the phone bar reads -- and `surfaceFor` takes the first match, so
   * the pair that stood here was never reached. One entry per base: a second
   * is unreachable by construction.
   *
   * `ar-supplement.ts` still carries وكيل المشتريات and بوابة العميل from the
   * titles those entries used; the titles above are the ones that render. */
]

/** The last-resort identity for a portal route nobody registered: the shell
 *  still renders working chrome (identity, sign-out) rather than crashing or
 *  silently falling back to the operational sidebar. */
const UNREGISTERED: PortalConfig = {
  base: '',
  title: 'Portal',
  icon: 'LayoutGrid',
  nav: [],
}

/** A route prefix claims a path when it is the path or its parent segment.
 *  Never a bare `startsWith`: `/technician-portal` would then swallow
 *  `/technician-portal-dashboard` on behalf of whichever surface came first. */
function claims(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/** The surface a route belongs to: the first whose base or claimed routes
 *  own the path, else the unregistered fallback. Exported so the routing table
 *  can be checked without mounting the shell. */
function surfaceByRoute(pathname: string): PortalConfig | undefined {
  return SURFACES.find(
    (surface) =>
      claims(pathname, surface.base) ||
      (surface.routes?.some((route) => claims(pathname, route)) ?? false)
  )
}

const TECHNICIAN_SURFACE: PortalConfig =
  SURFACES.find((surface) => surface.base === '/technician-portal') ?? UNREGISTERED

/** The surface a route belongs to.
 *
 *  For everyone but the technician, that is the first surface whose base or
 *  claimed routes own the path, else the unregistered fallback.
 *
 *  For the technician it is their own surface on every screen they can open
 *  (RT5), the phone app's screens and another portal's health-check report
 *  included: one menu, whatever address they came in by. */
export function surfaceFor(pathname: string, role?: RoleId): PortalConfig {
  if (role === 'technician') return TECHNICIAN_SURFACE
  return surfaceByRoute(pathname) ?? UNREGISTERED
}

/** The `Shell` the domain barrels declare: resolves the portal from the route.
 *  `back` is for a screen that had the operational shell's phone back button. */
export function PortalShell({ children, back = false }: { children: ReactNode; back?: boolean }) {
  const { pathname } = useLocation()
  const { role } = useSession()
  return (
    <PortalFrame config={surfaceFor(pathname, role)} back={back}>
      {children}
    </PortalFrame>
  )
}

/** Binds a config for a portal this file does not know about, so a future
 *  domain can ship its surface without editing the `SURFACES` table. */
export function portalShellFor(config: PortalConfig) {
  return function BoundPortalShell({ children }: { children: ReactNode }) {
    return <PortalFrame config={config}>{children}</PortalFrame>
  }
}

function PortalFrame({
  config,
  back = false,
  children,
}: {
  config: PortalConfig
  back?: boolean
  children: ReactNode
}) {
  const { t, theme, toggleTheme, rtl, toggleLanguage } = usePreferences()
  const { role, userName, roleLabel, can, canScreen } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const nav = config.nav.filter(
    (item) =>
      (!item.screen || canScreen(item.screen)) &&
      (!item.requires || can(item.requires.module, item.requires.action)),
  )
  const tabbed = nav.length > 1
  /* Past the threshold the destinations go down the side on desktop, as the
   *  technician workspace's design draws them, and the phone bar narrows to
   *  the items that named themselves primary. A surface that flags none keeps
   *  every item on the bar, so the short portals are untouched, and so does a
   *  nav that RBAC has shrunk back under the threshold: only a railed nav has
   *  somewhere else to put the items the bar drops. */
  const railed = nav.length > RAIL_THRESHOLD
  /* A technician's workshop screens come with what the operational shell gave
   * them: search, notifications, the offline notice and, a level below the
   * menu on a phone, a way back. */
  const technician = role === 'technician'
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(config.base)
  }
  const flagged = nav.filter((item) => item.primary)
  const tabs = railed && flagged.length > 0 ? flagged : nav

  /* A screen's action bar stands on the tabs, so it has to know how tall they
   * are: a two-line label makes them taller, the home indicator adds to them,
   * and a wide screen or an open keyboard hides them (0). */
  const tabBar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const bar = tabBar.current
    if (!tabbed || !bar) return
    const root = document.documentElement
    const publish = () => root.style.setProperty('--portal-tabs-h', `${bar.offsetHeight}px`)
    publish()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish)
    observer?.observe(bar, { box: 'border-box' })
    return () => {
      observer?.disconnect()
      root.style.removeProperty('--portal-tabs-h')
    }
  }, [tabbed])

  return (
    <div data-shell="portal" className="flex min-h-viewport flex-col bg-page-alt font-ui">
      <SkipLink />
      <header className="sticky top-0 z-20 border-b border-border bg-card pt-safe-top">
        <div className="mx-auto flex w-full max-w-[1240px] items-center gap-1 px-4 py-3 sm:gap-2.5">
          {back && isMobile && !nav.some((item) => item.to === pathname) ? (
            <button type="button" onClick={goBack} aria-label={t('Back')} className={HEADER_BUTTON}>
              <Icon name={rtl ? 'ArrowRight' : 'ArrowLeft'} size={16} />
            </button>
          ) : null}
          <NavLink
            to={config.base || '/'}
            end
            className="flex min-w-0 items-center gap-2.5 no-underline hover:no-underline"
          >
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] bg-salis-blue text-white">
              <Icon name={config.icon} size={16} />
            </span>
            {/* The technician's header also carries back, search and
                notifications, so on a phone the chip is all that shows: the
                name is still read out. */}
            <span
              className={cn(
                'min-w-0 flex-col',
                technician ? 'sr-only sm:not-sr-only sm:flex' : 'flex',
              )}
            >
              <span className="truncate font-display text-sm font-bold leading-tight text-heading">
                SALIS AUTO
              </span>
              <span className="truncate text-[11px] leading-tight text-muted">
                {t(config.title)}
              </span>
            </span>
          </NavLink>

          {/* Inline nav on the desktop design's side of the 860px line; the
              bottom bar covers everything below it. This used to switch at
              Tailwind's `md` (768px), which put the full desktop header — nav,
              long demo badge and user block — onto an iPad in portrait, where
              it needed about 990px and overflowed every tablet width the sweep
              checks. See `desktop:` in tailwind.config.js. */}
          {tabbed && !railed ? (
            <nav
              aria-label={t(config.title)}
              data-shell-nav="inline"
              className="ms-4 hidden min-w-0 items-center gap-1 desktop:flex"
            >
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end ?? false}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-1.5 rounded-md px-3 py-1.5 font-action text-[13px] font-medium no-underline transition-colors hover:no-underline',
                      isActive
                        ? 'bg-salis-blue text-white'
                        : 'text-heading hover:bg-salis-blue/[.08]'
                    )
                  }
                >
                  <Icon name={item.icon} size={14} />
                  {t(item.label)}
                </NavLink>
              ))}
            </nav>
          ) : null}

          <span className="flex-1" />

          {/* Compact, as in the customer app's equally narrow header: the
              full label is 256px wide and this row cannot spare it. The badge
              still reads DEMO, and its `title` carries the whole sentence. */}
          <DemoBadge compact />

          {technician ? <TechnicianTools /> : null}

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('Switch language')}
            className="flex h-8 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-md border-none bg-transparent px-2 font-action text-xs font-medium text-muted transition-colors hover:bg-salis-blue/[.08] hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            <Icon name="Globe" size={14} />
            {/* On a phone the label cost the brand its name — "SALIS A…" on a
                393px iPhone — so below `sm` the globe alone carries the
                control, named by its aria-label, as the public header does. */}
            <span lang={rtl ? 'en' : 'ar'} className="hidden sm:inline">
              {rtl ? 'English' : 'عربي'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('Toggle theme')}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border-none bg-transparent text-muted transition-colors hover:bg-salis-blue/[.08] hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
          </button>

          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden />

          <span className="hidden min-w-0 items-center gap-2 sm:flex">
            <Avatar name={userName} aria-hidden />
            <span className="hidden min-w-0 flex-col desktop:flex">
              <span className="max-w-[160px] truncate text-[13px] font-semibold leading-tight text-heading">
                {userName}
              </span>
              <span className="text-[11px] leading-tight text-muted">{roleLabel}</span>
            </span>
          </span>

          {/* Through the confirmation screen, never straight to /login — the
              same decision the operational sidebar records. */}
          <NavLink
            to="/logout-confirmation"
            aria-label={t('Logout')}
            className="flex h-8 items-center gap-1.5 rounded-md px-2 font-action text-xs font-medium text-salis-orange-ink no-underline transition-colors hover:bg-salis-orange-ink hover:text-white hover:no-underline dark:hover:text-on-orange"
          >
            <Icon name="LogOut" size={15} />
            <span className="hidden sm:inline">{t('Logout')}</span>
          </NavLink>
        </div>
      </header>

      {/* The bottom bar is `fixed`, so the page has to reserve its height
          itself — and that reservation has to include the home-indicator inset
          the bar now pads itself by, or the last row still ends up under it.
          `--bottom-bar-h` is a screen's action bar and the tabs under it;
          without one, 5rem is the tabs and the gap above them. */}
      {/* A row, so a railed surface can put its nav beside the content. With
          no rail the row holds one child and the layout is what it always
          was: a centred column capped at the reading width. */}
      <div className={cn('flex w-full flex-1', railed && 'mx-auto max-w-[1200px]')}>
        {railed ? (
          <nav
            aria-label={t(config.title)}
            data-shell-nav="rail"
            className="hidden w-[232px] flex-shrink-0 flex-col gap-0.5 border-e border-border bg-card p-3 desktop:flex"
          >
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end ?? false}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md px-3 py-2 font-action text-[13px] font-medium no-underline transition-colors hover:no-underline',
                    isActive
                      ? 'bg-salis-blue text-white'
                      : 'text-heading hover:bg-salis-blue/[.08]'
                  )
                }
              >
                <Icon name={item.icon} size={16} />
                <span className="truncate">{t(item.label)}</span>
              </NavLink>
            ))}
          </nav>
        ) : null}
        {/* `tabIndex={-1}`: the skip link's target has to be able to take
            focus, or following the link scrolls the page and leaves focus on
            <body>, and the next Tab starts back at the top of the chrome. */}
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'w-full flex-1 p-4 outline-none desktop:px-10 desktop:pb-12 desktop:pt-8',
            railed ? 'min-w-0' : 'mx-auto max-w-[1240px]',
            tabbed && 'pb-[calc(1rem+var(--bottom-bar-h,5rem)+var(--safe-bottom))] desktop:pb-12'
          )}
        >
          {technician ? <OfflineBanner className="mb-3" /> : null}
          {technician ? <RunningTimerBannerMount className="mb-3" /> : null}
          {children}
        </main>
      </div>

      {/* The design's bottom tab bar, on viewports where the inline nav or
          the rail is hidden. Rendered only when there is more than one
          destination — a one-tab bar is chrome with nothing to say. */}
      {tabbed ? (
        <nav
          ref={tabBar}
          aria-label={t(config.title)}
          data-shell-nav="tabs"
          data-hide-on-keyboard
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end desktop:hidden"
        >
          {tabs.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end ?? false}
              onClick={hapticSelection}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 py-2.5 no-underline transition-colors hover:no-underline',
                  isActive ? 'text-link' : 'text-muted'
                )
              }
            >
              <Icon name={item.icon} size={19} />
              <span className="font-action text-xs font-semibold">{t(item.label)}</span>
            </NavLink>
          ))}
        </nav>
      ) : null}
    </div>
  )
}

const HEADER_BUTTON =
  'flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border-none bg-transparent text-muted transition-colors hover:bg-salis-blue/[.08] hover:text-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue'

/** Search (⌘K as well) and notifications in the technician's header. */
function TechnicianTools() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { open, setOpen } = useGlobalSearch()
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('Search')}
        aria-haspopup="dialog"
        className={HEADER_BUTTON}
      >
        <Icon name="Search" size={14} />
      </button>
      <button
        type="button"
        onClick={() => navigate('/notification-center')}
        aria-label={t('Notifications')}
        className={HEADER_BUTTON}
      >
        <Icon name="Bell" size={14} />
      </button>
      <GlobalSearchPalette open={open} onClose={() => setOpen(false)} />
    </>
  )
}
