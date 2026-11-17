import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { GlobalSearchPalette, useGlobalSearch } from './GlobalSearch'
import { MobileAppBar, MobileAppBarButton, type MobileAppBarState } from './MobileAppBar'

/** The operational shell's mobile header: the navy app bar with search,
 *  notifications and the menu button that opens the nav drawer.
 *
 *  The design's mobile screens are not narrow desktop screens — the header is
 *  a different composition, padding drops 24px → 16px, and the body scrolls in
 *  a viewport-height container (`h-viewport`, i.e. `100dvh`) below it rather
 *  than the page. `AppShell` renders this, the bottom tab bar and the drawer
 *  instead of the sidebar below 860px. With no `title` the bar shows the
 *  wordmark. */
export function MobileHeader({
  onOpenNav,
  navOpen,
  navControls,
  title,
  caption,
  onBack,
}: MobileAppBarState & {
  onOpenNav: () => void
  navOpen?: boolean
  /** Id of the drawer the menu button opens. */
  navControls?: string
  onBack?: () => void
}) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const { open: searchOpen, setOpen: setSearchOpen } = useGlobalSearch()

  return (
    <>
      <MobileAppBar
        title={title}
        caption={caption}
        onBack={onBack}
        actions={
          <>
            <MobileAppBarButton label={t('Search')} icon="Search" onClick={() => setSearchOpen(true)} />
            <MobileAppBarButton
              label={t('Notifications')}
              icon="Bell"
              onClick={() => navigate('/notification-center')}
            />
          </>
        }
        onOverflow={onOpenNav}
        overflowLabel={t('Open menu')}
        overflowExpanded={navOpen}
        overflowControls={navControls}
      />
      <GlobalSearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}

/** Tappable summary card — the mobile stand-in for a desktop table row.
 *
 *  Every mobile list screen in the design uses this shape: 12px radius, 16px
 *  padding, a title row, then stacked detail lines and badges.
 *
 *  A tappable card is a button to assistive technology — unless it already
 *  holds controls of its own (an Actions row, a Pay button). A button inside a
 *  button is announced as one control and the inner one cannot be reached,
 *  which axe reports as `nested-interactive`. So the card measures its own
 *  content after render: with controls inside, it stays tappable for a finger
 *  or a mouse but drops the button role and the tab stop, and the controls it
 *  holds are the keyboard's way in. */
