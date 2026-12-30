import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { hapticSelection } from '@/lib/native'
import { Icon } from '@/components/ui/Icon'
import { customerInboxApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { BrandWordmark } from './BrandLogo'
import { DemoBadge } from './DemoBadge'
import { SkipLink } from './SkipLink'

/** The customer-facing phone app.
 *
 *  A separate surface from the operational app: no sidebar, no RBAC nav — a
 *  430px frame with its own header and a five-tab bottom bar, exactly as the
 *  `CustomerApp.*.dc.html` files draw it. On a desktop viewport the frame
 *  centres rather than stretching, which is what the design's
 *  `max-width:430px;margin:0 auto` does. */

/* The four tabs the workshop-flow customer boards draw (`CustomerHome.dc.html`
 * and its siblings): Home, Bookings, Invoices, Account. Invoices is the orders
 * screen, where the customer's invoices and their payment live
 * (`CustomerPay.dc.html`). The garage has no tab on those boards; Home links
 * to it, and the account list below still reaches every other screen. */
const TABS = [
  { to: '/customer-app/home', label: 'Home', icon: 'Home', end: true },
  { to: '/customer-app/appointments', label: 'Bookings', icon: 'Calendar' },
  { to: '/customer-app/orders', label: 'Invoices', icon: 'Receipt' },
  { to: '/customer-app/profile', label: 'Account', icon: 'User' },
] as const

/** How many notifications the customer has not opened, for the bell. The same
 *  query as the notifications screen, so reading one there clears it here.
 *  Asked only for a customer: staff have no inbox of their own in this app. */
function useUnreadNotifications(): number {
  const { roleMeta } = useSession()
  const inbox = useQuery({
    queryKey: ['customer-app', 'inbox'],
    queryFn: () => customerInboxApi!.list(),
    enabled: customerInboxApi !== null && roleMeta.scope === 'self',
  })
  return inbox.data?.unread ?? 0
}

export function CustomerAppShell({ children }: { children: ReactNode }) {
  const { t, theme, toggleTheme } = usePreferences()
  const unread = useUnreadNotifications()

  return (
    <div data-shell="customer-app" className="flex min-h-viewport justify-center bg-page-alt font-ui">
      <div data-shell-frame className="flex h-viewport w-full max-w-[430px] flex-col border-x border-border bg-page">
        <SkipLink />
        <header className="flex flex-shrink-0 items-center gap-2 bg-salis-navy text-white py-2 pt-[calc(0.5rem+var(--safe-top))] ps-[calc(1rem+var(--safe-start))] pe-[calc(0.5rem+var(--safe-end))]">
          <BrandWordmark size="md" className="flex-1" />
          <DemoBadge compact />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('Toggle theme')}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border-none bg-transparent text-white/80 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={18} />
          </button>
          <NavLink
            to="/customer-app/notifications"
            aria-label={unread > 0 ? t('Notifications, {n} new').replace('{n}', String(unread)) : t('Notifications')}
            className="relative flex h-11 w-11 items-center justify-center rounded-md text-white/80 no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
          >
            <Icon name="Bell" size={18} />
            {unread > 0 ? (
              <span aria-hidden="true" className="absolute end-2.5 top-2.5 h-2 w-2 rounded-full bg-salis-orange" />
            ) : null}
          </NavLink>
        </header>

        {/* In the tab order: this is the app's scroll container, and a screen
         * with nothing focusable inside it could not otherwise be scrolled
         * from the keyboard. */}
        <main id="main-content" tabIndex={0} className="flex-1 overflow-y-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-salis-blue">
          <div className="flex animate-fade-up motion-reduce:animate-none flex-col gap-3.5 py-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
            {children}
          </div>
        </main>

        {/* `pb-safe-bottom` is what stops the five tabs sitting under the home
            indicator on any iPhone without a physical home button — the bar is
            the last thing in the column, so nothing else pushes it clear. */}
        <nav
          aria-label={t('App navigation')}
          /* Hidden while the software keyboard is up: the plugin shortens the
             web view, which would otherwise leave the bar sitting on top of
             the keyboard instead of at the bottom of the screen. */
          data-hide-on-keyboard
          className="flex flex-shrink-0 border-t border-border bg-card pb-safe-bottom ps-safe-start pe-safe-end"
        >
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={'end' in tab ? tab.end : false}
              /* A tab bar is the one place a phone app is expected to answer
                 the finger before the screen does. Silent off native. */
              onClick={hapticSelection}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 py-2 no-underline transition-colors hover:no-underline motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
                  isActive ? 'text-link' : 'text-muted'
                )
              }
            >
              <Icon name={tab.icon} size={19} />
              <span className="font-action text-xs font-semibold">{t(tab.label)}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

/** Navy-tinted hero card used for the active-service and wallet-balance
 *  blocks: raised surface, line border, radius 12, no shadow, no gradient. */
export function AppHeroCard({
  icon,
  label,
  value,
  children,
}: {
  icon: string
  label: string
  value: string
  children?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-blue-tint-border bg-blue-tint p-4 text-blue-ink">
      <div className="mb-2 flex items-center gap-2">
        <Icon name={icon} size={16} />
        <span className="font-action text-xs font-semibold">{label}</span>
      </div>
      <p className="font-mono text-2xl font-bold text-heading" dir="ltr">
        {value}
      </p>
      {children}
    </div>
  )
}

/** Plain raised list row with an icon chip — the app's repeated list unit.
 *  44px minimum; a row with an action is a real button. */
export function AppListRow({
  icon,
  tone = 'blue',
  title,
  subtitle,
  trailing,
  onClick,
  className,
}: {
  icon: string
  tone?: 'blue' | 'orange'
  title: ReactNode
  subtitle?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  className?: string
}) {
  const interactive = !!onClick
  const Tag = interactive ? 'button' : 'div'
  return (
    <Tag
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      className={cn(
        'flex min-h-[56px] w-full items-center gap-3 rounded-xl border border-border bg-card p-3 text-start',
        interactive &&
          'cursor-pointer transition-colors hover:bg-row-hover motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
        className
      )}
    >
      <span
        className={cn(
          'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg',
          tone === 'orange' ? 'bg-orange-tint text-orange-ink' : 'bg-blue-tint text-blue-ink'
        )}
      >
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-heading">{title}</span>
        {subtitle ? <span className="mt-0.5 block truncate text-xs text-muted">{subtitle}</span> : null}
      </span>
      {trailing}
    </Tag>
  )
}

/** Section heading inside the app frame. */
export function AppSection({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      <h2 className="font-display text-base font-bold text-heading">{title}</h2>
      {action}
    </div>
  )
}

/** The screen's one primary action, pinned to the foot of the scrolling area —
 *  just above the tab bar, which a screen inside this frame always keeps. 52px
 *  control on a raised bar with a line on top (MASTER §10). It sticks inside
 *  the frame's own scroller rather than to the viewport, so it never covers
 *  the tab bar the way a viewport-fixed bar would. */
export function AppActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-1 flex items-center gap-3 border-t border-border bg-card px-4 pb-3 pt-3">
      {children}
    </div>
  )
}
