import { useMemo, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import type { PartnerKind } from '@contract'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import {
  PartnerError,
  PartnerLoading,
  PartnerNotMember,
  PartnerOffline,
  PartnerSuspended,
  PartnerUnavailable,
} from '@/components/partner/PartnerStates'
import { PARTNER_NAV, PARTNER_RAIL_LABEL, type PartnerNavGroup, type PartnerNavItem } from '@/data/partner-nav'
import { PARTNER_KIND_LABEL, PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { PartnerMeProvider, usePartnerMe, usePartnerMeData } from '@/data/usePartnerMe'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { BrandWordmark } from './BrandLogo'

/** The chrome for the partner portals — insurer, fleet and supplier.
 *
 *  Three compositions from the boards (`INSHome`, `FLTHome`, `SUPHome` in
 *  `project/partner-portals/`), not one layout squeezed:
 *
 *   - **Web** (861px and up): a 248px navy sidebar — wordmark, the partner
 *     organisation's name, then the kind's grouped nav with a blue active
 *     item — beside a top bar carrying the organisation chip, the bell with
 *     its orange count, language, theme and the member;
 *   - **Tablet** (640 to 860px): an 80px navy icon rail with one-word labels;
 *   - **Phone** (under 640px): a navy app bar and a bottom tab bar of at most
 *     four tabs plus «More», which opens the full nav in a drawer.
 *
 *  The nav comes from `data/partner-nav.ts`, keyed by the organisation's
 *  kind, and every item is filtered through `canScreen`, so a destination is
 *  absent until its screen is registered. Dark mode is the tokens' job: the
 *  navy surfaces are navy in both themes and everything else reads the theme
 *  tokens.
 *
 *  **Not here: the global search field.** The boards draw one, but there is no
 *  partner-side search endpoint, and a field that cannot find anything is a
 *  placeholder. It joins the top bar with the first portal screen that has
 *  something to search.
 *
 *  The shell also owns `PartnerMeProvider`, so every screen inside it reads
 *  the organisation with `usePartnerMe()` and none fetches it again. When
 *  `/partner/me` fails the chrome stays and the content area says why. */
export function PartnerShell({ children }: { children: ReactNode }) {
  return (
    <PartnerMeProvider>
      <PartnerFrame>{children}</PartnerFrame>
    </PartnerMeProvider>
  )
}

/** Focus ring on navy: 3px blue-bright, 2px offset (MASTER §7). */
const FOCUS_ON_NAVY =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'

const FOCUS_ON_PAGE =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** The nav this member may open: the kind's groups, minus every item whose
 *  screen the session cannot open, minus groups left empty. Before the
 *  organisation is known there is only the overview. */
function usePartnerNav(kind: PartnerKind | null): PartnerNavGroup[] {
  const { canScreen } = useSession()
  return useMemo(() => {
    const groups = kind ? PARTNER_NAV[kind] : []
    return groups
      .map((group) => ({ ...group, items: group.items.filter((item) => canScreen(item.screen)) }))
      .filter((group) => group.items.length > 0)
  }, [kind, canScreen])
}

function PartnerFrame({ children }: { children: ReactNode }) {
  const { t } = usePreferences()
  const me = usePartnerMeData()
  const kind = me?.organization.kind ?? null
  const groups = usePartnerNav(kind)
  const [moreOpen, setMoreOpen] = useState(false)

  const flat = groups.flatMap((group) => group.items)
  const tabs = flat.filter((item) => item.tab).slice(0, 4)

  return (
    <div data-shell="partner" className="flex min-h-viewport bg-page-alt font-ui">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-lg bg-salis-blue px-5 py-2.5 text-sm font-medium text-white"
      >
        {t('Skip to main content')}
      </a>

      {/* Web: the sidebar. */}
      <aside
        data-shell-nav="sidebar"
        className="sticky top-0 hidden h-viewport w-[248px] flex-shrink-0 flex-col bg-sidebar text-white desktop:flex"
      >
        <nav aria-label={t('Partner navigation')} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-6">
          <Brand org={me?.organization.name} kind={kind} />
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
                <SidebarLink key={item.key} item={item} />
              ))}
            </div>
          ))}
        </nav>
      </aside>

      {/* Tablet: the icon rail. */}
      <nav
        aria-label={t('Partner navigation')}
        data-shell-nav="rail"
        className="sticky top-0 hidden h-viewport w-20 flex-shrink-0 flex-col items-center gap-1 overflow-y-auto bg-sidebar px-2 py-4 text-white sm:flex desktop:hidden"
      >
        <NavLink to="/partner" aria-label={t('Partner home')} className={cn('mb-3 rounded-md p-1 text-white no-underline', FOCUS_ON_NAVY)}>
          <span dir="ltr" lang="en" className="font-display text-lg font-bold tracking-wide">
            S<span className="text-salis-bright">A</span>
          </span>
        </NavLink>
        {flat.map((item) => (
          <RailLink key={item.key} item={item} />
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <PhoneBar onMenu={() => setMoreOpen(true)} org={me?.organization.name} />
        <TopBar />
        <main
          id="main-content"
          tabIndex={-1}
          className="w-full flex-1 p-4 outline-none sm:px-8 sm:py-6 desktop:px-10 desktop:pb-12 desktop:pt-8 max-sm:pb-[calc(5.5rem+var(--safe-bottom))]"
        >
          <PartnerBody>{children}</PartnerBody>
        </main>
      </div>

      {/* Phone: the bottom tab bar. */}
      <nav
        aria-label={t('Bottom navigation')}
        data-shell-nav="tabs"
        data-hide-on-keyboard
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end sm:hidden"
      >
        <div className="flex h-14 items-stretch px-1">
          {tabs.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              end={item.end ?? false}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold leading-4 no-underline',
                  isActive ? 'text-link' : 'text-muted hover:text-body',
                  FOCUS_ON_PAGE,
                )
              }
            >
              <Icon name={item.icon} size={22} />
              <TabLabel item={item} />
            </NavLink>
          ))}
          <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(
                'flex min-h-[52px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-md border-none bg-transparent px-1 text-[11px] font-semibold leading-4 text-muted hover:text-body',
                FOCUS_ON_PAGE,
              )}
            >
              <Icon name="Menu" size={22} />
              <span>{t('More')}</span>
            </button>
        </div>
      </nav>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title={t('More')} side="end">
        <MoreSheet groups={groups} onNavigate={() => setMoreOpen(false)} />
      </Drawer>
    </div>
  )
}