export function MobileCard({
  onClick,
  children,
}: {
  onClick?: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [holdsControls, setHoldsControls] = useState(false)
  useLayoutEffect(() => {
    setHoldsControls(
      !!ref.current?.querySelector('button, a[href], input, select, textarea, [role="button"], [tabindex]'),
    )
  })
  const interactive = !!onClick
  const actsAsButton = interactive && !holdsControls
  return (
    <div
      ref={ref}
      onClick={onClick}
      onKeyDown={
        actsAsButton
          ? (event) => {
              if (event.target !== event.currentTarget) return
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      role={actsAsButton ? 'button' : undefined}
      tabIndex={actsAsButton ? 0 : undefined}
      className={
        'flex flex-col gap-2 rounded-lg border border-border bg-card p-4 ' +
        (interactive
          ? 'cursor-pointer transition-colors duration-200 hover:bg-row-hover active:bg-row-hover motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
          : '')
      }
    >
      {children}
    </div>
  )
}

/** Title line of a MobileCard: a monospaced identifier and a trailing badge.
 *  Pass `title` for a plain string heading, or `leading` for rich ReactNode content. */
export function MobileCardHeader({
  title,
  leading,
  code,
  trailing,
}: {
  title?: string
  leading?: ReactNode
  /** Render the title as a Latin identifier (job id, invoice number). */
  code?: boolean
  trailing?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center justify-between gap-2">
      {leading ?? (
        <span
          dir={code ? 'ltr' : undefined}
          className={
            'font-semibold text-heading ' + (code ? 'font-mono text-[13px]' : 'text-sm')
          }
        >
          {title && !code ? t(title) : title}
        </span>
      )}
      {trailing}
    </div>
  )
}

/** A labelled detail line inside a MobileCard.
 *  Pass content as `children` or as `value` — whichever reads better at the call site. */
export function MobileCardRow({
  label,
  value,
  children,
}: {
  label?: string
  value?: ReactNode
  children?: ReactNode
}) {
  const { t } = usePreferences()
  const body = value ?? children
  return (
    <div className="flex items-center justify-between gap-2 text-[13px] text-body">
      {label ? <span className="text-muted">{t(label)}</span> : null}
      <span className="min-w-0 truncate">{typeof body === 'string' ? t(body) : body}</span>
    </div>
  )
}

/** Vertical stack for a mobile list body, with the design's 16px page padding. */
export function MobileList({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>
}

/** Compact page title for mobile screens: 24/32 (MASTER §3), an icon tile in
 *  blue-tint. */
export function MobilePageHeader({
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
    <div className="flex items-center gap-2.5">
      <div className="flex flex-shrink-0 rounded-lg bg-blue-tint p-2.5 text-blue-ink">
        <Icon name={icon} size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-2xl font-bold leading-8 text-heading">{t(title)}</h1>
        {subtitle ? <p className="truncate text-xs text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p> : null}
      </div>
      {actions}
    </div>
  )
}

/* ── Screen-owned phone chrome ─────────────────────────────────────────────
 * The root and detail compositions the artboards draw (`JobCards.Mobile`,
 * `JobCardDetail.Mobile`): a navy header with a two-line title, a filter rail
 * as a `tablist`, a four-item tab bar and a 52 px action bar. The screens
 * that came in with main's design port compose these themselves; they sit on
 * the same navy and ink as `MobileAppBar` and `BottomTabBar`, so a screen that
 * owns its chrome and one that lets `AppShell` draw it look the same. */

const NAVY_ICON_BUTTON =
  'flex h-11 w-11 flex-shrink-0 items-center justify-center text-white no-underline hover:no-underline ' +
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright'

/** Two-line label, the way every artboard sets a title: the reading for the
 *  current language over the other one, smaller and dimmed. `tPair` decides
 *  whether there is a second line. `code` sets the primary line in the mono
 *  face and pins it LTR — job ids, invoice numbers and plates are Latin in
 *  both languages. */
function TwoLineTitle({
  title,
  subtitle,
  code,
  size,
}: {
  title: string
  subtitle?: ReactNode
  code?: boolean
  size: 'root' | 'detail'
}) {
  const { tPair, rtl } = usePreferences()
  const pair = tPair(title)
  const second = subtitle ?? pair.secondary
  /* The pair's second reading is the other language; a caller's subtitle is in
     the reading language and declares nothing. */
  const secondLang = subtitle == null && pair.secondary ? (rtl ? 'en' : 'ar') : undefined
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <h1
        dir={code ? 'ltr' : undefined}
        className={cn(
          'm-0 truncate text-white',
          code ? 'font-mono font-semibold' : 'font-display font-bold',
          size === 'root' ? 'text-xl leading-[26px]' : 'text-[17px] leading-[22px]'
        )}
      >
        {code ? title : pair.primary}
      </h1>
      {second ? <span lang={secondLang} className="truncate text-xs font-normal text-white/70">{second}</span> : null}
    </span>
  )
}

/** Root-screen header: the navy block at the top of a mobile list screen, with
 *  the screen's identity, its one primary action and — when the screen is
 *  searchable — the 44 px field the artboards put under the title row. */
export function MobileTopHeader({
  title,
  subtitle,
  action,
  search,
}: {
  title: string
  /** Overrides the English reading under the title — often a count. */
  subtitle?: ReactNode
  action?: ReactNode
  search?: { value: string; onChange: (value: string) => void; placeholder: string }
}) {
  const { t } = usePreferences()
  return (
    <header className="flex flex-shrink-0 flex-col gap-3 bg-salis-navy p-4 pt-[calc(1rem+var(--safe-top))] ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
      <div className="flex items-center gap-3">
        <TwoLineTitle title={title} subtitle={subtitle} size="root" />
        {action}
      </div>
      {search ? (
        <label className="flex h-11 items-center gap-2 rounded-lg bg-card px-3 text-muted">
          <Icon name="Search" size={18} />
          <input
            type="search"
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            placeholder={t(search.placeholder)}
            aria-label={t('Search')}
            className="min-w-0 flex-1 border-0 bg-transparent font-ui text-sm text-body outline-none"
          />
        </label>
      ) : null}
    </header>
  )
}

/** Detail-screen header: back, then what you came to look at. The back target
 *  is a route rather than `history.back()`, so the header is the same control
 *  whether the screen was reached by tap, deep link or reload. */
export function MobileSubHeader({
  backTo,
  title,
  subtitle,
  code,
  action,
}: {
  backTo: string
  title: string
  subtitle?: ReactNode
  /** Set the title in the mono face, LTR — a job id or invoice number. */
  code?: boolean
  action?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <header className="flex flex-shrink-0 items-center gap-2 bg-salis-navy py-3 pt-[calc(0.75rem+var(--safe-top))] ps-[calc(0.5rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
      <NavLink to={backTo} aria-label={t('Back')} className={NAVY_ICON_BUTTON}>
        {/* "Back" points the other way in Arabic; swapped by name, as CalendarView does. */}
        <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={22} />
      </NavLink>
      <TwoLineTitle title={title} subtitle={subtitle} code={code} size="detail" />
      {action}
    </header>
  )
}

export interface MobileFilterPill {
  id: string
  /** English source string; translated here. */
  label: string
  /** Rendered LTR in the mono face — a numeral, not part of the label. */
  count?: number
}

/** The filter rail under a root screen's header: a `tablist` of 40 px pills,
 *  the selected one filled navy, scrolling sideways rather than wrapping. */
export function MobileFilterPills({
  pills,
  active,
  onPick,
  label,
}: {
  pills: readonly MobileFilterPill[]
  active: string
  onPick: (id: string) => void
  /** Names the rail — "Filter by status". An English source string. */
  label: string
}) {
  const { t } = usePreferences()
  return (
    <div
      role="tablist"
      aria-label={t(label)}
      className="flex flex-shrink-0 gap-2 overflow-x-auto border-b border-border bg-card px-4 py-3 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]"
    >
      {pills.map((pill) => {
        const selected = pill.id === active
        return (
          <button
            key={pill.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onPick(pill.id)}
            className={cn(
              'inline-flex h-10 flex-shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5',
              'font-action text-[13px] font-semibold',
              selected ? 'border-salis-navy bg-salis-navy text-white' : 'border-border bg-card text-body'
            )}
          >
            {t(pill.label)}
            {pill.count === undefined ? null : (
              <span dir="ltr" className="font-mono">
                {pill.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export interface MobileTab {
  to: string
  icon: string
  label: string
  end?: boolean
}

/** The four-item bottom bar a root screen owns: card surface with a top
 *  hairline, 52 px targets. `onOpenNav` renders the fourth item as the
 *  design's "More", a button labelled "Open menu". */
export function MobileTabBar({ items, onOpenNav }: { items: readonly MobileTab[]; onOpenNav?: () => void }) {
  const { t } = usePreferences()
  const slot =
    'flex min-h-[52px] flex-col items-center justify-center gap-0.5 font-action text-[11px] font-semibold no-underline hover:no-underline'
  return (
    <nav
      aria-label={t('Primary')}
      data-shell-nav="tabs"
      data-hide-on-keyboard
      className="grid flex-shrink-0 grid-cols-4 border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end ?? false}
          className={({ isActive }) => cn(slot, isActive ? 'text-link' : 'text-muted')}
        >
          <Icon name={item.icon} size={22} />
          <span>{t(item.label)}</span>
        </NavLink>
      ))}
      {onOpenNav ? (
        <button
          type="button"
          onClick={onOpenNav}
          aria-label={t('Open menu')}
          className={cn(slot, 'cursor-pointer border-none bg-transparent text-muted')}
        >
          <Icon name="Menu" size={22} />
          <span>{t('More')}</span>
        </button>
      ) : null}
    </nav>
  )
}

/** The action bar at the foot of a detail screen: one primary action, full
 *  width at 52 px, plus up to a couple of 52 px square icon buttons beside it.
 *  Icon-only buttons need their own translated label at the call site. */
export function MobileActionBar({ primary, secondary }: { primary: ReactNode; secondary?: ReactNode }) {
  return (
    <div className="flex flex-shrink-0 items-center gap-2 border-t border-border bg-card px-4 pb-[calc(1rem+var(--safe-bottom))] pt-3 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
      {secondary}
      <div className="flex min-w-0 flex-1 flex-col">{primary}</div>
    </div>
  )
}
