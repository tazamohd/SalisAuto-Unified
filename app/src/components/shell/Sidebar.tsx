import { useMemo, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { useBiLabel } from '@/components/ui/BiLabel'
import { Icon } from '@/components/ui/Icon'
import {
  APPROVALS_ROUTE,
  APPROVALS_SCREEN,
  designNavFor,
  designNavItemFor,
  designNavMatches,
  type DesignNavGroup,
  type DesignNavGroupKey,
  type DesignNavItem,
} from '@/data/design-nav'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useApprovalsWaiting } from './Topbar'

/** The design nav, filtered to what this session may open. */
export function useDesignNav(): DesignNavGroup[] {
  const { can, canScreen, featureOff } = useSession()
  return useMemo(() => designNavFor(canScreen, featureOff, can), [can, canScreen, featureOff])
}

/** Focus ring on navy: 3px blue-bright, 2px offset (MASTER §7). Exported for
 *  the other navy navs (the Control Room's sidebar and rail). */
export const FOCUS_ON_NAVY =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'

/** Secondary text on navy. `muted` is tuned for white and raised surfaces and
 *  drops under 4.5:1 on navy, so the sidebar's sub-lines are white at 70%. */
const SUB_ON_NAVY = 'text-white/70'

/** Navy sidebar (Sidebar Redesign, option B; MASTER §5).
 *
 *  Logo, branch, a menu search, then ten groups of 44px one-line links;
 *  every group starts open, and each group heading collapses its links. The
 *  search filters by a link's names and by the names of the pages folded into
 *  it as tabs, and opens every group while it has text. Links a role cannot
 *  open are absent rather than disabled — the design-review decision `navFor`
 *  already encoded, applied here through `designNavFor`. Navy in both themes. */
