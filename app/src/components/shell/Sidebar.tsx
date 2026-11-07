import { Fragment, useState } from 'react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isFinanceTerm, useFinanceTerms } from '@/lib/finance-terms'

/** Role-filtered, grouped, collapsible sidebar.
 *
 *  The sidebar is the reversed-logo ground: navy in both themes, not a surface
 *  that follows the page. That is why its colours are the `on-navy` /
 *  `navy-raised` / `navy-line` roles rather than `card` and `border` — those
 *  invert with the theme and this does not.
 *
 *  Every item carries both readings of its label, Arabic over English, because
 *  a workshop floor runs in both and the two-line item is how the design keeps
 *  a service advisor and an expat technician on the same menu. `tPair` returns
 *  one reading when there is only one, so an English session gets single-line
 *  items without a branch here.
 *
 *  Groups a role can't see are gone, not disabled — the user chose "hide it
 *  entirely" during design review. Every group starts expanded. The design's
 *  group headings are static text; the collapse control is kept because it is
 *  existing behaviour, drawn as small as a 12px chevron inside the heading. */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t, tPair, rtl } = usePreferences()
  const { nav, userName, roleLabel, signOut } = useSession()
  const finance = useFinanceTerms()
  const [collapsed, setCollapsed] = useState<readonly string[]>([])

  const toggleGroup = (label: string) =>
    setCollapsed((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    )

  return (
    <aside
      data-shell-nav="sidebar"
      className="flex h-full w-sidebar flex-shrink-0 flex-col gap-6 border-e border-navy-line bg-sidebar px-4 py-6 text-on-navy"
    >
      <NavLink
        to="/dashboard"
        onClick={onNavigate}
        className="flex flex-col gap-0.5 px-2 text-on-navy no-underline hover:no-underline"
      >
        {/* The wordmark is type, not artwork: it has to sit inside a 264px
            column at 22px and stay crisp on a navy ground in both themes. */}
        <span dir="ltr" className="font-display text-[22px] font-bold tracking-[0.04em]">
          SALIS <span className="text-salis-bright">AUTO</span>
        </span>
        <span className="font-arabic text-[13px] text-on-navy-muted">سلس أوتو</span>
      </NavLink>

      <nav aria-label={t('Main navigation')} className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {nav.map((group) => {
          const open = !collapsed.includes(group.label)
          const heading = tPair(group.label)
          return (
            <div key={group.label} className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                aria-expanded={open}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2 border-none bg-transparent',
                  'px-3 pb-1.5 text-start text-caption font-semibold text-on-navy-muted',
                  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'
                )}
              >
                <span>
                  {heading.primary}
                  {heading.secondary ? ` · ${heading.secondary}` : null}
                </span>
                <span className="flex-1" />
                <Icon
                  name={open ? 'ChevronDown' : rtl ? 'ChevronLeft' : 'ChevronRight'}
                  size={12}
                />
              </button>
              {open
                ? group.items.map((item, index) => {
                    const label = tPair(item.label)
                    /* Finance F1-09 (H1): the Accounting group is cut into the
                     * six Odoo tabs; a heading opens each run of one section. */
                    const section =
                      isFinanceTerm(item.section) && item.section !== group.items[index - 1]?.section
                        ? finance.pair(item.section)
                        : null
                    return (
                      <Fragment key={item.label}>
                        {section ? (
                          <span
                            data-nav-section={item.section}
                            className="px-3 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-on-navy-muted"
                          >
                            {`${section.primary} · ${section.secondary}`}
                          </span>
                        ) : null}
                        <NavLink
                          to={item.route ?? '#'}
                          onClick={onNavigate}
                          className={({ isActive }) =>
                            cn(
                              'flex min-h-12 items-center gap-3 rounded px-3 py-1.5 no-underline',
                              'transition-colors duration-200 hover:no-underline',
                              'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright',
                              isActive
                                ? 'bg-salis-blue text-white'
                                : 'bg-transparent text-on-navy-dim hover:bg-navy-raised hover:text-white'
                            )
                          }
                        >
                          <Icon name={group.icon} size={20} className="flex-shrink-0" />
                          <span className="flex min-w-0 flex-1 flex-col leading-tight">
                            <span className="truncate text-label">{label.primary}</span>
                            {label.secondary ? (
                              <span className="truncate text-[11px] opacity-80">
                                {label.secondary}
                              </span>
                            ) : null}
                          </span>
                        </NavLink>
                      </Fragment>
                    )
                  })
                : null}
            </div>
          )
        })}
      </nav>

      <div className="flex flex-col gap-2 border-t border-navy-line pt-3">
        <div className="flex items-center gap-3 px-1 py-2">
          <Avatar name={userName} size={40} className="bg-salis-blue bg-none" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-label">{userName}</span>
            <span className="truncate text-caption text-on-navy-muted">{roleLabel}</span>
          </span>
        </div>
        <LanguageToggle />
        {/* Logout routes through the confirmation screen — the prototypes
            linked straight to Login and orphaned LogoutConfirmation. */}
        <NavLink
          to="/logout-confirmation"
          onClick={onNavigate}
          className={cn(
            'flex min-h-12 items-center gap-3 rounded px-3 py-1.5 text-label text-on-navy-dim no-underline',
            'transition-colors duration-200 hover:bg-navy-raised hover:text-white hover:no-underline',
            'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'
          )}
        >
          <Icon name="LogOut" size={20} className="flex-shrink-0" />
          <span>{t('Logout')}</span>
        </NavLink>
        <button type="button" onClick={signOut} className="hidden" aria-hidden />
      </div>
    </aside>
  )
}

function LanguageToggle() {
  const { rtl, toggleLanguage } = usePreferences()
  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={cn(
        'flex min-h-12 cursor-pointer items-center gap-3 rounded border-none bg-transparent px-3 py-1.5',
        'text-label text-on-navy-dim transition-colors duration-200',
        'hover:bg-navy-raised hover:text-white',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'
      )}
    >
      <Icon name="Globe" size={20} className="flex-shrink-0" />
      {/* The toggle names the language you would switch TO, in that language —
          the one label in the app that must not be translated. */}
      <span>{rtl ? 'English' : 'عربي'}</span>
    </button>
  )
}
