import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { CHECK_IN_ROUTE, CHECK_IN_SCREEN } from '@/data/design-nav'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** The three route tabs. Labels are the design's short forms («البطاقات»,
 *  «استلام»), which are not the dictionary's full nav names. */
const TABS = [
  { key: 'home', en: 'Home', ar: 'الرئيسية', icon: 'LayoutGrid', route: '/dashboard', screen: 'Dashboard' },
  { key: 'cards', en: 'Job cards', ar: 'البطاقات', icon: 'ClipboardList', route: '/job-cards', screen: 'JobCards' },
  /* A «+» opens a new intake, which the API accepts only with `jobcards:c`. */
  { key: 'check-in', en: 'Check-in', ar: 'استلام', icon: 'Plus', route: CHECK_IN_ROUTE, screen: CHECK_IN_SCREEN, create: 'jobcards' },
] as const

/** Complete class names, so Tailwind sees them (MASTER §12). */
const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
}

/** One tab's frame. Exported for the Control Room's five-tab bar, which keeps
 *  this look over a different set of destinations. */
export const TAB_BAR_ITEM = cn(
  'flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold leading-4 no-underline',
  'transition-colors duration-200 motion-reduce:transition-none',
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
)

/** Four-item bottom tab bar (Dashboard.Mobile.dc.html, MASTER §10):
 *  الرئيسية · البطاقات · استلام · المزيد. 56px plus the home-indicator inset.
 *  The active tab is blue text with `aria-current="page"`; «المزيد» opens the
 *  nav drawer rather than a route. Tabs a role cannot open are left out, as
 *  in the sidebar. 11px labels are the one place MASTER §3 allows under 12. */
export function BottomTabBar({
  onOpenMore,
  moreExpanded,
  moreControls,
}: {
  onOpenMore: () => void
  moreExpanded: boolean
  /** Id of the drawer «المزيد» opens. */
  moreControls?: string
}) {
  const { t, rtl } = usePreferences()
  const { can, canScreen } = useSession()
  const tabs = TABS.filter((tab) => canScreen(tab.screen) && (!('create' in tab) || can(tab.create, 'c')))

  return (
    <nav
      aria-label={t('Bottom navigation')}
      data-shell-nav="tabs"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end"
    >
      <div className={cn('grid h-14 items-center px-1', COLUMNS[tabs.length + 1])}>
        {tabs.map((tab) => (
          <NavLink
            key={tab.key}
            to={tab.route}
            className={({ isActive }) => cn(TAB_BAR_ITEM, isActive ? 'text-link' : 'text-muted hover:text-body')}
          >
            <Icon name={tab.icon} size={22} />
            <span lang={rtl ? 'ar' : 'en'}>{rtl ? tab.ar : tab.en}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onOpenMore}
          aria-expanded={moreExpanded}
          aria-controls={moreControls}
          className={cn(TAB_BAR_ITEM, 'cursor-pointer border-none bg-transparent text-muted hover:text-body')}
        >
          <Icon name="Menu" size={22} />
          <span>{t('More')}</span>
        </button>
      </div>
    </nav>
  )
}

/** The tab bar's own height — 56px and its top line — without the
 *  home-indicator inset. What `--bottom-bar-h` carries while it is shown. */
export const TAB_BAR_HEIGHT = 'calc(3.5rem + 1px)'

/** Height the tab bar takes from the bottom of the scroll area, inset
 *  included — the padding `AppShell` gives the page so its last row clears
 *  the bar. */
export const TAB_BAR_CLEARANCE = `calc(${TAB_BAR_HEIGHT} + var(--safe-bottom))`