export function Sidebar({
  onNavigate,
  inDrawer = false,
}: {
  onNavigate?: () => void
  /** In the mobile drawer the header bar has no theme control, so the
   *  footer row carries it. */
  inDrawer?: boolean
}) {
  const { t } = usePreferences()
  /* The rail is named in both languages, the way every board label is: a
   * reader in either language hears what the landmark is. */
  const navName = useBiLabel('Main navigation')
  const groups = useDesignNav()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')
  const [toggled, setToggled] = useState<Partial<Record<DesignNavGroupKey, boolean>>>({})

  /* The link that owns the open page — its own route or one of its tabs —
   * stays lit. Every group starts open; once the user toggles a group, their
   * choice stands. */
  const activeKey = designNavItemFor(pathname, groups)?.key
  const searching = query.trim() !== ''
  const shown = groups
    .map((group) => ({ group, items: group.items.filter((item) => designNavMatches(item, query)) }))
    .filter(({ items }) => items.length > 0)

  return (
    <aside
      data-shell-nav="sidebar"
      className="flex h-full w-sidebar flex-shrink-0 flex-col bg-sidebar font-ui text-white"
    >
      <nav aria-label={navName.both} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
        <Wordmark onNavigate={onNavigate} />
        <BranchSwitcher onNavigate={onNavigate} />
        <MenuSearch value={query} onChange={setQuery} />
        {inDrawer ? <DrawerApprovalsLink active={pathname === APPROVALS_ROUTE} onNavigate={onNavigate} /> : null}
        <div className="flex flex-col gap-1.5">
          {shown.map(({ group, items }) => {
            const open = searching || !toggled[group.key]
            const listId = `nav-group-${group.key}`
            return (
              <div key={group.key} className="flex flex-col gap-0.5">
                {group.en ? (
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => setToggled((prev) => ({ ...prev, [group.key]: open }))}
                    className={cn(
                      'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border-none bg-transparent px-2 text-start text-xs font-semibold',
                      SUB_ON_NAVY,
                      'transition-colors duration-200 hover:bg-sidebar-hover hover:text-white motion-reduce:transition-none',
                      FOCUS_ON_NAVY
                    )}
                  >
                    <Bilingual
                      inline
                      en={group.en}
                      ar={group.ar}
                      className="min-w-0 flex-1 text-xs font-semibold"
                      subClassName="font-semibold text-white/70"
                    />
                    <span dir="ltr" className="font-mono text-[11px]">{group.items.length}</span>
                    <Icon
                      name="ChevronDown"
                      size={16}
                      className={cn(
                        'flex-shrink-0 transition-transform duration-200 motion-reduce:transition-none',
                        !open && 'ltr:-rotate-90 rtl:rotate-90'
                      )}
                    />
                  </button>
                ) : null}
                {open ? (
                  <div id={listId} className="flex flex-col gap-0.5">
                    {items.map((item) => (
                      <SidebarLink key={item.key} item={item} active={item.key === activeKey} onNavigate={onNavigate} />
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })}
          {shown.length === 0 ? (
            <p role="status" className={cn('m-0 px-2 py-3 text-[13px]', SUB_ON_NAVY)}>
              {t('No menu items match')}
            </p>
          ) : null}
        </div>
      </nav>
      <SidebarFooter onNavigate={onNavigate} withThemeToggle={inDrawer} withIdentity={inDrawer} />
    </aside>
  )
}

/** Approvals left the sidebar for the desktop header bar. Below 860px that
 *  bar is replaced by the mobile app bar, which has no room for it, so the
 *  drawer carries the inbox for the roles that may open it. */
function DrawerApprovalsLink({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const { canScreen } = useSession()
  /* The link is a component of its own so that a role without the inbox never
   * asks the server for a queue it would be refused. */
  return canScreen(APPROVALS_SCREEN) ? <ApprovalsLink active={active} onNavigate={onNavigate} /> : null
}

function ApprovalsLink({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const { t } = usePreferences()
  const waiting = useApprovalsWaiting()
  return (
    <Link
      to={APPROVALS_ROUTE}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 flex-shrink-0 items-center gap-3 rounded-md px-3 text-sm no-underline',
        'transition-colors duration-200 motion-reduce:transition-none',
        FOCUS_ON_NAVY,
        active ? 'bg-salis-blue font-semibold text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white'
      )}
    >
      <Icon name="Inbox" size={20} className="flex-shrink-0" />
      <span className="min-w-0 flex-1 truncate">{t('Approval Inbox')}</span>
      {waiting > 0 ? <CountBadge useCount={() => waiting} /> : null}
    </Link>
  )
}

/** Filters the links below it as you type. Not the global search: that is
 *  the header's palette (⌘K), which searches records, not the menu. */
function MenuSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = usePreferences()
  return (
    <label className="flex h-11 flex-shrink-0 items-center gap-2 rounded-md bg-white/5 px-3 text-white/70 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-salis-bright">
      <Icon name="Search" size={18} className="flex-shrink-0" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('Search the menu')}
        placeholder={t('Search the menu')}
        className="h-full min-w-0 flex-1 border-none bg-transparent text-sm text-white outline-none placeholder:text-white/70"
      />
    </label>
  )
}

/** The logo artwork in place of the text wordmark. The sidebar is navy in
 *  both themes, so it always takes the reversed (white-wordmark) file; the
 *  alt is the brand name itself, the same accessible name `BrandLogo` uses. */
function Wordmark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <NavLink
      to="/dashboard"
      onClick={onNavigate}
      className={cn('flex justify-center rounded-md px-2 py-1 text-white no-underline', FOCUS_ON_NAVY)}
    >
      <img
        src="/assets/logo-reversed-white.png"
        alt="SALIS AUTO"
        width={500}
        height={500}
        className="h-28 w-28"
      />
    </NavLink>
  )
}

/** The branch the session works in.
 *
 *  The session carries a `branchId` but no branch name, and there is no
 *  branch switch on the API yet, so this cannot pretend to switch. It opens
 *  the Branches screen for a role that may see it; for any other role it is a
 *  label, not a control that goes nowhere.
 *
 *  It used to show an organisation name when the local demo-account directory
 *  held one. That directory is gone — accounts come from the server now — and
 *  the session has no organisation name to put here, so it shows none rather
 *  than one it invented. */
function BranchSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { canScreen } = useSession()
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <Bilingual en="Branches" ar="الفروع" subClassName={SUB_ON_NAVY} />
      </span>
      <Icon name="ChevronDown" size={16} />
    </>
  )
  const frame = 'flex min-h-[52px] items-center gap-3 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-start text-white'
  if (!canScreen('Branches')) return <div className={frame}>{body}</div>
  return (
    <NavLink
      to="/branches"
      onClick={onNavigate}
      className={cn(frame, 'no-underline transition-colors duration-200 hover:bg-sidebar-hover motion-reduce:transition-none', FOCUS_ON_NAVY)}
    >
      {body}
    </NavLink>
  )
}

