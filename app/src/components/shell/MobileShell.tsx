import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { GlobalSearchPalette, useGlobalSearch } from './GlobalSearch'

/** Mobile chrome: 56px header with the drawer trigger, user chip and controls.
 *
 *  The design's mobile screens are not narrow desktop screens — the header is
 *  a different composition (hamburger + avatar + name, no search box), padding
 *  drops 24px → 16px, and the body scrolls in a viewport-height container
 *  (`h-viewport`, i.e. `100dvh`) below the header rather than the page.
 *  `AppShell` renders this instead of the sidebar below 860px. */
export function MobileHeader({ onOpenNav }: { onOpenNav: () => void }) {
  const { t, theme, toggleTheme } = usePreferences()
  const { userName } = useSession()
  const { open: searchOpen, setOpen: setSearchOpen } = useGlobalSearch()

  return (
    /* `h-topbar-safe` + `pt-safe-top` keeps the 56px bar 56px tall and pushes it
       clear of the status bar / notch, rather than letting the inset eat into
       the row. The horizontal padding folds the design's 12px into the same
       calc so a landscape notch can't sit on the menu button. */
    <header className="relative z-[5] flex h-topbar-safe flex-shrink-0 items-center gap-2 border-b border-border bg-sidebar pt-safe-top shadow-sm ps-[calc(0.75rem+var(--safe-start))] pe-[calc(0.75rem+var(--safe-end))]">
      <button
        type="button"
        onClick={onOpenNav}
        aria-label={t('Open menu')}
        className="inline-flex h-9 w-9 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name="Menu" size={20} />
      </button>
      <Avatar name={userName} size={26} />
      <p className="flex-1 truncate text-[13px] font-semibold text-heading">{userName}</p>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label={t('Search')}
        className="inline-flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name="Search" size={16} />
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t('Toggle theme')}
        className="inline-flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
      </button>
      <button
        type="button"
        aria-label={t('Notifications')}
        className="relative inline-flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
      >
        <Icon name="Bell" size={16} />
        <span className="absolute top-1.5 h-[7px] w-[7px] rounded-full border-2 border-sidebar bg-salis-orange end-[7px]" />
      </button>
      <GlobalSearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  )
}

/** Tappable summary card — the mobile stand-in for a desktop table row.
 *
 *  Every mobile list screen in the design uses this shape: 14px radius, 14px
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
        'flex flex-col gap-2 rounded-[14px] border border-border bg-card p-3.5 shadow-sm ' +
        (interactive
          ? 'cursor-pointer transition-colors duration-150 active:bg-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue'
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
  return <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-3">{children}</div>
}

/* ---------------------------------------------------------------------------
 * The workshop-flow mobile chrome.
 *
 * The 291 artboards in `project/workshop-flow/` draw mobile as its own
 * composition rather than a narrowed desktop, and they draw exactly two
 * variants of it. Confirmed against `JobCards.Mobile` and
 * `JobCardDetail.Mobile`, and consistent across `Receivables.Mobile` and
 * `PartsQuotes.Mobile`:
 *
 *                 Root screen                     Detail screen
 *   Header        navy, two-line title +          navy, 44px back +
 *                 44px CTA + 44px search          two-line title + 44px action
 *   Below         filter pills, role=tablist      progress / status strip
 *   Body          card list, never a table        scrolling sections
 *   Bottom        tab bar, 4 items, 52px          action bar, 52px orange CTA
 *
 * These four parts are the chrome; `MobileCard` and `MobileList` above are the
 * body. All four are bottom or top *siblings* of the scrolling body, the way
 * the artboards lay them out — a `h-viewport` flex column with the body as the
 * only `flex-1 overflow-y-auto` child. They are deliberately not `fixed` or
 * `sticky`: in the artboards they sit outside the scroll container, and
 * `position` on them would fight the shell that owns the column.
 *
 * NOT YET WIRED INTO `AppShell`, and that is a decision rather than an
 * omission. `AppShell` renders `MobileHeader` unconditionally below 860px
 * (AppShell.tsx:116), so a screen cannot own its top bar today, and the
 * design's root header has no hamburger — it reaches navigation through the
 * tab bar's fourth item. `e2e/tablet.spec.ts` requires a visible button
 * labelled "Open menu" on every `data-shell="app"` route at a mobile width,
 * across 441 routes ratcheted at zero. `MobileTabBar` therefore takes
 * `onOpenNav`, which renders that fourth item as exactly such a button; the
 * shell swap itself belongs to the pilot, with the artboards in hand.
 * ------------------------------------------------------------------------- */

