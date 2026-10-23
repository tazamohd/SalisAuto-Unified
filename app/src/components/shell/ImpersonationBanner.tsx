import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** How often the countdown re-reads the clock. Ten seconds: the window is
 *  measured in minutes, so a second-by-second tick would re-render the whole
 *  app sixty times a minute to move a number nobody is watching that closely. */
const TICK_MS = 10_000

/** Minutes left until `expiresAt`, never below zero.
 *
 *  Rounded **up**, so a window with forty seconds left reads "1 minute" rather
 *  than "0 minutes" — a banner that says zero while the session still works is
 *  a banner nobody trusts the next time it says one. */
function minutesLeft(expiresAt: string, now: number): number {
  const at = new Date(expiresAt).getTime()
  if (Number.isNaN(at)) return 0
  return Math.max(0, Math.ceil((at - now) / 60_000))
}

/** The impersonation banner (OC-07).
 *
 *  It renders for exactly one kind of session: one that platform support is
 *  driving. Every other session gets nothing at all, because `impersonation`
 *  is null for them — the check is the server's answer on `GET /auth/me`, not
 *  a role test here, so a client that forced this to mount would render a
 *  banner with nothing in it rather than reveal anything.
 *
 *  Three things are on it, and each is there for a reason:
 *
 *   - **Who.** The operator's name and address. The person whose account is
 *     being used is entitled to know who is using it; "support is acting as
 *     you" with no name is the version of this that protects the operator
 *     instead of the user.
 *   - **How long is left.** So the window closing is something the session can
 *     see coming rather than discover by being refused mid-form.
 *   - **The one control that ends it.** Available to whoever is looking at the
 *     screen, which is the point: the tenant can stop an impersonation without
 *     finding somebody at the platform to stop it for them.
 *
 *  Orange, and with its icon and its words both saying so: this is a warning
 *  state, and the palette here carries warning in one hue only. It is fixed to
 *  the top of the viewport rather than placed inside a shell, for the reason
 *  `TestRoleBar` is mounted at the app root — an impersonated session can be
 *  in the back office, a portal or the customer app, and a banner only one
 *  shell rendered would vanish exactly where it is most needed.
 *
 *  **It reserves its own space.** Fixed, the bar would otherwise sit on top of
 *  whichever header the shell beneath it draws — covering the back office's
 *  search box and the mobile header's user chip, which is the opposite of
 *  helpful during a support call. So it measures itself and writes its height
 *  to `--impersonation-inset`, which `h-viewport` and `min-h-viewport`
 *  subtract (`styles/index.css`, `tailwind.config.js`). Every shell gets the
 *  room without being told, the variable is `0px` for every session that is
 *  not impersonated, and it is cleared on unmount — including the unmount that
 *  ending the impersonation causes. Measured rather than hard-coded because
 *  the bar wraps to two lines at phone widths and in Arabic.
 *
 *  `aria-live="polite"` rather than `assertive`: it announces itself once when
 *  the session starts and when the remaining time changes, and interrupting a
 *  screen-reader user mid-sentence every ten seconds would make the session
 *  unusable for the people most likely to be receiving support.
 */
export function ImpersonationBanner() {
  const { t, rtl } = usePreferences()
  const { impersonation, endImpersonation } = useSession()
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bar = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!impersonation) return
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(timer)
  }, [impersonation])

  /* The height this bar is taking out of the viewport. Re-measured on resize
   * and on a language change, because both rewrap it; cleared on unmount, so a
   * session that ends its impersonation gets the whole viewport back. */
  useEffect(() => {
    const root = document.documentElement
    const node = bar.current
    if (!impersonation || !node) {
      root.style.removeProperty('--impersonation-inset')
      return
    }
    const measure = () => {
      root.style.setProperty('--impersonation-inset', `${node.offsetHeight}px`)
    }
    measure()
    /* `ResizeObserver` is in every browser this app supports and in jsdom it is
     * not, so the guard keeps the test environment on the one-off measure
     * above rather than throwing on mount. */
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(node)
    return () => {
      observer?.disconnect()
      root.style.removeProperty('--impersonation-inset')
    }
  }, [impersonation, rtl, error])

  if (!impersonation) return null

  const remaining = minutesLeft(impersonation.expiresAt, now)

  async function end() {
    setBusy(true)
    setError(null)
    const result = await endImpersonation()
    setBusy(false)
    /* On success the session is already gone — `endImpersonation` signs out
     * locally — so there is nothing to reset here and this component unmounts
     * with it. */
    if (!result.ok) setError(result.message)
  }

  return (
    <div
      ref={bar}
      role="status"
      aria-live="polite"
      aria-label={t('Support is acting as your account')}
      data-testid="impersonation-banner"
      className="fixed inset-x-0 top-0 z-[70] border-b border-salis-orange/[.35] bg-salis-orange/[.12] px-4 py-2 backdrop-blur"
    >
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex flex-shrink-0 text-salis-orange-ink">
          <Icon name="UserCog" size={16} />
        </span>
        <p className="min-w-0 flex-1 text-start font-action text-[13px] text-salis-orange-ink">
          <strong className="font-semibold">{t('Acting as your account')}:</strong>{' '}
          {impersonation.actorName} ({impersonation.actorEmail}).{' '}
          <span className="text-heading">{impersonation.reason}</span>{' '}
          <span className="whitespace-nowrap">
            {remaining > 0
              ? `${t('Ends in')} ${remaining} ${remaining === 1 ? t('minute') : t('minutes')}.`
              : t('This session has ended.')}
          </span>
        </p>
        <button
          type="button"
          onClick={() => void end()}
          disabled={busy}
          aria-label={t('End this impersonation now')}
          className="flex flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-salis-orange-ink bg-card px-2.5 py-1 font-action text-xs font-semibold text-salis-orange-ink transition-colors duration-150 hover:bg-tint-orange focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-orange-ink disabled:cursor-progress"
        >
          <Icon name="LogOut" size={13} className={rtl ? 'scale-x-[-1]' : undefined} />
          {busy ? t('Ending...') : t('End now')}
        </button>
      </div>
      {error && (
        <p
          role="alert"
          className="mx-auto mt-1 max-w-[1200px] text-start text-xs text-salis-orange-ink"
        >
          {error}
        </p>
      )}
    </div>
  )
}