/** The content area: the page, or — when `/partner/me` has not produced a
 *  partner — the reason, in the chrome's own voice. */
function PartnerBody({ children }: { children: ReactNode }) {
  const { state, reload } = usePartnerMe()
  const { rtl } = usePreferences()
  if (state.status === 'ready') return <>{children}</>
  if (state.status === 'loading') return <PartnerLoading />
  const { reason, messages } = state
  const server = messages ? (rtl ? messages.ar : messages.en) : undefined
  if (reason === 'unavailable') return <PartnerUnavailable />
  if (reason === 'not_a_partner') return <PartnerNotMember message={server} />
  if (reason === 'suspended') return <PartnerSuspended message={server} />
  if (reason === 'offline') return <PartnerOffline onRetry={() => void reload()} />
  return <PartnerError onRetry={() => void reload()} />
}

function Brand({ org, kind }: { org?: string; kind: PartnerKind | null }) {
  const { t, rtl } = usePreferences()
  return (
    <NavLink to="/partner" className={cn('flex flex-col gap-2 rounded-md px-2 text-white no-underline', FOCUS_ON_NAVY)}>
      <BrandWordmark arabic />
      <span className="flex flex-col border-t border-white/15 pt-2">
        <span className="truncate text-sm font-semibold">{org ?? t('Partner portal')}</span>
        {kind ? (
          <span className="truncate text-xs text-white/70">{rtl ? PARTNER_KIND_LABEL[kind].ar : PARTNER_KIND_LABEL[kind].en}</span>
        ) : null}
      </span>
    </NavLink>
  )
}