/** Two-line label, the way every artboard sets a title: the reading for the
 *  current language over the other one, smaller and dimmed.
 *
 *  `tPair` is what decides whether there is a second line, so this renders one
 *  `<span>` or two without the caller testing. `code` sets the primary line in
 *  the mono face and pins it LTR — job ids, invoice numbers and plates are
 *  Latin in both languages. */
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
  const { tPair } = usePreferences()
  const pair = tPair(title)
  const second = subtitle ?? pair.secondary
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <h1
        dir={code ? 'ltr' : undefined}
        className={cn(
          'm-0 truncate text-on-navy',
          code ? 'font-mono font-semibold' : 'font-display font-bold',
          size === 'root' ? 'text-xl leading-[26px]' : 'text-[17px] leading-[22px]',
        )}
      >
        {code ? title : pair.primary}
      </h1>
      {second ? (
        <span className="truncate text-xs font-normal text-on-navy-muted">{second}</span>
      ) : null}
    </span>
  )
}

/** Root-screen header: the navy block at the top of a mobile list screen.
 *
 *  Carries the screen's identity and its one primary action, and — when the
 *  screen is searchable — the 44px field the artboards put directly under the
 *  title row rather than behind an icon. */
export function MobileTopHeader({
  title,
  subtitle,
  action,
  search,
}: {
  title: string
  /** Overrides the English reading under the title — the artboards often put a
   *  count there instead ("Job cards · 27 open"). */
  subtitle?: ReactNode
  action?: ReactNode
  /** Renders the search field. Omit on a screen with nothing to search. */
  search?: { value: string; onChange: (value: string) => void; placeholder: string }
}) {
  const { t } = usePreferences()
  return (
    <header className="flex flex-shrink-0 flex-col gap-3 bg-sidebar p-4 pt-[calc(1rem+var(--safe-top))] ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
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

/** Detail-screen header: back, then what you came to look at.
 *
 *  The back target is a route rather than `history.back()` so the header is
 *  the same control whether the screen was reached by tap, by deep link or by
 *  a reload — `back-stack.ts` owns the Android hardware button separately. */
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
    <header className="flex flex-shrink-0 items-center gap-2 bg-sidebar py-3 pt-[calc(0.75rem+var(--safe-top))] ps-[calc(0.5rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
      <NavLink
        to={backTo}
        aria-label={t('Back')}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center text-on-navy no-underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue-bright"
      >
        {/* "Back" points the other way in Arabic. Swapped by name rather than
            rotated: there is no `rtl:` variant in tailwind.config.js, so a
            `rtl:rotate-180` would silently do nothing. This is the pattern
            CalendarView already uses for its month arrows. */}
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
  /** Rendered LTR in the mono face — it is a numeral, not part of the label. */
  count?: number
}

/** The filter rail under a root screen's header.
 *
 *  A `tablist` rather than a row of buttons, which is what every root artboard
 *  draws and what tells a screen reader that picking one changes the list
 *  below rather than navigating. 40px pills, the selected one filled navy.
 *
 *  Horizontally scrollable and never wrapped: the sets run to five or six
 *  pills with counts, and wrapping them pushes the first card below the fold
 *  on a 390px screen. */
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
              selected
                ? 'border-salis-navy bg-salis-navy text-on-navy'
                : 'border-border bg-card text-body'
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

/** The four-item bottom bar on a root screen.
 *
 *  White with a top hairline, not the portal's navy — the staff app's phone
 *  chrome puts its one dark surface at the top of the screen and keeps the
 *  bottom on the page's own ground. 52px minimum targets, which is the
 *  artboards' figure and above the 44px floor.
 *
 *  `onOpenNav` replaces the fourth item with the design's "More": a button
 *  labelled "Open menu", which is both what the design means by it and what
 *  `e2e/tablet.spec.ts` looks for on an app-shell route at a mobile width. */
export function MobileTabBar({
  items,
  onOpenNav,
}: {
  items: readonly MobileTab[]
  onOpenNav?: () => void
}) {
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
          className={({ isActive }) => cn(slot, isActive ? 'text-salis-blue' : 'text-muted')}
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

/** The action bar at the foot of a detail screen.
 *
 *  One primary action, full width at 52px, plus up to a couple of 52px square
 *  icon buttons beside it. The square ones are `secondary`; they are icon-only
 *  in the design, so each needs its own translated label at the call site. */
export function MobileActionBar({
  primary,
  secondary,
}: {
  primary: ReactNode
  secondary?: ReactNode
}) {
  return (
    <div className="flex flex-shrink-0 items-center gap-2 border-t border-border bg-card px-4 pb-[calc(1rem+var(--safe-bottom))] pt-3 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
      {secondary}
      <div className="flex min-w-0 flex-1 flex-col">{primary}</div>
    </div>
  )
}

/** Compact page title for mobile screens (the 48px gradient heading doesn't
 *  fit a phone). */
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
      <div className="flex rounded-lg bg-salis-gradient p-2.5 text-white shadow-[0_12px_20px_-6px_rgba(10,94,215,.3)]">
        <Icon name={icon} size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-xl font-black text-heading">{t(title)}</h1>
        {subtitle ? <p className="truncate text-xs text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p> : null}
      </div>
      {actions}
    </div>
  )
}