/** One 44px link: icon and the name in the reading language. The other
 *  language's name is the link's tooltip, with the pages folded into it.
 *  A plain `Link`: the link is current on any of its tabs' routes too, which
 *  `NavLink`'s own path match does not know. */
function SidebarLink({ item, active, onNavigate }: { item: DesignNavItem; active: boolean; onNavigate?: () => void }) {
  const { rtl } = usePreferences()
  const other = rtl ? item.en : item.ar
  const tabs = (item.tabs ?? []).map((tab) => (rtl ? tab.ar : tab.en))
  return (
    <Link
      to={item.route}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      title={tabs.length > 1 ? `${other} · ${tabs.join(rtl ? '، ' : ', ')}` : other}
      /* A one-page item's tooltip is the other language's name alone, so the
         link declares that language; its visible name carries its own lang. */
      lang={tabs.length > 1 ? undefined : rtl ? 'en' : 'ar'}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm no-underline',
        'transition-colors duration-200 motion-reduce:transition-none',
        FOCUS_ON_NAVY,
        active ? 'bg-salis-blue font-semibold text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white'
      )}
    >
      <Icon name={item.icon} size={20} className="flex-shrink-0" />
      <span lang={rtl ? 'ar' : 'en'} className="min-w-0 flex-1 truncate">
        {rtl ? item.ar : item.en}
      </span>
      {item.count ? <CountBadge useCount={item.count} /> : null}
    </Link>
  )
}

/** Rendered as its own component so `useCount` is a hook with a stable call
 *  site, whatever the role filter did to the list around it. */
function CountBadge({ useCount }: { useCount: () => number | undefined }) {
  const count = useCount()
  if (!count) return null
  return (
    <span
      dir="ltr"
      className="inline-flex h-[22px] min-w-6 flex-shrink-0 items-center justify-center rounded-full bg-salis-orange px-1.5 font-mono text-xs font-semibold text-on-orange"
    >
      {count}
    </span>
  )
}

/** Language, theme (in a drawer), sign-out and the signed-in user. Exported so
 *  every navy sidebar ends the same way; the Control Room's reuses it. On the
 *  desktop app sidebar the header bar now carries language and the signed-in
 *  user, so `withIdentity={false}` leaves this footer with sign-out alone. */
export function SidebarFooter({
  onNavigate,
  withThemeToggle,
  withIdentity = true,
}: {
  onNavigate?: () => void
  withThemeToggle: boolean
  withIdentity?: boolean
}) {
  const { t, rtl, toggleLanguage, theme, toggleTheme } = usePreferences()
  const { userName, roleMeta } = useSession()
  const row = cn(
    'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-2 text-[13px] font-semibold text-white/85 no-underline',
    'transition-colors duration-200 hover:bg-sidebar-hover hover:text-white motion-reduce:transition-none',
    FOCUS_ON_NAVY
  )
  return (
    <div className="flex flex-col gap-2 border-t border-white/15 p-3">
      <div className="flex items-center gap-1">
        {withIdentity ? (
          <button type="button" onClick={toggleLanguage} lang={rtl ? 'en' : 'ar'} className={cn(row, 'cursor-pointer border-none bg-transparent')}>
            <Icon name="Globe" size={16} />
            <span>{rtl ? 'English' : 'عربي'}</span>
          </button>
        ) : null}
        {withThemeToggle ? (
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('Toggle theme')}
            className={cn(row, 'flex-none cursor-pointer border-none bg-transparent px-3')}
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
          </button>
        ) : null}
        {/* Logout routes through the confirmation screen — the prototypes
            linked straight to Login and orphaned LogoutConfirmation. */}
        <NavLink to="/logout-confirmation" onClick={onNavigate} className={row}>
          <Icon name="LogOut" size={16} />
          <span>{t('Logout')}</span>
        </NavLink>
      </div>
      {withIdentity ? (
        <div className="flex items-center gap-3 px-1 py-1">
          <span
            aria-hidden
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-sm font-semibold text-white"
          >
            {initials(userName)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{userName}</span>
            <Bilingual inline en={roleMeta.label} ar={roleMeta.ar} className="truncate text-xs text-white/70" subClassName="text-white/70" />
          </span>
        </div>
      ) : null}
    </div>
  )
}

/** First letters of the first two words: «خالد العمري» → «خع». */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}