function SidebarLink({ item }: { item: PartnerNavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end ?? false}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-md px-3 py-1.5 no-underline',
          'transition-colors duration-200 motion-reduce:transition-none',
          FOCUS_ON_NAVY,
          isActive ? 'bg-salis-blue text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white',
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
        </>
      )}
    </NavLink>
  )
}

function RailLink({ item }: { item: PartnerNavItem }) {
  const { rtl } = usePreferences()
  const short = PARTNER_RAIL_LABEL[item.key]
  const label = short ? (rtl ? short.ar : short.en) : rtl ? item.ar : item.en
  return (
    <NavLink
      to={item.to}
      end={item.end ?? false}
      className={({ isActive }) =>
        cn(
          'flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-[11px] font-semibold leading-4 no-underline',
          'transition-colors duration-200 motion-reduce:transition-none',
          FOCUS_ON_NAVY,
          isActive ? 'bg-salis-blue text-white' : 'text-white/85 hover:bg-sidebar-hover hover:text-white',
        )
      }
    >
      <Icon name={item.icon} size={22} />
      <span lang={rtl ? 'ar' : 'en'} className="max-w-full truncate">
        {label}
      </span>
    </NavLink>
  )
}

function TabLabel({ item }: { item: PartnerNavItem }) {
  const { rtl } = usePreferences()
  const short = PARTNER_RAIL_LABEL[item.key]
  const label = short ? (rtl ? short.ar : short.en) : rtl ? item.ar : item.en
  return <span lang={rtl ? 'ar' : 'en'}>{label}</span>
}

/** Phone app bar: navy, wordmark and organisation, the bell. */
function PhoneBar({ onMenu, org }: { onMenu: () => void; org?: string }) {
  const { t } = usePreferences()
  return (
    <header className="flex flex-shrink-0 items-center gap-3 bg-sidebar px-4 pb-3 pt-[calc(0.75rem+var(--safe-top))] text-white sm:hidden">
      <NavLink to="/partner" className={cn('flex min-w-0 flex-1 flex-col rounded-md text-white no-underline', FOCUS_ON_NAVY)}>
        <BrandWordmark size="md" />
        <span className="truncate text-xs text-white/70">{org ?? t('Partner portal')}</span>
      </NavLink>
      <Bell onNavy />
      <button
        type="button"
        onClick={onMenu}
        aria-label={t('More')}
        aria-haspopup="dialog"
        className={cn(
          'inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white hover:bg-sidebar-hover',
          FOCUS_ON_NAVY,
        )}
      >
        <Icon name="Menu" size={20} />
      </button>
    </header>
  )
}

/** The bell: opens the overview, where pending workshop links wait for an
 *  answer. The count is the real number of those and nothing else. */
function Bell({ onNavy = false }: { onNavy?: boolean }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const count = usePartnerMeData()?.pendingLinks ?? 0
  return (
    <button
      type="button"
      onClick={() => navigate('/partner')}
      aria-label={count > 0 ? `${t('Notifications')}: ${count}` : t('Notifications')}
      className={cn(
        'relative inline-flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md border',
        onNavy
          ? cn('border-white/15 bg-white/5 text-white hover:bg-sidebar-hover', FOCUS_ON_NAVY)
          : cn('border-border bg-card text-body hover:bg-row-hover', FOCUS_ON_PAGE),
      )}
    >
      <Icon name="Bell" size={20} />
      {count > 0 ? (
        <span
          dir="ltr"
          aria-hidden
          className="absolute -top-1 end-[-4px] inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-salis-orange px-1 font-mono text-[11px] font-semibold text-on-orange"
        >
          {count}
        </span>
      ) : null}
    </button>
  )
}

