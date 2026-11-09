import { useState } from 'react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { useBiLabel } from '@/components/ui/BiLabel'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Role-filtered, grouped, collapsible sidebar, drawn as the Workshop Flow
 *  canvas draws `Sidebar.dc.html`.
 *
 *  Navy in **both** themes: the canvas ships one sidebar artboard, not a light
 *  and a dark one, so the surface and its ink come from `--salis-navy` and the
 *  `--on-navy-*` trio rather than from `--surface-sidebar`, which follows the
 *  theme and is no longer read here.
 *
 *  Groups a role can't see are gone, not disabled — the user chose "hide it
 *  entirely" during design review. Every group starts expanded.
 *
 *  Three places this deliberately departs from the artboard, because the
 *  artboard is one role's mock-up and the component has to serve every role,
 *  with only the data the app can actually back:
 *
 *  - **The three groups and twenty items are not hard-coded.** They come from
 *    `useSession().nav`, which is already filtered by role, grant and feature
 *    flag. Hard-coding the canvas's list would show a technician the finance
 *    and HR sections, which is the one thing the design review ruled out.
 *  - **The count badges are not drawn.** The artboard pins 27 on Job cards and
 *    6 on Approvals; `NavItem` carries no count, and there is no count source
 *    to read one from. Inventing the numbers is what `check-no-fake` exists to
 *    stop, so the badge is left out until a real count exists to put in it.
 *  - **The branch switcher is a badge**, for the reason `BranchBadge` gives.
 *
 *  The language toggle and logout are kept though the artboard omits them —
 *  an artboard that cannot sign out is a drawing, not a shell. */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t, rtl } = usePreferences()
  const { nav } = useSession()
  const [collapsed, setCollapsed] = useState<readonly string[]>([])
  const navName = useBiLabel('Main navigation')

  const toggleGroup = (label: string) =>
    setCollapsed((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    )

  return (
    <aside
      data-shell-nav="sidebar"
      className="flex h-full w-sidebar flex-shrink-0 flex-col gap-6 bg-salis-navy px-4 py-6 text-on-navy"
    >
      <Wordmark onNavigate={onNavigate} />
      <BranchBadge />

      <nav aria-label={navName.both} className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {nav.map((group) => {
          const open = !collapsed.includes(group.label)
          return (
            <div key={group.label} className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                aria-expanded={open}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md border-none bg-transparent px-3 pb-1.5 text-start text-xs font-semibold text-on-navy-muted transition-colors duration-200 hover:text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <GroupHeading label={group.label} />
                <Icon
                  name={open ? 'ChevronDown' : rtl ? 'ChevronLeft' : 'ChevronRight'}
                  size={14}
                  className="flex-shrink-0"
                />
              </button>
              {open ? (
                <div className="flex flex-col gap-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.label}
                      to={item.route ?? '#'}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-12 items-center gap-3 rounded-md px-3 py-1.5 no-underline',
                          'transition-colors duration-200',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright',
                          isActive
                            ? 'bg-salis-blue text-on-navy'
                            : 'text-on-navy-idle hover:bg-navy-raised hover:text-on-navy'
                        )
                      }
                    >
                      <Icon name={group.icon} size={20} className="flex-shrink-0" />
                      <ItemLabel label={item.label} />
                    </NavLink>
                  ))}
                </div>
              ) : null}
            </div>
          )
        })}
      </nav>

      <div className="flex flex-col gap-1">
        <LanguageToggle />
        {/* Logout routes through the confirmation screen — the prototypes
            linked straight to Login and orphaned LogoutConfirmation. */}
        <NavLink
          to="/logout-confirmation"
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-3 rounded-md px-3 py-1.5 text-sm font-semibold text-on-navy-idle no-underline transition-colors duration-200 hover:bg-navy-raised hover:text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
        >
          <Icon name="LogOut" size={20} className="flex-shrink-0" />
          <span>{t('Logout')}</span>
        </NavLink>
      </div>

      <UserFooter />
    </aside>
  )
}

