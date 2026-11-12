import { useMemo } from 'react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { activeDemoAccount } from '@/data/demo-accounts'
import { designNavFor, type DesignNavGroup, type DesignNavItem } from '@/data/design-nav'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { BrandWordmark } from './BrandLogo'

/** The design nav, filtered to what this session may open. */
export function useDesignNav(): DesignNavGroup[] {
  const { canScreen, featureOff } = useSession()
  return useMemo(() => designNavFor(canScreen, featureOff), [canScreen, featureOff])
}

/** Focus ring on navy: 3px blue-bright, 2px offset (MASTER §7). Exported for
 *  the other navy navs (the Control Room's sidebar and rail). */
export const FOCUS_ON_NAVY =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'

/** Secondary text on navy. `muted` is tuned for white and raised surfaces and
 *  drops under 4.5:1 on navy, so the sidebar's sub-lines are white at 70%. */
const SUB_ON_NAVY = 'text-white/70'

/** Navy sidebar, 264px (Sidebar.dc.html, MASTER §5).
 *
 *  Wordmark, branch, three groups of 48px links with the Arabic name over the
 *  English, and the signed-in user at the foot. Links a role cannot open are
 *  absent rather than disabled — the design-review decision `navFor` already
 *  encoded, applied here through `designNavFor`. Navy in both themes. */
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
  const groups = useDesignNav()

  return (
    <aside
      data-shell-nav="sidebar"
      className="flex h-full w-sidebar flex-shrink-0 flex-col bg-sidebar font-ui text-white"
    >
      <nav aria-label={t('Main navigation')} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-6">
        <Wordmark onNavigate={onNavigate} />
        <BranchSwitcher onNavigate={onNavigate} />
        {groups.map((group) => (
          <div key={group.key} className="flex flex-col gap-1">
            <Bilingual
              inline
              en={group.en}
              ar={group.ar}
              className="px-3 pb-1.5 text-xs font-semibold text-white/70"
              subClassName="font-semibold text-white/70"
            />
            {group.items.map((item) => (
              <SidebarLink key={item.key} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
      </nav>
      <SidebarFooter onNavigate={onNavigate} withThemeToggle={inDrawer} />
    </aside>
  )
}

function Wordmark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <NavLink
      to="/dashboard"
      onClick={onNavigate}
      className={cn('flex rounded-md px-2 text-white no-underline', FOCUS_ON_NAVY)}
    >
      <BrandWordmark arabic />
    </NavLink>
  )
}

/** The branch the session works in.
 *
 *  The session carries a `branchId` but no branch name, and there is no
 *  branch switch on the API yet, so this cannot pretend to switch. It names
 *  the organisation where the demo account recorded one, and opens the
 *  Branches screen for a role that may see it; for any other role it is a
 *  label, not a control that goes nowhere. */
function BranchSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { canScreen, live } = useSession()
  const organisation = live ? undefined : activeDemoAccount()?.organizationName?.trim() || undefined
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        {organisation ? (
          <>
            <span className="truncate text-sm font-semibold">{organisation}</span>
            <Bilingual inline en="Branches" ar="الفروع" className="truncate text-xs" subClassName={SUB_ON_NAVY} />
          </>
        ) : (
          <Bilingual en="Branches" ar="الفروع" subClassName={SUB_ON_NAVY} />
        )}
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

function SidebarLink({ item, onNavigate }: { item: DesignNavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.route}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-md px-3 py-1.5 no-underline',
          'transition-colors duration-200 motion-reduce:transition-none',
          FOCUS_ON_NAVY,
          isActive ? 'bg-salis-blue text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white'
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon name={item.icon} size={20} className="flex-shrink-0" />
          <Bilingual
            en={item.en}
            ar={item.ar}
            className="flex-1"
            subClassName={isActive ? 'text-white/85' : 'text-white/70'}
          />
          {item.count ? <CountBadge useCount={item.count} /> : null}
        </>
      )}
    </NavLink>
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
 *  every navy sidebar ends the same way; the Control Room's reuses it. */
export function SidebarFooter({ onNavigate, withThemeToggle }: { onNavigate?: () => void; withThemeToggle: boolean }) {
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
        <button type="button" onClick={toggleLanguage} lang={rtl ? 'en' : 'ar'} className={cn(row, 'cursor-pointer border-none bg-transparent')}>
          <Icon name="Globe" size={16} />
          <span>{rtl ? 'English' : 'عربي'}</span>
        </button>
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
    </div>
  )
}

/** First letters of the first two words: «خالد العمري» → «خع». */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}