/** Tablet and web top bar: organisation chip, bell, language, theme, member. */
function TopBar() {
  const { t, rtl, toggleLanguage, theme, toggleTheme } = usePreferences()
  const me = usePartnerMeData()
  return (
    <header className="relative z-[5] hidden flex-shrink-0 items-center gap-3 border-b border-border bg-card px-4 py-3 sm:flex desktop:px-10 desktop:py-4">
      <span className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-inset px-3 py-2 text-sm text-heading">
        <Icon name="Building2" size={18} className="flex-shrink-0 text-muted" />
        <span className="truncate font-semibold">{me?.organization.name ?? t('Partner portal')}</span>
      </span>
      <div className="flex-1" />
      <Bell />
      <button
        type="button"
        onClick={toggleLanguage}
        lang={rtl ? 'en' : 'ar'}
        className={cn(
          'inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 text-[13px] font-semibold text-body hover:bg-row-hover',
          FOCUS_ON_PAGE,
        )}
      >
        <Icon name="Globe" size={16} />
        <span>{rtl ? 'English' : 'عربي'}</span>
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t('Toggle theme')}
        className={cn(
          'inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-body hover:bg-row-hover',
          FOCUS_ON_PAGE,
        )}
      >
        <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={20} />
      </button>
      <Member />
    </header>
  )
}

/** The signed-in member, and the way out (through the confirmation screen,
 *  like every shell). */
function Member() {
  const { t, rtl } = usePreferences()
  const me = usePartnerMeData()
  const name = me?.member.name ?? ''
  const role = me ? PARTNER_ROLE_LABEL[me.member.role] : null
  return (
    <div className="flex items-center gap-2 ps-1">
      <span
        aria-hidden
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-salis-blue text-sm font-semibold text-white"
      >
        {initials(name)}
      </span>
      <span className="hidden min-w-0 flex-col desktop:flex">
        <span className="max-w-[160px] truncate text-sm font-semibold text-heading">{name}</span>
        {role ? <span className="max-w-[160px] truncate text-xs text-muted">{rtl ? role.ar : role.en}</span> : null}
      </span>
      <NavLink
        to="/logout-confirmation"
        aria-label={t('Logout')}
        className={cn(
          'inline-flex h-11 w-11 items-center justify-center rounded-md border border-border bg-card text-body no-underline hover:bg-row-hover',
          FOCUS_ON_PAGE,
        )}
      >
        <Icon name="LogOut" size={18} />
      </NavLink>
    </div>
  )
}

/** The phone's «More» sheet: the full nav, then language, theme and sign-out. */
function MoreSheet({ groups, onNavigate }: { groups: PartnerNavGroup[]; onNavigate: () => void }) {
  const { t, rtl, toggleLanguage, theme, toggleTheme } = usePreferences()
  const row = cn(
    'flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-start text-sm font-semibold text-heading no-underline hover:bg-row-hover',
    FOCUS_ON_PAGE,
  )
  return (
    <div className="flex flex-col gap-4 p-4">
      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-1">
          <Bilingual inline en={group.en} ar={group.ar} className="px-3 text-xs font-semibold text-muted" />
          {group.items.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              end={item.end ?? false}
              onClick={onNavigate}
              className={({ isActive }) => cn(row, isActive && 'bg-tint-blue text-link')}
            >
              <Icon name={item.icon} size={20} className="flex-shrink-0" />
              <Bilingual en={item.en} ar={item.ar} className="flex-1" />
            </NavLink>
          ))}
        </div>
      ))}
      <div className="flex flex-col gap-1 border-t border-border pt-3">
        <button type="button" onClick={toggleLanguage} lang={rtl ? 'en' : 'ar'} className={cn(row, 'cursor-pointer border-none bg-transparent')}>
          <Icon name="Globe" size={20} />
          <span>{rtl ? 'English' : 'عربي'}</span>
        </button>
        <button type="button" onClick={toggleTheme} className={cn(row, 'cursor-pointer border-none bg-transparent')}>
          <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={20} />
          <span>{t('Toggle theme')}</span>
        </button>
        <NavLink to="/logout-confirmation" onClick={onNavigate} className={row}>
          <Icon name="LogOut" size={20} />
          <span>{t('Logout')}</span>
        </NavLink>
      </div>
    </div>
  )
}

/** First letters of the first two words: «خالد العمري» → «خع». */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}