/** The wordmark, set the way the artboard sets it: Montserrat, "AUTO" in the
 *  bright blue, and the Arabic reading of the name beneath it. Pinned LTR —
 *  "SALIS AUTO" is a name, not prose, and reverses in an RTL paragraph. */
function Wordmark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <NavLink
      to="/"
      onClick={onNavigate}
      className="flex flex-col gap-0.5 px-2 text-on-navy no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
    >
      <span dir="ltr" className="font-display text-[22px] font-bold tracking-[.04em]">
        SALIS <span className="text-salis-bright">AUTO</span>
      </span>
      <span lang="ar" className="text-[13px] text-on-navy-muted">
        سلس أوتو
      </span>
    </NavLink>
  )
}

/** Which branch this session is scoped to.
 *
 *  The artboard draws this as a switcher with a chevron. There is no
 *  branch-switch action on the session — `SessionUser.branchId` is set by the
 *  server and nothing in the app changes it — so it is drawn as the badge it
 *  actually is. A chevron on a control that cannot open anything is a worse
 *  lie than a missing chevron. Renders nothing at all when the branch cannot
 *  be resolved, rather than a placeholder row. */
function BranchBadge() {
  const { user } = useSession()
  const { rtl } = usePreferences()
  const { data: branches } = useCollection('branches', undefined, {
    enabled: Boolean(user?.branchId),
  })
  const branch = branches?.find((b) => b._id === user?.branchId)
  if (!branch) return null

  const primary = rtl ? branch.nameAr : branch.name
  const secondary = rtl ? branch.name : branch.nameAr
  return (
    <div className="flex min-h-[52px] flex-col justify-center gap-0.5 rounded-md border border-navy-line bg-navy-raised px-3 py-2">
      <span className="text-sm font-semibold text-on-navy">{primary}</span>
      <span aria-hidden="true" lang={rtl ? 'en' : 'ar'} className="text-xs text-on-navy-muted">
        {branch.city} · {secondary}
      </span>
    </div>
  )
}

/** Who is signed in, at the foot of the rail as the artboard puts it. */
function UserFooter() {
  const { userName, roleLabel } = useSession()
  return (
    <div className="flex items-center gap-3 border-t border-navy-line pt-3">
      <Avatar name={userName} size={40} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-on-navy">{userName}</span>
        <span className="truncate text-xs text-on-navy-muted">{roleLabel}</span>
      </div>
    </div>
  )
}

/** A nav item's label in both languages.
 *
 *  `BiLabel` cannot be used here: its sub-label is `text-muted`, a grey picked
 *  to sit on a light card, and on the navy rail it falls to about 2:1. These
 *  spans carry the same structure — session language leading, the other
 *  beneath it, `aria-hidden` so a reader does not voice every item twice —
 *  with the rail's own ink. */
function ItemLabel({ label }: { label: string }) {
  const { primary, secondary, otherLang } = useBiLabel(label)
  return (
    <span className="flex min-w-0 flex-1 flex-col leading-tight">
      <span className="truncate text-sm font-semibold">{primary}</span>
      <span aria-hidden="true" lang={otherLang} className="truncate text-[11px] opacity-80">
        {secondary}
      </span>
    </span>
  )
}

/** A group heading, in both languages on one line — the artboard sets these as
 *  "التشغيل · Operations". */
function GroupHeading({ label }: { label: string }) {
  const { both } = useBiLabel(label)
  return <span className="flex-1 truncate">{both}</span>
}

function LanguageToggle() {
  const { rtl, toggleLanguage } = usePreferences()
  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border-none bg-transparent px-3 py-1.5 text-sm font-semibold text-on-navy-idle transition-colors duration-200 hover:bg-navy-raised hover:text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
    >
      <Icon name="Globe" size={20} className="flex-shrink-0" />
      <span>{rtl ? 'English' : 'عربي'}</span>
    </button>
  )
}
