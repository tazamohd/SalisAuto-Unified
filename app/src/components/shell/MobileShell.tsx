import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Drawer } from '@/components/ui/Drawer'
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

/* ── Phone pieces a screen draws in its own content ───────────────────────
 * The navy app bar, the tab bar and the drawer are the shell's (`AppShell`,
 * `MobileAppBar`, `BottomTabBar`); a screen never draws a second navy header
 * under them. What is left here are pieces that sit inside a screen's content:
 * the filter rail as a `tablist`, and the 52 px action bar some screens still
 * place at the end of their content. */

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

/* ── Section 4 · accounting & finance phone pieces ────────────────────────
 * Two shapes every accounting screen in the section needs: the figures it
 * leads with, pinned above its ledger, and the period/scope controls moved
 * off the content and into a drawer. A desktop filter row is three or four
 * selects side by side; at 390px it either wraps into a wall or pushes the
 * table sideways, which is exactly the overflow `scripts/mobile-audit.mjs`
 * fails on. */

/** One figure in `MobileTotals`. `attention` carries the orange ink the
 *  palette uses for anything needing action (there is no red or green). */
export interface MobileTotal {
  /** English source string; translated here. */
  label: string
  /** Already formatted — these screens format halalas into SAR themselves. */
  value: string | number
  attention?: boolean
}

/** The totals a finance screen leads with, pinned to the top of the phone
 *  scroll: a two-column grid of compact tiles rather than the four
 *  full-height `StatCard`s of the desktop row, which would push the ledger a
 *  whole screen down. Values are mono and LTR so a SAR figure reads the same
 *  in Arabic. */
export function MobileTotals({ items, label }: { items: readonly MobileTotal[]; label: string }) {
  const { t } = usePreferences()
  if (items.length === 0) return null
  return (
    <div
      role="group"
      aria-label={t(label)}
      className="sticky top-0 z-10 grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-3"
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <p className="m-0 truncate text-[11px] font-medium text-muted">{t(item.label)}</p>
          <p className="m-0 mt-0.5 text-start">
            <span
              dir="ltr"
              className={cn(
                'block truncate font-mono text-[15px] font-semibold leading-tight',
                item.attention ? 'text-orange-ink' : 'text-heading',
              )}
            >
              {item.value}
            </span>
          </p>
        </div>
      ))}
    </div>
  )
}

/** The phone home for a screen's filters: a 44px trigger that belongs in a
 *  `MobilePageHeader`'s `actions`, opening the screen's own controls in an end
 *  drawer. The screen passes the same control markup it draws inline on
 *  desktop, so there is one set of controls and one piece of state. */
export function MobileFilterDrawer({
  label,
  children,
}: {
  /** Names the trigger and the drawer — an English source string. */
  label: string
  children: ReactNode
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t(label)}
        aria-expanded={open}
        className="flex h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card text-body hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
      >
        <Icon name="SlidersHorizontal" size={18} />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title={t(label)} width="w-full max-w-sm">
        <div className="flex flex-col gap-4">{children}</div>
      </Drawer>
    </>
  )
}
