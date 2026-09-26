import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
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
